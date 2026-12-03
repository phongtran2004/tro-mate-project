import { BadRequestException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { estimateTravel } from './travel-time';
import { TravelDestination, TravelTimeService } from './travel-time.service';

const ORIGIN = { lat: 10.7725, lng: 106.698 }; // Chợ Bến Thành
const NEAR = { id: 'near', lat: 10.7765, lng: 106.7005 }; // ~0,5 km
const MID = { id: 'mid', lat: 10.8015, lng: 106.6558 }; // Tân Bình, ~5,6 km
const HANOI = { id: 'hanoi', lat: 21.0285, lng: 105.8542 }; // > 80 km
const ABROAD = { id: 'abroad', lat: 13.7563, lng: 100.5018 }; // Bangkok, ngoài khung Việt Nam

const config = (osrm: { url: string; timeoutMs: number } | undefined) =>
  ({ get: vi.fn(() => osrm) }) as unknown as ConfigService;

const service = (timeoutMs = 1500, url = 'http://localhost:5005') => new TravelTimeService(config({ url, timeoutMs }));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** OSRM giả: mỗi điểm đến i trả 600 + i giây, 4000 + i mét (hoặc theo bảng cho trước). */
function osrmTable(legs?: { durationS: number | null; distanceM: number | null }[]) {
  return vi.fn(async (url: string) => {
    const destinations = new URL(url).searchParams.get('destinations')!.split(';');
    const rows = destinations.map((_, i) => legs?.[i] ?? { durationS: 600 + i, distanceM: 4000 + i });
    return json({
      code: 'Ok',
      durations: [rows.map((r) => r.durationS)],
      distances: [rows.map((r) => r.distanceM)],
      sources: [{ distance: 1 }],
      destinations: rows.map(() => ({ distance: 1 })),
    });
  });
}

const hangingFetch = () =>
  vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      }),
  );

/** Toạ độ tăng dần để mỗi điểm có khoá bộ nhớ đệm riêng. */
const spread = (count: number, prefix = 'p'): TravelDestination[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${prefix}${i}`, lat: 10.78 + i * 0.0003, lng: 106.69 + i * 0.0002 }));

beforeEach(() => {
  // Lỗi OSRM là tình huống được kiểm thử, không in nhật ký ra màn hình
  for (const level of ['log', 'warn', 'debug'] as const) vi.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('TravelTimeService.travelTimes', () => {
  it('ghép kết quả OSRM theo mã: đi bộ khi đường bộ ≤ 1,2 km, xe máy dùng thời gian OSRM', async () => {
    const fetchMock = osrmTable([
      { durationS: 70, distanceM: 650 },
      { durationS: 905, distanceM: 7340 },
    ]);
    vi.stubGlobal('fetch', fetchMock);

    const result = await service().travelTimes(ORIGIN, [NEAR, MID]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.source).toBe('OSRM');
    expect(result.counts).toEqual({ osrm: 2, estimate: 0 });
    expect(result.items).toEqual([
      { id: 'near', minutes: 9, km: 0.65, straightKm: 0.5, mode: 'walk', source: 'OSRM' },
      { id: 'mid', minutes: 15, km: 7.34, straightKm: expect.any(Number), mode: 'motorbike', source: 'OSRM' },
    ]);
  });

  it('OSRM quá thời gian chờ: trả ước tính, không làm hỏng yêu cầu', async () => {
    vi.stubGlobal('fetch', hangingFetch());
    const result = await service(25).travelTimes(ORIGIN, [NEAR, MID]);
    expect(result.source).toBe('ESTIMATE');
    expect(result.items).toEqual([
      { id: 'near', ...estimateTravel(ORIGIN, NEAR) },
      { id: 'mid', ...estimateTravel(ORIGIN, MID) },
    ]);
    expect(result.items.every((item) => item.source === 'ESTIMATE')).toBe(true);
  });

  it('ngắt mạch sau 3 lỗi liên tiếp: 60 giây sau mới gọi lại OSRM', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T08:00:00Z'));
    const fetchMock = vi.fn(async () => Promise.reject(new TypeError('connect ECONNREFUSED 127.0.0.1:5005')));
    vi.stubGlobal('fetch', fetchMock);
    const travel = service();

    for (let i = 0; i < 3; i++) {
      const result = await travel.travelTimes(ORIGIN, [{ ...MID, id: `m${i}`, lat: MID.lat + i * 0.001 }]);
      expect(result.source).toBe('ESTIMATE');
    }
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Đang ngắt: không gọi OSRM, trả ước tính ngay
    const skipped = await travel.travelTimes(ORIGIN, [{ ...MID, id: 'm3', lat: MID.lat + 0.01 }]);
    expect(skipped.source).toBe('ESTIMATE');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect((await travel.health()).breaker).toBe('OPEN');

    // Hết 60 giây: cho một lượt thử, OSRM đã sống lại thì dùng kết quả đường đi
    vi.setSystemTime(new Date('2026-12-03T08:01:00Z'));
    const recovered = osrmTable();
    vi.stubGlobal('fetch', recovered);
    const result = await travel.travelTimes(ORIGIN, [{ ...MID, id: 'm4', lat: MID.lat + 0.02 }]);
    expect(recovered).toHaveBeenCalledTimes(1);
    expect(result.source).toBe('OSRM');
    expect((await travel.health()).breaker).toBe('CLOSED');
  });

  it('lần hỏi thứ hai cùng cặp toạ độ dùng bộ nhớ đệm, không gọi OSRM lại', async () => {
    const fetchMock = osrmTable();
    vi.stubGlobal('fetch', fetchMock);
    const travel = service();

    const first = await travel.travelTimes(ORIGIN, [MID]);
    // Lệch dưới 0,000005° vẫn trùng khoá (làm tròn 5 chữ số), mã khác vẫn ghép đúng
    const second = await travel.travelTimes({ lat: ORIGIN.lat + 0.000001, lng: ORIGIN.lng }, [{ ...MID, id: 'mid-again' }]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.items[0]).toEqual({ ...first.items[0], id: 'mid-again' });
    expect(second.source).toBe('OSRM');
  });

  it('chỉ hỏi OSRM những điểm chưa có trong bộ nhớ đệm', async () => {
    const fetchMock = osrmTable();
    vi.stubGlobal('fetch', fetchMock);
    const travel = service();
    await travel.travelTimes(ORIGIN, [MID]);
    await travel.travelTimes(ORIGIN, [MID, NEAR]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondUrl = fetchMock.mock.calls[1][0] as string;
    expect(secondUrl).toContain('destinations=1&');
    expect(secondUrl).toContain('106.70050,10.77650');
  });

  it('xa hơn 80 km hoặc ngoài Việt Nam: không gửi OSRM, minutes null khi quá xa', async () => {
    const fetchMock = osrmTable();
    vi.stubGlobal('fetch', fetchMock);

    const result = await service().travelTimes(ORIGIN, [HANOI, ABROAD, MID]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).not.toContain('105.85420,21.02850');
    expect(fetchMock.mock.calls[0][0]).not.toContain('100.50180');
    const byId = Object.fromEntries(result.items.map((item) => [item.id, item]));
    expect(byId.hanoi).toMatchObject({ minutes: null, source: 'ESTIMATE' });
    expect(byId.abroad).toMatchObject({ minutes: null, source: 'ESTIMATE' });
    expect(byId.mid.source).toBe('OSRM');
    expect(result.source).toBe('MIXED');
    expect(result.counts).toEqual({ osrm: 1, estimate: 2 });
  });

  it('OSRM không tìm được đường cho một điểm: điểm đó dùng ước tính', async () => {
    vi.stubGlobal(
      'fetch',
      osrmTable([
        { durationS: null, distanceM: null },
        { durationS: 900, distanceM: 7000 },
      ]),
    );
    const result = await service().travelTimes(ORIGIN, [NEAR, MID]);
    expect(result.items[0]).toEqual({ id: 'near', ...estimateTravel(ORIGIN, NEAR) });
    expect(result.items[1].source).toBe('OSRM');
  });

  it('OSRM từ chối truy vấn: dùng ước tính nhưng không tính là lỗi dịch vụ', async () => {
    const fetchMock = vi.fn(async () => json({ code: 'NoSegment', message: 'Could not find a matching segment' }, 400));
    vi.stubGlobal('fetch', fetchMock);
    const travel = service();
    for (let i = 0; i < 4; i++) {
      const result = await travel.travelTimes(ORIGIN, [{ ...MID, id: `m${i}`, lat: MID.lat + i * 0.001 }]);
      expect(result.source).toBe('ESTIMATE');
    }
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('chia lô tối đa 100 điểm mỗi lần gọi', async () => {
    const fetchMock = osrmTable();
    vi.stubGlobal('fetch', fetchMock);
    const result = await service().travelTimes(ORIGIN, spread(150));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const sizes = fetchMock.mock.calls.map(([url]) => new URL(url as string).searchParams.get('destinations')!.split(';').length);
    expect(sizes.sort((a, b) => a - b)).toEqual([50, 100]);
    expect(result.counts).toEqual({ osrm: 150, estimate: 0 });
  });

  it('điểm trùng toạ độ chỉ hỏi một lần, mỗi mã vẫn có kết quả', async () => {
    const fetchMock = osrmTable();
    vi.stubGlobal('fetch', fetchMock);
    const result = await service().travelTimes(ORIGIN, [MID, { ...MID, id: 'mid-copy' }]);
    expect(new URL(fetchMock.mock.calls[0][0] as string).searchParams.get('destinations')).toBe('1');
    expect(result.items.map((item) => item.id)).toEqual(['mid', 'mid-copy']);
    expect(result.items[1]).toEqual({ ...result.items[0], id: 'mid-copy' });
  });

  it('quá 200 điểm đến: từ chối yêu cầu', async () => {
    vi.stubGlobal('fetch', vi.fn());
    await expect(service().travelTimes(ORIGIN, spread(201))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('OSRM_URL rỗng hoặc sai: chỉ dùng ước tính, không gọi mạng', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    for (const url of ['', 'not a url', 'ftp://osrm.local']) {
      const travel = service(1500, url);
      const result = await travel.travelTimes(ORIGIN, [NEAR, MID]);
      expect(result.source).toBe('ESTIMATE');
      expect(await travel.health()).toEqual({ osrm: 'down', url: null, breaker: 'CLOSED' });
    }
    const unconfigured = new TravelTimeService(config(undefined));
    expect((await unconfigured.travelTimes(ORIGIN, [MID])).source).toBe('ESTIMATE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('danh sách rỗng: không gọi OSRM', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await service().travelTimes(ORIGIN, [])).toEqual({ source: 'ESTIMATE', counts: { osrm: 0, estimate: 0 }, items: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('TravelTimeService.health', () => {
  it('up khi OSRM trả lời, chỉ lộ giao thức + máy + cổng', async () => {
    const fetchMock = vi.fn(async (_url: string) => json({ code: 'Ok', routes: [{ duration: 30, distance: 350 }] }));
    vi.stubGlobal('fetch', fetchMock);
    const health = await service(1500, 'http://localhost:5005/osrm/').health();
    expect(health).toEqual({ osrm: 'up', url: 'http://localhost:5005', breaker: 'CLOSED' });
    expect(fetchMock.mock.calls[0][0]).toContain('/osrm/route/v1/driving/');
  });

  it('down khi không kết nối được', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));
    expect(await service().health()).toEqual({ osrm: 'down', url: 'http://localhost:5005', breaker: 'CLOSED' });
  });
});
