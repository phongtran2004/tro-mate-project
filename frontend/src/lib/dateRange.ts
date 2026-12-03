/**
 * Khoảng thời gian dùng chung cho mọi trang tổng quan (người thuê, chủ trọ, admin).
 * Giá trị nằm trên URL (?range=7d) để thẻ chỉ số và trang danh sách khi bấm vào dùng ĐÚNG cùng một khoảng.
 * "Hôm nay", "Tháng này" tính theo giờ Việt Nam (UTC+7), không theo giờ máy người dùng.
 */
export type RangeKey = "today" | "7d" | "30d" | "month" | "all";

export const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: "today", label: "Hôm nay" },
  { key: "7d", label: "7 ngày qua" },
  { key: "30d", label: "30 ngày qua" },
  { key: "month", label: "Tháng này" },
  { key: "all", label: "Từ trước tới nay" },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function isRangeKey(value: unknown): value is RangeKey {
  return RANGE_OPTIONS.some((option) => option.key === value);
}

export function parseRange(value: string | null | undefined, fallback: RangeKey = "7d"): RangeKey {
  return isRangeKey(value) ? value : fallback;
}

export function rangeLabel(key: RangeKey): string {
  return RANGE_OPTIONS.find((option) => option.key === key)?.label ?? "";
}

/** Mốc bắt đầu của khoảng (null = từ trước tới nay). */
export function rangeStart(key: RangeKey, now: Date = new Date()): Date | null {
  const local = now.getTime() + VN_OFFSET_MS;
  const startOfToday = local - (local % DAY_MS) - VN_OFFSET_MS;
  switch (key) {
    case "today":
      return new Date(startOfToday);
    case "7d":
      return new Date(now.getTime() - 7 * DAY_MS);
    case "30d":
      return new Date(now.getTime() - 30 * DAY_MS);
    case "month": {
      const d = new Date(local);
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - VN_OFFSET_MS);
    }
    default:
      return null;
  }
}

/** Thời điểm có thuộc khoảng đang chọn không. */
export function inRange(value: string | Date | null | undefined, key: RangeKey, now: Date = new Date()): boolean {
  if (!value) return false;
  const start = rangeStart(key, now);
  const t = new Date(value).getTime();
  return Number.isFinite(t) && (start === null || t >= start.getTime()) && t <= now.getTime();
}
