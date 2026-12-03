import { Gazetteer } from '../gazetteer';
import { detectRoomRefs } from '../rule-parser';
import { hasAnyPhrase, toWords } from '../text';
import { isOffTopic, understandByRules } from '../understanding';
import { COMPARE_PHRASES, SECURITY_PHRASES } from '../vocabulary';
import { parseViewingTime } from '../viewing-time';
import { AgentToolName, RoomPick } from './tools';

/**
 * Bộ lập kế hoạch bằng luật cho yêu cầu nhiều bước, ví dụ:
 *   "Tìm studio gần IUH dưới 4 triệu, so sánh 2 phòng rẻ nhất rồi đặt lịch xem phòng hời hơn lúc 5h chiều mai"
 *   -> search_rooms -> compare_rooms -> check_schedule_conflict -> draft_viewing_appointment
 *
 * Chỉ lập kế hoạch khi câu có ít nhất HAI việc khác nhau (tìm, so sánh, định giá, đặt lịch); câu một việc đi
 * theo luồng cũ không đổi. Hàm thuần, xác định, kiểm thử được; các bước tham chiếu kết quả bước trước qua
 * cách chọn phòng ("2 phòng rẻ nhất", "phòng hời hơn") thay vì mã tin cụ thể.
 */

export interface PlannedCall {
  tool: AgentToolName;
  args: Record<string, unknown>;
}

export interface AgentPlan {
  source: 'RULES' | 'LLM';
  steps: PlannedCall[];
}

export interface PlannerContext {
  gazetteer: Gazetteer;
  /** Đã có phòng được gợi ý trong cuộc trò chuyện (để so sánh, đặt lịch mà không cần tìm lại). */
  hasPreviousSearch: boolean;
  latitude?: number;
  longitude?: number;
  now?: Date;
}

/** Bộ lập kế hoạch bất kỳ (luật hoặc AI) đều trả về cùng một dạng, rồi được kiểm tra lại theo danh mục công cụ. */
export type AgentPlanner = (message: string, context: PlannerContext) => Promise<AgentPlan | null>;

/** Cụm đặt lịch "chắc chắn". Không dùng "xem phòng" vì "cho mình xem phòng ở Quận 10" là tìm phòng. */
const BOOKING_PHRASES = ['dat lich', 'hen xem', 'hen lich', 'dat hen', 'di xem'];
const BEST_VALUE_PHRASES = ['hoi hon', 'hoi nhat', 'phong hoi', 'dang tien', 'gia tot hon', 'gia tot nhat', 'hop ly hon', 'hop ly nhat'];
const CHEAPEST_PHRASES = ['re hon', 're nhat', 'gia thap nhat', 'thap nhat'];
const FIRST_PHRASES = ['dau tien', 'phong dau', 'can dau'];
/** Câu hỏi về độ hời của giá, coi là một việc riêng (định giá theo mặt bằng). */
const MARKET_PHRASES = ['phong nao hoi', 'hoi nhat', 'co hoi khong', 'gia thi truong', 'mat bang gia', 'so voi mat bang', 'dinh gia', 'dat hay re', 'co dat khong'];
const COUNT_WORDS: Record<string, number> = { '2': 2, '3': 3, hai: 2, ba: 3 };

/** Bỏ dấu, chữ thường, GIỮ NGUYÊN độ dài để vị trí trong chuỗi đã chuẩn hóa trùng với câu gốc. */
function foldSameLength(source: string): string {
  let out = '';
  for (let i = 0; i < source.length; i++) {
    const base = source[i].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace('đ', 'd').charAt(0);
    out += /[a-z0-9]/.test(base) ? base : ' ';
  }
  return out;
}

/** Vị trí đầu tiên của một trong các cụm (khớp trọn từ), hoặc -1. */
function findPhrase(folded: string, phrases: string[]): number {
  let best = -1;
  for (const phrase of phrases) {
    const match = new RegExp(`(?:^|[^a-z0-9])(${phrase.replace(/ /g, '\\s+')})(?=[^a-z0-9]|$)`).exec(folded);
    if (!match) continue;
    const at = match.index + match[0].length - match[1].length;
    if (best < 0 || at < best) best = at;
  }
  return best;
}

/** Bỏ từ nối và dấu câu ở cuối mệnh đề: "Tìm studio gần IUH dưới 4 triệu, " -> "Tìm studio gần IUH dưới 4 triệu". */
function trimClause(clause: string): string {
  return clause.replace(/(?:[\s,;.]|\b(?:rồi|roi|sau đó|sau do|xong|và|va|thì|thi))+$/iu, '').trim();
}

function hasSearchConstraints(text: string, context: PlannerContext): boolean {
  if (!text.trim()) return false;
  const understanding = understandByRules(text, {
    gazetteer: context.gazetteer,
    hasPreviousSearch: false,
    latitude: context.latitude,
    longitude: context.longitude,
    now: context.now,
  });
  const s = understanding.slots;
  return Boolean(
    understanding.nearUser || s.anchor || s.district || s.province ||
      s.minPrice !== undefined || s.maxPrice !== undefined || s.minArea !== undefined || s.maxArea !== undefined ||
      s.roomTypes?.length || s.amenities?.length || s.policies?.length || s.rentalType,
  );
}

function comparePick(clause: string): Record<string, unknown> {
  const folded = foldSameLength(clause);
  const counted = /(?:^|\s)(2|3|hai|ba)\s+(?:phong|can|cai|tin)(?=\s|$)/.exec(folded);
  const count = counted && !/thu\s+$/.test(folded.slice(0, counted.index + 1)) ? COUNT_WORDS[counted[1]] : undefined;
  if (findPhrase(folded, CHEAPEST_PHRASES) >= 0) return { pick: 'cheapest', count: count ?? 2 };
  if (!count) {
    const refs = detectRoomRefs(clause, true);
    if (refs.length >= 2) return { pick: 'index', indexes: refs.slice(0, 3) };
  }
  return { pick: 'first', count: count ?? (findPhrase(folded, FIRST_PHRASES) >= 0 ? 2 : 3) };
}

/** Phòng cần đặt lịch, đọc từ mệnh đề đặt lịch; undefined nếu câu không chỉ rõ. */
function bookingPick(clause: string, now: Date): { room: RoomPick; index?: number } | undefined {
  const folded = foldSameLength(clause);
  if (findPhrase(folded, BEST_VALUE_PHRASES) >= 0) return { room: 'best_value' };
  if (findPhrase(folded, CHEAPEST_PHRASES) >= 0) return { room: 'cheapest' };
  // "thứ hai", "thứ ba" trong mệnh đề có ngày là thứ trong tuần, không phải số thứ tự phòng
  const weekdays = parseViewingTime(clause, now).weekdayOrdinals;
  const digits = new Set([...toWords(clause).matchAll(/(?:phong|can|cai|tin)(?: so)? (\d)(?= |$)/g)].map((m) => Number(m[1])));
  const refs = detectRoomRefs(clause).filter((n) => !weekdays.includes(n) || digits.has(n));
  if (refs.length) return { room: 'index', index: refs[0] };
  if (findPhrase(folded, FIRST_PHRASES) >= 0) return { room: 'first' };
  return undefined;
}

export function planCompoundRequest(message: string, context: PlannerContext): AgentPlan | null {
  const source = (message ?? '').normalize('NFC').slice(0, 1000);
  const words = toWords(source);
  if (!words || hasAnyPhrase(words, SECURITY_PHRASES) || isOffTopic(words)) return null;
  const now = context.now ?? new Date();
  const folded = foldSameLength(source);

  const compareAt = findPhrase(folded, COMPARE_PHRASES);
  const bookAt = findPhrase(folded, BOOKING_PHRASES);
  // "phòng nào hời nhất" là việc riêng chỉ khi đứng ngoài mệnh đề so sánh / đặt lịch ("đặt lịch phòng hời nhất" là cách chọn phòng)
  const foundMarket = findPhrase(folded, MARKET_PHRASES);
  const marketAt = foundMarket >= 0 && compareAt < 0 && (bookAt < 0 || foundMarket < bookAt) ? foundMarket : -1;
  const starts = [compareAt, bookAt, marketAt].filter((at) => at >= 0);
  if (!starts.length) return null;

  // Mệnh đề của mỗi việc: từ cụm nhận diện tới đầu việc kế tiếp
  const clauseFrom = (at: number) => {
    const next = starts.filter((other) => other > at).sort((a, b) => a - b)[0] ?? source.length;
    return source.slice(at, next);
  };

  // Tìm phòng: phần đứng trước việc đầu tiên có điều kiện tìm phòng; hoặc cả câu khi chưa có phòng nào để dùng lại
  const firstAction = Math.min(...starts);
  const searchClause = trimClause(source.slice(0, firstAction));
  const searchQuery = hasSearchConstraints(searchClause, context)
    ? searchClause
    : !context.hasPreviousSearch && hasSearchConstraints(source, context)
      ? trimClause(source)
      : undefined;

  const compareClause = compareAt >= 0 ? clauseFrom(compareAt) : '';
  const bookClause = bookAt >= 0 ? clauseFrom(bookAt) : '';
  const bookTime = parseViewingTime(bookClause, now).clock ? bookClause : parseViewingTime(source, now).clock ? source : bookClause;
  const pick = bookAt >= 0 ? bookingPick(bookClause, now) : undefined;
  // Đặt lịch chỉ tính là một việc khi câu nêu giờ hoặc chỉ rõ phòng ("đặt lịch phòng rẻ nhất")
  const wantsBooking = bookAt >= 0 && (Boolean(parseViewingTime(bookTime, now).clock) || pick !== undefined);
  const wantsCompare = compareAt >= 0;
  const wantsMarket = marketAt >= 0;

  const actions = [Boolean(searchQuery), wantsCompare, wantsMarket, wantsBooking].filter(Boolean).length;
  if (actions < 2) return null;
  // Không tìm mới và cũng chưa có phòng nào trong cuộc trò chuyện: không có gì để so sánh hay đặt lịch
  if (!searchQuery && !context.hasPreviousSearch) return null;

  const steps: PlannedCall[] = [];
  if (searchQuery) steps.push({ tool: 'search_rooms', args: { query: searchQuery } });
  if (wantsCompare) steps.push({ tool: 'compare_rooms', args: comparePick(compareClause) });
  if (wantsMarket) steps.push({ tool: 'get_market_price', args: {} });
  if (wantsBooking) {
    const room = pick ?? { room: wantsCompare || wantsMarket ? 'best_value' : 'first' };
    const time = trimClause(bookTime);
    steps.push({ tool: 'check_schedule_conflict', args: { ...room, time } });
    steps.push({ tool: 'draft_viewing_appointment', args: { ...room, time } });
  }
  return { source: 'RULES', steps };
}
