import { describe, expect, it } from 'vitest';
import { describeTravel, describeTravelDetail, formatTravelInfo, OSM_ATTRIBUTION, ROAD_TRAVEL_HINT } from './travel';
import { normaliseTravelTimes, travelOriginKey } from '@/store/api/travelApi';

describe('describeTravel', () => {
  it('dùng thời gian theo đường đi khi máy chủ trả OSRM (không có dấu ~)', () => {
    const line = describeTravel(2.4, { km: 3.21, minutes: 11, mode: 'motorbike', source: 'OSRM' });
    expect(line.text).toBe('3.2 km · 11 phút xe máy');
    expect(line.hint).toBe(ROAD_TRAVEL_HINT);
    expect(line.isRoad).toBe(true);
    expect(line.title).toContain(OSM_ATTRIBUTION);
  });

  it('giữ ước tính tại chỗ khi chưa có kết quả hoặc nguồn là ESTIMATE', () => {
    expect(describeTravel(2.4).text).toBe('2.4 km · ~6 phút xe máy');
    expect(describeTravel(2.4).hint).toBe('ước tính');
    const fromEstimate = describeTravel(2.4, { km: 3.17, minutes: 6, mode: 'motorbike', source: 'ESTIMATE' });
    expect(fromEstimate.text).toBe('2.4 km · ~6 phút xe máy');
    expect(fromEstimate.isRoad).toBe(false);
  });

  it('quá xa thì chỉ hiện khoảng cách đường chim bay', () => {
    const line = describeTravel(95);
    expect(line.text).toBe('95.0 km');
    expect(line.hint).toBe('đường chim bay');
  });

  it('đi bộ và trên một giờ', () => {
    expect(formatTravelInfo({ km: 0.85, minutes: 11, mode: 'walk', source: 'OSRM' })).toBe('850 m · 11 phút đi bộ');
    expect(formatTravelInfo({ km: 40, minutes: 75, mode: 'motorbike', source: 'OSRM' })).toBe('40.0 km · 1 giờ 15 phút xe máy');
  });

  it('tách dòng cho trang chi tiết', () => {
    expect(describeTravelDetail(2.4, { km: 3.21, minutes: 11, mode: 'motorbike', source: 'OSRM' })).toEqual({
      distance: '3.2 km',
      time: '11 phút xe máy',
      isRoad: true,
    });
    expect(describeTravelDetail(2.4, null)).toEqual({ distance: '2.4 km', time: '~6 phút xe máy', isRoad: false });
  });
});

describe('normaliseTravelTimes', () => {
  const origin = travelOriginKey({ lat: 10.7769, lng: 106.7009 });

  it('đọc phản hồi bọc { success, data } của máy chủ, bỏ phần tử minutes null', () => {
    const result = normaliseTravelTimes(
      {
        success: true,
        data: {
          source: 'MIXED',
          counts: { osrm: 1, estimate: 2 },
          items: [
            { id: 'a', minutes: 11, km: 3.21, straightKm: 2.4, mode: 'motorbike', source: 'OSRM' },
            { id: 'b', minutes: 18, km: 1.32, straightKm: 1, mode: 'walk', source: 'ESTIMATE' },
            { id: 'c', minutes: null, km: 130, straightKm: 100, mode: 'motorbike', source: 'ESTIMATE' },
          ],
        },
      },
      origin,
    );
    expect(result.originKey).toBe(origin);
    expect(result.source).toBe('OSRM');
    expect(result.byId.a).toEqual({ km: 3.21, minutes: 11, mode: 'motorbike', source: 'OSRM' });
    expect(result.byId.b?.source).toBe('ESTIMATE');
    expect(result.byId.c).toBeUndefined();
  });

  it('phản hồi hỏng không làm lỗi giao diện', () => {
    expect(normaliseTravelTimes(null).byId).toEqual({});
    expect(normaliseTravelTimes({ data: { items: [{ id: 1 }, { id: 'x', km: -1, minutes: 3 }] } }).byId).toEqual({});
  });
});
