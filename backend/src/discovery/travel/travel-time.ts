/**
 * Thời gian di chuyển từ một điểm tới phòng trọ / địa điểm (quy tắc thuần, không gọi mạng).
 *
 * Nguồn chính là bộ chỉ đường OSRM tự cài trên dữ liệu đường OpenStreetMap Việt Nam. Khi OSRM chưa
 * chạy, quá chậm hoặc không tìm được đường thì dùng công thức ước tính, GIỐNG HỆT công thức đang có ở
 * giao diện (frontend/src/lib/geo.ts): quãng đường ≈ đường chim bay × hệ số đường vòng, chia cho tốc
 * độ trung bình. Mỗi kết quả ghi rõ nguồn (OSRM hay ESTIMATE) để giao diện hiển thị trung thực.
 */
import { haversineKm } from '../../ai/copilot/text';

/**
 * Mọi hằng số của mô hình nằm trong MỘT đối tượng để bước hiệu chỉnh (so công thức với OSRM) chỉ cần
 * sửa tại đây, hoặc truyền bộ tham số khác vào các hàm bên dưới để thử mà không sửa mã.
 */
export const TRAVEL_TIME_PARAMS = {
  /**
   * Quãng đường thực tế ≈ đường chim bay × hệ số này (đường vòng trong đô thị).
   * Hiệu chỉnh ngày 03/12/2026 theo OSRM: trung vị km đường bộ / km chim bay trên các cặp > 1,2 km là
   * 1,32 (giả định cũ 1,3). Nguồn: backend/scripts/travel-eval/results/travel-time-eval-2026-12-03.md.
   */
  ROAD_DETOUR_FACTOR: 1.32,
  /**
   * Tốc độ HIỆU DỤNG xe máy, km/h, tính trên quãng đường ước tính ở trên (không phải tốc độ trên đường
   * thật). Hiệu chỉnh ngày 03/12/2026 cho khớp thời gian OSRM (giá trị cũ 22): trên tập kiểm tra MAE
   * 7,0 → 2,3 phút, MAPE 40,9% → 16,2%. Giống OSRM, chưa tính kẹt xe giờ cao điểm.
   * Nguồn: backend/scripts/travel-eval/results/travel-time-eval-2026-12-03.md (đổi lại ở đây thì đổi
   * cùng lúc ROAD_DETOUR_FACTOR / MOTORBIKE_KMH trong frontend/src/lib/geo.ts).
   */
  MOTORBIKE_KMH: 34,
  /** Tốc độ đi bộ, km/h. */
  WALK_KMH: 4.5,
  /** Quãng đường không quá mức này thì gợi ý đi bộ, km (ước tính: đường chim bay; OSRM: đường bộ). */
  WALK_MAX_KM: 1.2,
  /** Đường chim bay xa hơn mức này thì không tính thời gian (khác thành phố), km. */
  TRAVEL_MAX_KM: 80,
  /** Nhân vào thời gian xe máy OSRM trả về để hiệu chỉnh theo thực tế (1 = giữ nguyên). */
  OSRM_DURATION_FACTOR: 1,
};

export type TravelTimeParams = typeof TRAVEL_TIME_PARAMS;

/** Khung toạ độ bao Việt Nam (gần đúng). Điểm ngoài khung không gửi sang OSRM. */
export const VIETNAM_BBOX = { minLat: 8, maxLat: 24, minLng: 102, maxLng: 110 } as const;

export type TravelMode = 'walk' | 'motorbike';
export type TravelSource = 'OSRM' | 'ESTIMATE';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface TravelEstimate {
  /** Số phút di chuyển; null khi quá xa (khác thành phố) hoặc toạ độ không hợp lệ. */
  minutes: number | null;
  /** Quãng đường đi, km: đo theo đường bộ (OSRM) hoặc ước tính (đường chim bay × hệ số đường vòng). */
  km: number | null;
  /** Khoảng cách đường chim bay, km (làm tròn 0,1 km như giao diện). */
  straightKm: number | null;
  mode: TravelMode;
  source: TravelSource;
}

/** Một chặng đường bộ do OSRM tính: thời gian (giây) và quãng đường (mét). */
export interface OsrmLeg {
  durationS: number;
  distanceM: number;
}

const round = (value: number, digits: number): number => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export function isValidPoint(point: LatLng): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
}

export function isInVietnam(point: LatLng): boolean {
  return (
    isValidPoint(point) &&
    point.lat >= VIETNAM_BBOX.minLat &&
    point.lat <= VIETNAM_BBOX.maxLat &&
    point.lng >= VIETNAM_BBOX.minLng &&
    point.lng <= VIETNAM_BBOX.maxLng
  );
}

/** Làm tròn toạ độ tới 5 chữ số thập phân (~1 m): đủ chính xác và giúp bộ nhớ đệm trúng nhiều hơn. */
export function roundCoord(value: number): number {
  return round(value, 5);
}

export function pointKey(point: LatLng): string {
  return `${roundCoord(point.lat).toFixed(5)},${roundCoord(point.lng).toFixed(5)}`;
}

/** Khoá bộ nhớ đệm cho một cặp điểm (đã làm tròn). */
export function pairKey(origin: LatLng, destination: LatLng): string {
  return `${pointKey(origin)}|${pointKey(destination)}`;
}

/** Khoảng cách đường chim bay, làm tròn 0,1 km như calculateHaversineDistanceKm ở giao diện. */
export function straightLineKm(origin: LatLng, destination: LatLng): number | null {
  if (!isValidPoint(origin) || !isValidPoint(destination)) return null;
  return round(haversineKm(origin.lat, origin.lng, destination.lat, destination.lng), 1);
}

/** Số phút đi hết một quãng đường với tốc độ cho trước, tối thiểu 1 phút. */
export function minutesAt(km: number, kmh: number): number {
  return Math.max(1, Math.round((km / kmh) * 60));
}

/** Có tính thời gian cho khoảng cách đường chim bay này không (cùng thành phố). */
export function withinTravelRange(straightKm: number | null, params: TravelTimeParams = TRAVEL_TIME_PARAMS): straightKm is number {
  return straightKm !== null && Number.isFinite(straightKm) && straightKm <= params.TRAVEL_MAX_KM;
}

/** Công thức ước tính (dự phòng), trùng với formatTravelTime ở giao diện. */
export function estimateTravel(
  origin: LatLng,
  destination: LatLng,
  params: TravelTimeParams = TRAVEL_TIME_PARAMS,
): TravelEstimate {
  const straightKm = straightLineKm(origin, destination);
  if (straightKm === null) {
    return { minutes: null, km: null, straightKm: null, mode: 'motorbike', source: 'ESTIMATE' };
  }
  const roadKm = round(straightKm * params.ROAD_DETOUR_FACTOR, 2);
  if (!withinTravelRange(straightKm, params)) {
    return { minutes: null, km: roadKm, straightKm, mode: 'motorbike', source: 'ESTIMATE' };
  }
  // Giống giao diện: chọn đi bộ theo đường chim bay, số phút tính trên quãng đường chưa làm tròn
  const mode: TravelMode = straightKm <= params.WALK_MAX_KM ? 'walk' : 'motorbike';
  const speed = mode === 'walk' ? params.WALK_KMH : params.MOTORBIKE_KMH;
  return {
    minutes: minutesAt(straightKm * params.ROAD_DETOUR_FACTOR, speed),
    km: roadKm,
    straightKm,
    mode,
    source: 'ESTIMATE',
  };
}

/**
 * Kết quả từ một chặng OSRM. Đường bộ không quá WALK_MAX_KM thì tính thời gian đi bộ trên chính quãng
 * đường đó; xa hơn thì dùng thời gian OSRM (nhân hệ số hiệu chỉnh).
 */
export function fromOsrmLeg(
  leg: OsrmLeg,
  straightKm: number | null,
  params: TravelTimeParams = TRAVEL_TIME_PARAMS,
): TravelEstimate {
  const roadKm = leg.distanceM / 1000;
  const km = round(roadKm, 2);
  if (roadKm <= params.WALK_MAX_KM) {
    return { minutes: minutesAt(roadKm, params.WALK_KMH), km, straightKm, mode: 'walk', source: 'OSRM' };
  }
  const minutes = Math.max(1, Math.round((leg.durationS * params.OSRM_DURATION_FACTOR) / 60));
  return { minutes, km, straightKm, mode: 'motorbike', source: 'OSRM' };
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}
