/**
 * Thống kê trang tổng quan của chủ trọ theo khoảng thời gian (?range=).
 * Mốc thời gian tính theo giờ Việt Nam (UTC+7), giống hệt hàm rangeStart ở frontend (frontend/src/lib/dateRange.ts),
 * để con số trên thẻ chỉ số và danh sách mở ra khi bấm vào luôn dùng cùng một khoảng.
 */
export const STATS_RANGES = ['today', '7d', '30d', 'month', 'all'] as const;
export type StatsRange = (typeof STATS_RANGES)[number];

export type StatsGranularity = 'hour' | 'day' | 'week' | 'month';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const VN_OFFSET_MS = 7 * HOUR_MS;

/** Mốc bắt đầu của khoảng (null = từ trước tới nay). */
export function statsRangeStart(range: StatsRange, now: Date = new Date()): Date | null {
  const local = now.getTime() + VN_OFFSET_MS;
  const startOfToday = local - (local % DAY_MS) - VN_OFFSET_MS;
  switch (range) {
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

/** Đầu giờ / đầu ngày / đầu tuần (thứ Hai) / đầu tháng theo giờ Việt Nam chứa thời điểm ms. */
export function alignToBucket(ms: number, granularity: StatsGranularity): number {
  const local = ms + VN_OFFSET_MS;
  switch (granularity) {
    case 'hour':
      return local - (local % HOUR_MS) - VN_OFFSET_MS;
    case 'day':
      return local - (local % DAY_MS) - VN_OFFSET_MS;
    case 'week': {
      const dayStartLocal = local - (local % DAY_MS);
      const mondayOffset = (new Date(dayStartLocal).getUTCDay() + 6) % 7;
      return dayStartLocal - mondayOffset * DAY_MS - VN_OFFSET_MS;
    }
    case 'month': {
      const d = new Date(local);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - VN_OFFSET_MS;
    }
  }
}

function nextBucket(alignedMs: number, granularity: StatsGranularity): number {
  switch (granularity) {
    case 'hour':
      return alignedMs + HOUR_MS;
    case 'day':
      return alignedMs + DAY_MS;
    case 'week':
      return alignedMs + 7 * DAY_MS;
    case 'month': {
      const d = new Date(alignedMs + VN_OFFSET_MS);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - VN_OFFSET_MS;
    }
  }
}

/** Hôm nay chia theo giờ; tối đa ~1 tháng chia theo ngày; tới ~6 tháng chia theo tuần; dài hơn chia theo tháng. */
export function pickGranularity(range: StatsRange, start: Date, now: Date): StatsGranularity {
  if (range === 'today') return 'hour';
  const span = now.getTime() - start.getTime();
  if (span <= 31 * DAY_MS) return 'day';
  if (span <= 26 * 7 * DAY_MS) return 'week';
  return 'month';
}

/** Danh sách mốc đầu mỗi cột của biểu đồ, từ cột chứa `start` tới cột chứa `now`. */
export function bucketStarts(start: Date, now: Date, granularity: StatsGranularity): number[] {
  const result: number[] = [];
  const last = alignToBucket(now.getTime(), granularity);
  for (let t = alignToBucket(start.getTime(), granularity); t <= last; t = nextBucket(t, granularity)) {
    result.push(t);
  }
  return result;
}

export interface LandlordStatsInput {
  range: StatsRange;
  now: Date;
  /** Lượt xem chi tiết (ListingInteraction VIEW) trên các tin của chủ trọ, đã lọc theo khoảng. */
  viewEvents: Array<{ createdAt: Date; listingId: string }>;
  /** Thời điểm tạo của các khách hàng mới (Lead) trong khoảng. */
  leadDates: Date[];
  /** Số lịch hẹn xem phòng được tạo trong khoảng. */
  appointments: number;
  /** Tin của chủ trọ kèm tổng lượt xem cộng dồn (Listing.viewCount). */
  listings: Array<{ id: string; viewCount: number; createdAt: Date }>;
}

export interface LandlordStatsPoint {
  start: string;
  views: number;
  leads: number;
}

export interface LandlordStats {
  range: StatsRange;
  start: string | null;
  generatedAt: string;
  /** Lượt xem tin trong khoảng (con số trên thẻ chỉ số). */
  views: number;
  /**
   * Nguồn của con số lượt xem: "interactions" = đếm từng lượt xem chi tiết có ghi thời điểm;
   * "viewCount" = tổng lượt xem cộng dồn của các tin (chỉ dùng cho "Từ trước tới nay").
   */
  viewsBasis: 'interactions' | 'viewCount';
  newLeads: number;
  appointments: number;
  /** Lượt xem trong khoảng của từng tin (cùng nguồn với `views`, cộng lại đúng bằng `views`). */
  perListingViews: Record<string, number>;
  series: {
    granularity: StatsGranularity;
    /** Biểu đồ luôn dùng lượt xem có ghi thời điểm; với "Từ trước tới nay" tổng này có thể nhỏ hơn `views`. */
    totalViews: number;
    totalLeads: number;
    points: LandlordStatsPoint[];
  };
}

export function aggregateLandlordStats(input: LandlordStatsInput): LandlordStats {
  const { range, now, viewEvents, leadDates, appointments, listings } = input;
  const rangeStart = statsRangeStart(range, now);
  const useViewCount = rangeStart === null;

  const perListingViews: Record<string, number> = {};
  if (useViewCount) {
    for (const listing of listings) perListingViews[listing.id] = listing.viewCount ?? 0;
  } else {
    for (const listing of listings) perListingViews[listing.id] = 0;
    for (const event of viewEvents) perListingViews[event.listingId] = (perListingViews[event.listingId] ?? 0) + 1;
  }
  const views = Object.values(perListingViews).reduce((sum, value) => sum + value, 0);

  // Với "Từ trước tới nay", biểu đồ bắt đầu từ hoạt động sớm nhất (tin, lượt xem hoặc khách đầu tiên)
  let earliest = now.getTime();
  for (const l of listings) earliest = Math.min(earliest, l.createdAt.getTime());
  for (const e of viewEvents) earliest = Math.min(earliest, e.createdAt.getTime());
  for (const d of leadDates) earliest = Math.min(earliest, d.getTime());
  const chartStart = rangeStart ?? new Date(earliest);
  const granularity = pickGranularity(range, chartStart, now);
  const starts = bucketStarts(chartStart, now, granularity);
  const index = new Map(starts.map((t, i) => [t, i]));
  const points: LandlordStatsPoint[] = starts.map((t) => ({ start: new Date(t).toISOString(), views: 0, leads: 0 }));
  const place = (date: Date) => index.get(alignToBucket(date.getTime(), granularity));
  for (const event of viewEvents) {
    const i = place(event.createdAt);
    if (i !== undefined) points[i].views++;
  }
  for (const date of leadDates) {
    const i = place(date);
    if (i !== undefined) points[i].leads++;
  }

  return {
    range,
    start: rangeStart ? rangeStart.toISOString() : null,
    generatedAt: now.toISOString(),
    views,
    viewsBasis: useViewCount ? 'viewCount' : 'interactions',
    newLeads: leadDates.length,
    appointments,
    perListingViews,
    series: {
      granularity,
      totalViews: points.reduce((sum, p) => sum + p.views, 0),
      totalLeads: points.reduce((sum, p) => sum + p.leads, 0),
      points,
    },
  };
}
