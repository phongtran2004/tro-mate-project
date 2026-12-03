/**
 * Khoảng thời gian cho các số liệu trang quản trị (?range=today|7d|30d|month|all).
 * Tính y hệt frontend/src/lib/dateRange.ts → rangeStart: "Hôm nay", "Tháng này" theo giờ Việt Nam (UTC+7),
 * để con số trên thẻ chỉ số luôn bằng số dòng của danh sách khi bấm vào.
 */
export const ADMIN_RANGE_KEYS = ['today', '7d', '30d', 'month', 'all'] as const;
export type AdminRangeKey = (typeof ADMIN_RANGE_KEYS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function isAdminRangeKey(value: unknown): value is AdminRangeKey {
  return typeof value === 'string' && (ADMIN_RANGE_KEYS as readonly string[]).includes(value);
}

/** Mốc bắt đầu của khoảng (null = từ trước tới nay). */
export function adminRangeStart(key: AdminRangeKey | undefined, now: Date = new Date()): Date | null {
  const local = now.getTime() + VN_OFFSET_MS;
  const startOfToday = local - (local % DAY_MS) - VN_OFFSET_MS;
  switch (key) {
    case 'today':
      return new Date(startOfToday);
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

/** Điều kiện Prisma "trường thời gian >= mốc bắt đầu"; rỗng khi xem từ trước tới nay. */
export function sinceFilter<K extends string>(field: K, start: Date | null): Partial<Record<K, { gte: Date }>> {
  return start ? ({ [field]: { gte: start } } as Record<K, { gte: Date }>) : {};
}
