import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OSRM_TABLE_CHUNK,
  OsrmClient,
  OsrmInvalidCoordinateError,
  OsrmQueryError,
  OsrmUnavailableError,
} from './osrm-client';

const ORIGIN = { lat: 10.7725, lng: 106.698 };
const A = { lat: 10.78, lng: 106.7 };
const B = { lat: 10.8, lng: 106.66 };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** fetch không bao giờ trả lời, chỉ dừng khi bị huỷ (mô phỏng OSRM treo). */
const hangingFetch = () =>
  vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      }),
  );

const client = (timeoutMs = 1500) => new OsrmClient({ baseUrl: 'http://localhost:5005/', timeoutMs });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OsrmClient.table', () => {
  it('gửi một nguồn nhiều đích (kinh độ trước vĩ độ, làm tròn 5 chữ số) và đổi sang giây / mét', async () => {
    const fetchMock = vi.fn(async () =>
      json({
        code: 'Ok',
        durations: [[300.4, 615]],
        distances: [[1400, 5230.5]],
        sources: [{ distance: 3 }],
        destinations: [{ distance: 5 }, { distance: 12 }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const legs = await client().table({ lat: 10.7725004, lng: 106.6980001 }, [A, B]);

    expect(legs).toEqual([
      { durationS: 300.4, distanceM: 1400 },
      { durationS: 615, distanceM: 5230.5 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'http://localhost:5005/table/v1/driving/106.69800,10.77250;106.70000,10.78000;106.66000,10.80000' +
        '?sources=0&destinations=1;2&annotations=duration,distance',
    );
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('không có đường hoặc điểm quá xa đường (> 1 km) thì trả null cho điểm đó', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json({
          code: 'Ok',
          durations: [[null, 600]],
          distances: [[null, 5000]],
          sources: [{ distance: 2 }],
          destinations: [{ distance: 1 }, { distance: 1500 }],
        }),
      ),
    );
    expect(await client().table(ORIGIN, [A, B])).toEqual([null, null]);
  });

  it('quá thời gian chờ: huỷ yêu cầu và báo OSRM không dùng được', async () => {
    const fetchMock = hangingFetch();
    vi.stubGlobal('fetch', fetchMock);
    const started = Date.now();
    const error = await client(30).table(ORIGIN, [A]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OsrmUnavailableError);
    expect((error as Error).message).toContain('30 ms');
    expect(Date.now() - started).toBeLessThan(1000);
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.signal?.aborted).toBe(true);
  });

  it('mất kết nối hoặc lỗi 5xx: OSRM không dùng được', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));
    await expect(client().table(ORIGIN, [A])).rejects.toBeInstanceOf(OsrmUnavailableError);

    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 'Ok' }, 503)));
    await expect(client().table(ORIGIN, [A])).rejects.toBeInstanceOf(OsrmUnavailableError);

    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>proxy error</html>', { status: 502 })));
    await expect(client().table(ORIGIN, [A])).rejects.toBeInstanceOf(OsrmUnavailableError);
  });

  it('phản hồi sai cấu trúc: OSRM không dùng được', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 'Ok', durations: [[1]], distances: [[1]] })));
    await expect(client().table(ORIGIN, [A, B])).rejects.toBeInstanceOf(OsrmUnavailableError);
  });

  it('OSRM từ chối truy vấn (NoSegment…): lỗi truy vấn, không phải dịch vụ hỏng', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 'NoSegment', message: 'Could not find a matching segment' }, 400)));
    const error = await client().table(ORIGIN, [A]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OsrmQueryError);
    expect((error as OsrmQueryError).code).toBe('NoSegment');
  });

  it('kiểm tra toạ độ trong khung Việt Nam trước khi gửi', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(client().table(ORIGIN, [A, { lat: 35.68, lng: 139.69 }])).rejects.toBeInstanceOf(OsrmInvalidCoordinateError);
    await expect(client().table({ lat: 0, lng: 0 }, [A])).rejects.toBeInstanceOf(OsrmInvalidCoordinateError);
    await expect(client().route(ORIGIN, { lat: 24.5, lng: 106 })).rejects.toBeInstanceOf(RangeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it(`tối đa ${OSRM_TABLE_CHUNK} điểm đến mỗi lần gọi; danh sách rỗng không gọi`, async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const many = Array.from({ length: OSRM_TABLE_CHUNK + 1 }, () => A);
    await expect(client().table(ORIGIN, many)).rejects.toBeInstanceOf(RangeError);
    expect(await client().table(ORIGIN, [])).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('OsrmClient.route / ping', () => {
  it('route trả thời gian và quãng đường; NoRoute thì null', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 'Ok', routes: [{ duration: 120, distance: 800 }] })));
    expect(await client().route(ORIGIN, A)).toEqual({ durationS: 120, distanceM: 800 });

    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 'NoRoute' }, 400)));
    expect(await client().route(ORIGIN, A)).toBeNull();
  });

  it('ping: sống khi OSRM trả lời (kể cả từ chối truy vấn), chết khi không kết nối được', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 'Ok', routes: [{ duration: 60, distance: 400 }] })));
    expect(await client().ping()).toBe(true);

    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 'NoSegment' }, 400)));
    expect(await client().ping()).toBe(true);

    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('ECONNREFUSED'))));
    expect(await client().ping()).toBe(false);

    vi.stubGlobal('fetch', hangingFetch());
    expect(await client(20).ping()).toBe(false);
  });
});
