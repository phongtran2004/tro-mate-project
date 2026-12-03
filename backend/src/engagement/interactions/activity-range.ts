/**
 * Khoảng thời gian của trang tổng quan người thuê, khớp từng mili-giây với frontend/src/lib/dateRange.ts (rangeStart)
 * để thẻ chỉ số và danh sách khi bấm vào dùng đúng cùng một mốc.
 * "Hôm nay", "Tháng này" tính theo giờ Việt Nam (UTC+7), không theo giờ máy chủ.
 */
export const ACTIVITY_RANGES = ['today', '7d', '30d', 'month', 'all'] as const;
export type ActivityRange = (typeof ACTIVITY_RANGES)[number];

export const DAY_MS = 24 * 60 * 60 * 1000;
export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Mốc 0 giờ hôm nay theo giờ Việt Nam. */
export function startOfVietnamDay(now: Date): Date {
  const local = now.getTime() + VN_OFFSET_MS;
  return new Date(local - (local % DAY_MS) - VN_OFFSET_MS);
}

/** Mốc bắt đầu của khoảng (null = từ trước tới nay). */
export function activityRangeStart(range: ActivityRange, now: Date = new Date()): Date | null {
  const local = now.getTime() + VN_OFFSET_MS;
  switch (range) {
    case 'today':
      return startOfVietnamDay(now);
    case '7d':
      return new Date(now.getTime() - 7 * DAY_MS);
    case '30d':
      return new Date(now.getTime() - 30 * DAY_MS);
    case 'month': {
      const d = new Date(local);
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - VN_OFFSET_MS);
    }
    default:
      return null;
  }
}
