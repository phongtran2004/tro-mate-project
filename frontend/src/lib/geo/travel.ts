/**
 * Hiển thị thời gian di chuyển theo nguồn dữ liệu:
 * - OSRM: thời gian theo đường đi thực tế trên bản đồ OpenStreetMap, do máy chủ tính.
 * - ESTIMATE: ước tính tại chỗ từ đường chim bay (xem estimateTravelMinutes trong lib/geo.ts).
 * Không đổi hằng số ước tính ở đây; chỉ định dạng kết quả để dùng chung cho danh sách, popup bản đồ
 * và trang chi tiết tin.
 */
import { formatDistance, formatDistanceWithTime, formatTravelTime, type TravelMode } from "@/lib/geo";

export type TravelSource = "OSRM" | "ESTIMATE";

export interface TravelInfo {
  minutes: number;
  km: number;
  mode: TravelMode;
  source: TravelSource;
}

/** Ghi công bắt buộc khi hiển thị dữ liệu dẫn xuất từ OpenStreetMap (giấy phép ODbL). */
export const OSM_ATTRIBUTION = "© OpenStreetMap contributors";
export const ROAD_TRAVEL_HINT = "theo đường đi (OSM)";
export const ESTIMATE_TRAVEL_HINT = "ước tính";
export const STRAIGHT_LINE_HINT = "đường chim bay";

export function isRoadTravel(info: TravelInfo | null | undefined): info is TravelInfo {
  return Boolean(
    info &&
      info.source === "OSRM" &&
      Number.isFinite(info.minutes) &&
      Number.isFinite(info.km) &&
      info.minutes >= 0 &&
      info.km >= 0
  );
}

function formatDuration(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  if (total < 60) return `${total} phút`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return `${hours} giờ${rest ? ` ${rest} phút` : ""}`;
}

/** "11 phút xe máy" (theo đường đi) hoặc "~11 phút xe máy" (ước tính). */
export function formatTravelInfoTime(info: TravelInfo): string {
  const label = info.mode === "walk" ? "đi bộ" : "xe máy";
  const prefix = info.source === "OSRM" ? "" : "~";
  return `${prefix}${formatDuration(info.minutes)} ${label}`;
}

/** "3.2 km · 11 phút xe máy" */
export function formatTravelInfo(info: TravelInfo): string {
  return `${formatDistance(info.km)} · ${formatTravelInfoTime(info)}`;
}

export interface TravelLine {
  /** Dòng hiển thị, VD "3.2 km · 11 phút xe máy" (theo đường đi) hoặc "2.4 km · ~8 phút xe máy" (ước tính). */
  text: string;
  /** Chú thích nguồn ngắn, hiện mờ bên dưới: "theo đường đi (OSM)", "ước tính" hoặc "đường chim bay". */
  hint: string;
  /** Chú thích đầy đủ (tooltip). */
  title: string;
  isRoad: boolean;
}

/**
 * Chọn dòng hiển thị: có kết quả theo đường đi thì dùng, không thì giữ ước tính tại chỗ (luôn có ngay,
 * không phải chờ máy chủ).
 */
export function describeTravel(straightKm: number, road?: TravelInfo | null): TravelLine {
  if (isRoadTravel(road)) {
    return {
      text: formatTravelInfo(road),
      hint: ROAD_TRAVEL_HINT,
      title: `Thời gian ${ROAD_TRAVEL_HINT}: tính trên mạng lưới đường thực tế, chưa tính kẹt xe giờ cao điểm. Đường chim bay ${formatDistance(straightKm)}. ${OSM_ATTRIBUTION}`,
      isRoad: true,
    };
  }
  const hasTime = formatTravelTime(straightKm) !== "";
  return {
    text: formatDistanceWithTime(straightKm),
    hint: hasTime ? ESTIMATE_TRAVEL_HINT : STRAIGHT_LINE_HINT,
    title: hasTime
      ? `Khoảng cách ${STRAIGHT_LINE_HINT}; thời gian ${ESTIMATE_TRAVEL_HINT} theo tốc độ trung bình trong phố, chưa tính kẹt xe giờ cao điểm`
      : `Khoảng cách ${STRAIGHT_LINE_HINT}; quá xa để ${ESTIMATE_TRAVEL_HINT} thời gian di chuyển`,
    isRoad: false,
  };
}

export interface TravelDetail {
  /** Quãng đường hiển thị lớn: theo đường đi khi có, không thì đường chim bay. */
  distance: string;
  /** "11 phút xe máy" hoặc "~8 phút xe máy"; rỗng khi quá xa để ước tính. */
  time: string;
  isRoad: boolean;
}

/** Phiên bản tách dòng (khoảng cách / thời gian) cho thẻ khoảng cách ở trang chi tiết tin. */
export function describeTravelDetail(straightKm: number, road?: TravelInfo | null): TravelDetail {
  if (isRoadTravel(road)) {
    return { distance: formatDistance(road.km), time: formatTravelInfoTime(road), isRoad: true };
  }
  return { distance: formatDistance(straightKm), time: formatTravelTime(straightKm), isRoad: false };
}
