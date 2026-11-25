/**
 * Kiểm tra định kỳ "phòng còn trống không?" (quy tắc, không dùng AI).
 *
 * Tin đang hiển thị mà đã lâu chủ trọ không xác nhận thì hệ thống hỏi lại. Chủ trọ trả lời "còn trống"
 * thì tin tiếp tục hiển thị và chu kỳ tính lại từ đầu; trả lời "đã cho thuê" thì tin được ẩn. Không trả
 * lời trong thời gian chờ thì tin tự ẩn, và chủ trọ mở lại được bằng một lần xác nhận, không mất gói VIP
 * hay thời hạn còn lại. Mục đích: người tìm phòng không gọi vào những phòng đã có người thuê.
 */

export const AVAILABILITY_CHECK = 'AVAILABILITY_CHECK';
export const AVAILABILITY_HIDDEN = 'AVAILABILITY_HIDDEN';
export const AVAILABILITY_BATCH = 200;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface AvailabilityConfig {
  enabled: boolean;
  /** Số ngày kể từ lần xác nhận gần nhất thì hỏi lại. */
  checkAfterDays: number;
  /** Số ngày chờ trả lời trước khi tự ẩn tin. */
  graceDays: number;
}

const positiveInt = (raw: string | undefined, fallback: number): number => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

export function availabilityConfig(env: Record<string, string | undefined> = process.env): AvailabilityConfig {
  return {
    enabled: env.AVAILABILITY_CHECK_ENABLED !== 'false',
    checkAfterDays: positiveInt(env.AVAILABILITY_CHECK_AFTER_DAYS, 14),
    graceDays: positiveInt(env.AVAILABILITY_CHECK_GRACE_DAYS, 3),
  };
}

/** Tin được xác nhận trước mốc này thì đến lượt hỏi. */
export function askCutoff(now: Date, config: AvailabilityConfig): Date {
  return new Date(now.getTime() - config.checkAfterDays * DAY_MS);
}

/** Câu hỏi gửi trước mốc này mà chưa được trả lời thì tin bị ẩn. */
export function hideCutoff(now: Date, config: AvailabilityConfig): Date {
  return new Date(now.getTime() - config.graceDays * DAY_MS);
}

/** Hạn trả lời của một câu hỏi, để giao diện nói rõ "tin sẽ tự ẩn sau ngày ...". */
export function answerDeadline(askedAt: Date, config: AvailabilityConfig): Date {
  return new Date(askedAt.getTime() + config.graceDays * DAY_MS);
}

export function askNotice(listing: { id: string; title: string; posterId: string }, config: AvailabilityConfig) {
  return {
    userId: listing.posterId,
    category: AVAILABILITY_CHECK,
    title: 'Phòng còn trống không?',
    content: `Tin "${listing.title}" đã hiển thị hơn ${config.checkAfterDays} ngày. Hãy xác nhận phòng còn trống trong ${config.graceDays} ngày tới; nếu không, tin sẽ tạm ẩn để người tìm phòng không liên hệ nhầm.`,
    referenceId: listing.id,
    actionUrl: '/quan-ly/tin-dang',
  };
}

export function hiddenNotice(listing: { id: string; title: string; posterId: string }) {
  return {
    userId: listing.posterId,
    category: AVAILABILITY_HIDDEN,
    title: 'Tin đã tạm ẩn vì chưa xác nhận còn phòng',
    content: `Tin "${listing.title}" đã tạm ẩn do chưa có xác nhận phòng còn trống. Nếu phòng vẫn còn, bấm "Còn trống" trong mục Quản lý tin đăng để tin hiển thị lại ngay; gói tin và thời hạn còn lại được giữ nguyên.`,
    referenceId: listing.id,
    actionUrl: '/quan-ly/tin-dang',
  };
}
