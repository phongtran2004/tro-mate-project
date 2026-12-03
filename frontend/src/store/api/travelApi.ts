/**
 * RTK Query API Slice cho thời gian di chuyển theo đường đi
 *
 * - POST /discovery/travel-times → thời gian và quãng đường từ một điểm gốc tới nhiều phòng
 *   (tối đa MAX_TRAVEL_DESTINATIONS mỗi lần). Máy chủ trả source "OSRM" khi tính được theo đường đi
 *   trên bản đồ OpenStreetMap, "ESTIMATE" khi chỉ ước tính được.
 *
 * Dùng query (không phải mutation) dù là POST: cùng tham số thì dùng lại kết quả trong bộ nhớ đệm.
 * Phản hồi được kiểm tra từng trường; phần tử không hợp lệ (hoặc quá xa, máy chủ trả minutes null) bị bỏ
 * qua để giao diện giữ ước tính tại chỗ.
 */
import { baseApi } from './baseApi';
import type { TravelMode } from '@/lib/geo';
import type { TravelInfo, TravelSource } from '@/lib/geo/travel';

export const MAX_TRAVEL_DESTINATIONS = 200;

export interface TravelPoint {
  lat: number;
  lng: number;
}

export interface TravelDestination extends TravelPoint {
  /** Mã tin đăng, dùng để ghép kết quả với dòng hiển thị. */
  id: string;
}

export interface TravelTimesRequest {
  origin: TravelPoint;
  destinations: TravelDestination[];
}

export interface TravelTimesResult {
  /** OSRM khi có ít nhất một kết quả theo đường đi (máy chủ trả "MIXED" khi lẫn cả hai nguồn). */
  source: TravelSource;
  /** Điểm gốc của yêu cầu, để không dùng nhầm kết quả của một điểm gốc khác. */
  originKey: string;
  /** Kết quả theo mã tin đăng (object thuần để giữ được trong Redux store). */
  byId: Record<string, TravelInfo>;
}

/** Khoá điểm gốc, dùng chung giữa yêu cầu và kết quả. */
export function travelOriginKey(point: TravelPoint): string {
  return `${point.lat},${point.lng}`;
}

interface ApiTravelTimeItem {
  id?: unknown;
  km?: unknown;
  distanceKm?: unknown;
  minutes?: unknown;
  durationMinutes?: unknown;
  mode?: unknown;
  source?: unknown;
}

interface ApiTravelTimes {
  source?: unknown;
  items?: unknown;
  results?: unknown;
}

function toSource(value: unknown): TravelSource | null {
  return value === 'OSRM' || value === 'ESTIMATE' ? value : null;
}

function toMode(value: unknown): TravelMode {
  return value === 'walk' || value === 'foot' || value === 'walking' ? 'walk' : 'motorbike';
}

function toNonNegative(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  }
  return null;
}

/** Chấp nhận phản hồi bọc { success, data } của máy chủ hoặc dữ liệu trần. */
export function normaliseTravelTimes(response: unknown, originKey = ''): TravelTimesResult {
  const wrapped = response as { data?: unknown } | null;
  const payload = (wrapped && typeof wrapped === 'object' && 'data' in wrapped ? wrapped.data : response) as
    | ApiTravelTimes
    | ApiTravelTimeItem[]
    | null;

  const list: unknown = Array.isArray(payload) ? payload : payload?.items ?? payload?.results;
  const topSource = Array.isArray(payload) ? null : toSource(payload?.source);

  const byId: Record<string, TravelInfo> = {};
  if (Array.isArray(list)) {
    for (const raw of list as ApiTravelTimeItem[]) {
      if (!raw || typeof raw.id !== 'string') continue;
      const km = toNonNegative(raw.km, raw.distanceKm);
      const minutes = toNonNegative(raw.minutes, raw.durationMinutes);
      const source = toSource(raw.source) ?? topSource;
      if (km === null || minutes === null || !source) continue;
      byId[raw.id] = { km, minutes, mode: toMode(raw.mode), source };
    }
  }

  const anyRoad = Object.values(byId).some((item) => item.source === 'OSRM');
  return { source: anyRoad ? 'OSRM' : (topSource ?? 'ESTIMATE'), originKey, byId };
}

export const travelApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTravelTimes: builder.query<TravelTimesResult, TravelTimesRequest>({
      query: (body) => ({
        url: '/discovery/travel-times',
        method: 'POST',
        body,
      }),
      transformResponse: (response: unknown, _meta, arg) => normaliseTravelTimes(response, travelOriginKey(arg.origin)),
      // Đường đi giữa hai điểm cố định ít thay đổi: giữ lâu để quay lại danh sách không phải gọi lại
      keepUnusedDataFor: 600,
    }),
  }),
});

export const { useGetTravelTimesQuery } = travelApi;
