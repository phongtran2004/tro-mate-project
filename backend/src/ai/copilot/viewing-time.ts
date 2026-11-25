/**
 * Đọc ngày giờ hẹn xem phòng từ câu tiếng Việt, ví dụ "5 giờ chiều mai", "9h sáng thứ bảy",
 * "17:30 ngày 28/11". Chỉ dùng luật, không gọi AI: thời gian sai một giờ là hẹn sai, nên phần này
 * phải cho cùng một kết quả mỗi lần và kiểm thử được từng trường hợp.
 *
 * Mọi phép tính dùng giờ Việt Nam (UTC+7, không có giờ mùa hè), không phụ thuộc múi giờ máy chủ.
 */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Khung giờ hợp lý để xem phòng. Ngoài khung này trợ lý đề nghị chọn giờ khác thay vì tự đoán. */
export const EARLIEST_HOUR = 6;
export const LATEST_HOUR = 21;
/** Không nhận lịch xa hơn chừng này ngày: tin có thể đã hết hạn hoặc phòng đã cho thuê. */
export const MAX_DAYS_AHEAD = 30;
/** Lịch phải cách hiện tại ít nhất chừng này phút để chủ trọ còn kịp xác nhận. */
export const MIN_LEAD_MINUTES = 30;

export interface CalendarDay {
  year: number;
  month: number;
  day: number;
}

export interface ClockTime {
  hour: number;
  minute: number;
}

export interface ViewingTime {
  day?: CalendarDay;
  clock?: ClockTime;
  /** Giờ được suy ra (người dùng nói "5 giờ" không kèm sáng/chiều). */
  assumedPeriod: boolean;
  /** Câu có nêu thứ trong tuần ("thứ hai", "thứ ba"): các cụm này trùng với cách gọi "phòng thứ hai". */
  weekdayOrdinals: number[];
}

/** Chữ thường, bỏ dấu, giữ ":" và "/" để đọc "17:30" và "28/11". */
function plain(input: string): string {
  return (input ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9:/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function vietnamDay(at: Date): CalendarDay {
  const shifted = new Date(at.getTime() + VN_OFFSET_MS);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() };
}

export function addDays(day: CalendarDay, count: number): CalendarDay {
  const moved = new Date(Date.UTC(day.year, day.month - 1, day.day + count));
  return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() };
}

/** Thời điểm tuyệt đối của một ngày giờ theo giờ Việt Nam. */
export function toInstant(day: CalendarDay, clock: ClockTime): Date {
  return new Date(Date.UTC(day.year, day.month - 1, day.day, clock.hour, clock.minute) - VN_OFFSET_MS);
}

/** 0 = Chủ nhật ... 6 = Thứ bảy, theo giờ Việt Nam. */
function weekdayOf(day: CalendarDay): number {
  return new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
}

const WEEKDAYS: Array<{ pattern: RegExp; weekday: number; ordinal?: number }> = [
  { pattern: /(?:^| )(?:chu nhat|cn)(?= |$)/, weekday: 0 },
  { pattern: /(?:^| )thu (?:hai|2)(?= |$)/, weekday: 1, ordinal: 2 },
  { pattern: /(?:^| )thu (?:ba|3)(?= |$)/, weekday: 2, ordinal: 3 },
  { pattern: /(?:^| )thu (?:tu|4)(?= |$)/, weekday: 3 },
  { pattern: /(?:^| )thu (?:nam|5)(?= |$)/, weekday: 4 },
  { pattern: /(?:^| )thu (?:sau|6)(?= |$)/, weekday: 5 },
  { pattern: /(?:^| )thu (?:bay|7)(?= |$)/, weekday: 6 },
];

function parseDay(text: string, original: string, today: CalendarDay): { day?: CalendarDay; weekdayOrdinals: number[] } {
  const weekdayOrdinals: number[] = [];

  // 28/11, 28/11/2026
  const slash = text.match(/(?:^| )(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?= |$)/);
  if (slash) {
    const day = Number(slash[1]);
    const month = Number(slash[2]);
    let year = slash[3] ? Number(slash[3]) : today.year;
    if (isRealDate(year, month, day)) {
      // "5/1" nói vào tháng 12 là ngày 5 tháng 1 năm sau
      if (!slash[3] && compareDays({ year, month, day }, today) < 0) year += 1;
      return { day: { year, month, day }, weekdayOrdinals };
    }
  }

  // "ngày 28", "ngày 28 tháng 11", "mùng 5"
  const named = text.match(/(?:^| )(?:ngay|mung|mong) (\d{1,2})(?: thang (\d{1,2}))?(?= |$)/);
  if (named) {
    const day = Number(named[1]);
    let month = named[2] ? Number(named[2]) : today.month;
    let year = today.year;
    if (!named[2] && day < today.day) {
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    } else if (named[2] && compareDays({ year, month, day }, today) < 0) {
      year += 1;
    }
    if (isRealDate(year, month, day)) return { day: { year, month, day }, weekdayOrdinals };
  }

  // "mốt", "ngày kia" (đọc trên câu gốc còn dấu: "mốt" khác "một")
  if (/(?:^|\s)(?:ngày\s+)?mốt(?=\s|$|[.,!?])/i.test(original) || / ngay kia(?= |$)/.test(` ${text}`)) {
    return { day: addDays(today, 2), weekdayOrdinals };
  }
  if (/(?:^| )(?:ngay mai|mai)(?= |$)/.test(text)) return { day: addDays(today, 1), weekdayOrdinals };
  if (/(?:^| )(?:hom nay|bua nay|(?:sang|trua|chieu|toi|dem) nay)(?= |$)/.test(text)) return { day: today, weekdayOrdinals };

  for (const entry of WEEKDAYS) {
    const match = entry.pattern.exec(text);
    if (!match) continue;
    // "phòng thứ hai", "căn thứ ba" là số thứ tự phòng, không phải thứ trong tuần
    const before = text.slice(0, match.index).trim().split(' ').pop() ?? '';
    if (['phong', 'can', 'cai', 'tin'].includes(before)) continue;
    if (entry.ordinal) weekdayOrdinals.push(entry.ordinal);
    let ahead = (entry.weekday - weekdayOf(today) + 7) % 7;
    const nextWeek = /(?:^| )tuan (?:sau|toi)(?= |$)/.test(text);
    if (nextWeek) {
      // "thứ bảy tuần sau": thứ bảy của tuần kế tiếp (tuần bắt đầu từ thứ hai)
      const daysToNextMonday = ((1 - weekdayOf(today) + 7) % 7) || 7;
      ahead = daysToNextMonday + ((entry.weekday + 6) % 7);
    }
    return { day: addDays(today, ahead), weekdayOrdinals };
  }
  return { weekdayOrdinals };
}

function isRealDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const built = new Date(Date.UTC(year, month - 1, day));
  return built.getUTCMonth() === month - 1 && built.getUTCDate() === day;
}

function compareDays(a: CalendarDay, b: CalendarDay): number {
  return Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day);
}

type Period = 'sang' | 'trua' | 'chieu' | 'toi' | 'dem';
const PERIOD = '(sang|trua|chieu|toi|dem)';

function parseClock(text: string): { clock?: ClockTime; assumedPeriod: boolean } {
  // Bỏ phần ngày dạng 28/11 để "28" không bị đọc thành giờ
  const cleaned = text.replace(/\d{1,2}\/\d{1,2}(?:\/\d{4})?/g, ' ');
  const patterns: RegExp[] = [
    // 17:30, 17h30, 5h30 chieu
    new RegExp(`(?:^| )(?:${PERIOD} (?:nay |mai )?)?(?:luc |vao )?(\\d{1,2})[:h](\\d{2})(?: phut)?(?: ${PERIOD})?(?= |$)`),
    // 5h, 5 gio, 5 gio 30, 5 gio ruoi, 5g chieu
    new RegExp(`(?:^| )(?:${PERIOD} (?:nay |mai )?)?(?:luc |vao )?(\\d{1,2}) ?(?:h|g|gio)(?: (\\d{1,2})(?: phut)?| (ruoi))?(?: ${PERIOD})?(?= |$)`),
  ];

  for (const [index, pattern] of patterns.entries()) {
    const match = pattern.exec(cleaned);
    if (!match) continue;
    const before = match[1] as Period | undefined;
    const hour = Number(match[2]);
    let minute: number;
    let after: Period | undefined;
    if (index === 0) {
      minute = Number(match[3]);
      after = match[4] as Period | undefined;
    } else {
      minute = match[4] ? 30 : match[3] ? Number(match[3]) : 0;
      after = match[5] as Period | undefined;
    }
    if (hour > 23 || minute > 59) continue;
    const period = after ?? before;
    return applyPeriod(hour, minute, period);
  }
  return { assumedPeriod: false };
}

function applyPeriod(hour: number, minute: number, period: Period | undefined): { clock?: ClockTime; assumedPeriod: boolean } {
  if (hour >= 13) return { clock: { hour, minute }, assumedPeriod: false };
  if (period === 'sang') return { clock: { hour: hour === 12 ? 0 : hour, minute }, assumedPeriod: false };
  if (period === 'trua') return { clock: { hour: hour <= 2 ? hour + 12 : hour, minute }, assumedPeriod: false };
  if (period === 'chieu' || period === 'toi') return { clock: { hour: hour === 12 ? 12 : hour + 12, minute }, assumedPeriod: false };
  if (period === 'dem') return { clock: { hour: hour >= 9 && hour < 12 ? hour + 12 : hour === 12 ? 0 : hour, minute }, assumedPeriod: false };
  // Không nói sáng hay chiều: 1-6 giờ hiểu là buổi chiều (không ai hẹn xem phòng lúc 5 giờ sáng),
  // 7-11 giờ hiểu là buổi sáng. Trợ lý luôn nêu lại giờ đầy đủ để người dùng kiểm tra.
  if (hour >= 1 && hour <= 6) return { clock: { hour: hour + 12, minute }, assumedPeriod: true };
  return { clock: { hour, minute }, assumedPeriod: hour !== 12 };
}

export function parseViewingTime(message: string, now: Date): ViewingTime {
  const text = plain(message);
  const today = vietnamDay(now);
  const { day, weekdayOrdinals } = parseDay(text, message, today);
  const { clock, assumedPeriod } = parseClock(text);
  return { day, clock, assumedPeriod, weekdayOrdinals };
}

export type ViewingTimeProblem = 'PAST' | 'TOO_SOON' | 'OUTSIDE_HOURS' | 'TOO_FAR';

/**
 * Ghép ngày và giờ thành một thời điểm. Chỉ có giờ thì lấy lần gần nhất sắp tới (hôm nay nếu còn kịp,
 * không thì ngày mai) và đánh dấu là ngày suy ra.
 */
export function resolveViewingTime(
  time: Pick<ViewingTime, 'day' | 'clock'>,
  now: Date,
): { at: Date; assumedDay: boolean; problem?: ViewingTimeProblem } | undefined {
  if (!time.clock) return undefined;
  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60_000;
  let day = time.day;
  let assumedDay = false;
  if (!day) {
    assumedDay = true;
    day = vietnamDay(now);
    if (toInstant(day, time.clock).getTime() < earliest) day = addDays(day, 1);
  }
  const at = toInstant(day, time.clock);
  let problem: ViewingTimeProblem | undefined;
  if (at.getTime() <= now.getTime()) problem = 'PAST';
  else if (at.getTime() < earliest) problem = 'TOO_SOON';
  else if (time.clock.hour < EARLIEST_HOUR || time.clock.hour > LATEST_HOUR || (time.clock.hour === LATEST_HOUR && time.clock.minute > 0))
    problem = 'OUTSIDE_HOURS';
  else if (at.getTime() - now.getTime() > MAX_DAYS_AHEAD * DAY_MS) problem = 'TOO_FAR';
  return { at, assumedDay, problem };
}

const WEEKDAY_NAMES = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
const two = (value: number) => String(value).padStart(2, '0');

/** "17:00 thứ Năm 26/11" — cách ghi đầy đủ để người dùng kiểm tra lại trước khi xác nhận. */
export function describeViewingTime(at: Date): string {
  const day = vietnamDay(at);
  const shifted = new Date(at.getTime() + VN_OFFSET_MS);
  return `${two(shifted.getUTCHours())}:${two(shifted.getUTCMinutes())} ${WEEKDAY_NAMES[weekdayOf(day)]} ${two(day.day)}/${two(day.month)}`;
}

export function describeDay(day: CalendarDay): string {
  return `${WEEKDAY_NAMES[weekdayOf(day)]} ${two(day.day)}/${two(day.month)}`;
}
