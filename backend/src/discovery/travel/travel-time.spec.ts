import { describe, expect, it } from 'vitest';
import {
  chunk,
  estimateTravel,
  fromOsrmLeg,
  isInVietnam,
  pairKey,
  pointKey,
  straightLineKm,
  TRAVEL_TIME_PARAMS,
  withinTravelRange,
} from './travel-time';

/** Bản sao công thức ở frontend/src/lib/geo.ts (estimateTravelMinutes + formatTravelTime), hằng số hiệu chỉnh 03/12/2026. */
function frontendMinutes(distanceKm: number): { minutes: number; mode: 'walk' | 'motorbike' } | null {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > 80) return null;
  const mode = distanceKm <= 1.2 ? 'walk' : 'motorbike';
  const roadKm = distanceKm * 1.32;
  const speed = mode === 'walk' ? 4.5 : 34;
  return { minutes: Math.max(1, Math.round((roadKm / speed) * 60)), mode };
}

/** Điểm cách gốc đúng `km` theo hướng bắc (1° vĩ độ ≈ 111,195 km với R = 6371 km). */
const north = (origin: { lat: number; lng: number }, km: number) => ({
  lat: origin.lat + km / ((6371 * Math.PI) / 180),
  lng: origin.lng,
});

const BEN_THANH = { lat: 10.7725, lng: 106.698 };

describe('TRAVEL_TIME_PARAMS', () => {
  it('trùng hằng số của công thức ước tính ở giao diện', () => {
    expect(TRAVEL_TIME_PARAMS).toMatchObject({
      ROAD_DETOUR_FACTOR: 1.32,
      MOTORBIKE_KMH: 34,
      WALK_KMH: 4.5,
      WALK_MAX_KM: 1.2,
      TRAVEL_MAX_KM: 80,
    });
  });
});

describe('estimateTravel', () => {
  it.each([0.3, 0.8, 1.2, 1.3, 2.5, 5, 12.4, 33.3, 79.9])('cho cùng số phút và phương tiện như giao diện ở %s km', (km) => {
    const destination = north(BEN_THANH, km);
    const straight = straightLineKm(BEN_THANH, destination);
    expect(straight).toBeCloseTo(km, 1);
    const result = estimateTravel(BEN_THANH, destination);
    const expected = frontendMinutes(straight!);
    expect(result.source).toBe('ESTIMATE');
    expect(result.minutes).toBe(expected!.minutes);
    expect(result.mode).toBe(expected!.mode);
    expect(result.km).toBeCloseTo(straight! * 1.32, 2);
  });

  it('đi bộ khi đường chim bay không quá 1,2 km, xe máy khi xa hơn', () => {
    expect(estimateTravel(BEN_THANH, north(BEN_THANH, 1.2)).mode).toBe('walk');
    expect(estimateTravel(BEN_THANH, north(BEN_THANH, 1.3)).mode).toBe('motorbike');
  });

  it('1 km đường chim bay: 1,32 km đi bộ ở 4,5 km/h ≈ 18 phút', () => {
    expect(estimateTravel(BEN_THANH, north(BEN_THANH, 1))).toMatchObject({ minutes: 18, km: 1.32, mode: 'walk' });
  });

  it('5 km đường chim bay: 6,6 km xe máy ở 34 km/h ≈ 12 phút', () => {
    expect(estimateTravel(BEN_THANH, north(BEN_THANH, 5))).toMatchObject({ minutes: 12, km: 6.6, mode: 'motorbike' });
  });

  it('xa hơn 80 km đường chim bay thì không tính thời gian', () => {
    const result = estimateTravel(BEN_THANH, north(BEN_THANH, 80.5));
    expect(result.minutes).toBeNull();
    expect(result.straightKm).toBeGreaterThan(80);
  });

  it('Hà Nội ↔ TP. Hồ Chí Minh: không tính thời gian', () => {
    expect(estimateTravel(BEN_THANH, { lat: 21.0285, lng: 105.8542 }).minutes).toBeNull();
  });

  it('toạ độ không hợp lệ: không có kết quả', () => {
    expect(estimateTravel(BEN_THANH, { lat: Number.NaN, lng: 106 })).toMatchObject({ minutes: null, km: null, straightKm: null });
    expect(estimateTravel(BEN_THANH, { lat: 95, lng: 106 }).minutes).toBeNull();
  });

  it('nhận bộ tham số khác để hiệu chỉnh mà không sửa mã', () => {
    const faster = { ...TRAVEL_TIME_PARAMS, MOTORBIKE_KMH: 44 };
    expect(estimateTravel(BEN_THANH, north(BEN_THANH, 5), faster).minutes).toBe(9);
  });
});

describe('fromOsrmLeg', () => {
  it('đường bộ không quá 1,2 km: đi bộ, tính theo quãng đường đường bộ / 4,5 km/h', () => {
    expect(fromOsrmLeg({ durationS: 90, distanceM: 900 }, 0.6)).toEqual({
      minutes: 12,
      km: 0.9,
      straightKm: 0.6,
      mode: 'walk',
      source: 'OSRM',
    });
    expect(fromOsrmLeg({ durationS: 120, distanceM: 1200 }, 0.9).mode).toBe('walk');
  });

  it('đường bộ xa hơn 1,2 km: xe máy, dùng thời gian OSRM', () => {
    expect(fromOsrmLeg({ durationS: 754, distanceM: 4321 }, 3.1)).toEqual({
      minutes: 13,
      km: 4.32,
      straightKm: 3.1,
      mode: 'motorbike',
      source: 'OSRM',
    });
  });

  it('chọn đi bộ theo đường bộ, không theo đường chim bay', () => {
    // Đường chim bay 1 km nhưng phải vòng qua sông 3 km: không gợi ý đi bộ
    expect(fromOsrmLeg({ durationS: 480, distanceM: 3000 }, 1).mode).toBe('motorbike');
  });

  it('tối thiểu 1 phút và áp hệ số hiệu chỉnh OSRM', () => {
    expect(fromOsrmLeg({ durationS: 0, distanceM: 0 }, 0).minutes).toBe(1);
    const params = { ...TRAVEL_TIME_PARAMS, OSRM_DURATION_FACTOR: 1.5 };
    expect(fromOsrmLeg({ durationS: 600, distanceM: 5000 }, 4, params).minutes).toBe(15);
  });
});

describe('toạ độ và khoá', () => {
  it('khung Việt Nam: vĩ độ 8–24, kinh độ 102–110', () => {
    expect(isInVietnam(BEN_THANH)).toBe(true);
    expect(isInVietnam({ lat: 21.0285, lng: 105.8542 })).toBe(true);
    expect(isInVietnam({ lat: 7.9, lng: 106 })).toBe(false);
    expect(isInVietnam({ lat: 24.1, lng: 106 })).toBe(false);
    expect(isInVietnam({ lat: 16, lng: 101.9 })).toBe(false);
    expect(isInVietnam({ lat: 16, lng: 110.1 })).toBe(false);
    expect(isInVietnam({ lat: 0, lng: 0 })).toBe(false);
    expect(isInVietnam({ lat: Number.NaN, lng: 106 })).toBe(false);
  });

  it('khoá làm tròn 5 chữ số thập phân', () => {
    expect(pointKey({ lat: 10.123456, lng: 106.987654 })).toBe('10.12346,106.98765');
    expect(pairKey({ lat: 10.123456, lng: 106.1 }, { lat: 10.2, lng: 106.000004 })).toBe('10.12346,106.10000|10.20000,106.00000');
    expect(pairKey({ lat: 10.1234561, lng: 106.1 }, BEN_THANH)).toBe(pairKey({ lat: 10.1234559, lng: 106.1 }, BEN_THANH));
  });

  it('phạm vi tính thời gian', () => {
    expect(withinTravelRange(80)).toBe(true);
    expect(withinTravelRange(80.1)).toBe(false);
    expect(withinTravelRange(null)).toBe(false);
  });

  it('chia lô', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 100)).toEqual([]);
  });
});
