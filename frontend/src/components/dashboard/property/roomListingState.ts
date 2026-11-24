import type { RoomListingSummary } from "@/types/property";

/**
 * Tình trạng tin đăng của một phòng, nhìn từ phía chủ trọ: phòng nào đang được người thuê thấy, phòng
 * nào cần chủ trọ làm gì tiếp. Đây là thông tin chính của màn hình "Dãy trọ & phòng".
 */
export type RoomListingState = "LIVE" | "PENDING" | "REJECTED" | "HIDDEN" | "EXPIRED" | "DRAFT" | "NONE";

/** Nhóm dùng cho bộ lọc: "cần xử lý" là những trạng thái chủ trọ phải tự làm gì đó. */
export type RoomFilter = "ALL" | "LIVE" | "PENDING" | "NEEDS_ACTION" | "NONE";

export type Tone = "positive" | "waiting" | "negative" | "neutral" | "muted";

export interface RoomListingView {
  state: RoomListingState;
  label: string;
  tone: Tone;
  /** Hành động chính cho phòng này, kèm đường dẫn. */
  action: { label: string; href: string };
}

const STATE_BY_STATUS: Record<string, RoomListingState> = {
  PUBLISHED: "LIVE",
  PENDING: "PENDING",
  REJECTED: "REJECTED",
  HIDDEN: "HIDDEN",
  EXPIRED: "EXPIRED",
  DRAFT: "DRAFT",
};

export function listingStateOf(listing?: RoomListingSummary | null): RoomListingState {
  if (!listing) return "NONE";
  return STATE_BY_STATUS[listing.status] ?? "DRAFT";
}

export function filterOf(state: RoomListingState): Exclude<RoomFilter, "ALL"> {
  if (state === "LIVE") return "LIVE";
  if (state === "PENDING") return "PENDING";
  if (state === "NONE") return "NONE";
  return "NEEDS_ACTION";
}

export function describeRoomListing(roomId: string, listing?: RoomListingSummary | null): RoomListingView {
  const state = listingStateOf(listing);
  const edit = listing ? `/dang-tin?edit=${listing.id}` : "";
  switch (state) {
    case "LIVE":
      return { state, label: "Đang hiển thị", tone: "positive", action: { label: "Xem tin", href: `/phong-tro/${listing!.id}` } };
    case "PENDING":
      return { state, label: "Chờ duyệt", tone: "waiting", action: { label: "Sửa tin", href: edit } };
    case "REJECTED":
      return { state, label: "Bị từ chối", tone: "negative", action: { label: "Sửa tin", href: edit } };
    case "HIDDEN":
      return { state, label: "Đang ẩn", tone: "neutral", action: { label: "Quản lý tin", href: "/quan-ly/tin-dang" } };
    case "EXPIRED":
      return { state, label: "Hết hạn", tone: "neutral", action: { label: "Quản lý tin", href: "/quan-ly/tin-dang" } };
    case "DRAFT":
      return { state, label: "Bản nháp", tone: "neutral", action: { label: "Sửa tin", href: edit } };
    default:
      return { state, label: "Chưa đăng tin", tone: "muted", action: { label: "Đăng tin", href: `/dang-tin?room=${roomId}` } };
  }
}

export function floorLabel(floor: number): string {
  return floor === 0 ? "Tầng trệt" : `Tầng ${floor}`;
}

/** Thứ tự phòng: theo tầng, rồi theo số phòng (so sánh số tự nhiên: 2 đứng trước 10). */
export function compareRooms(a: { floor: number; code: string }, b: { floor: number; code: string }): number {
  return a.floor - b.floor || a.code.localeCompare(b.code, "vi", { numeric: true });
}
