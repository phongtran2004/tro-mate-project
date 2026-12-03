import { MarketValue } from '../../../discovery/pricing/market-value';
import { ListingSnapshot } from '../../../discovery/snapshot/listing-snapshot.service';
import { ChatActionItem, SuggestedListingCard } from '../../dto/copilot-chat.dto';
import { composeComparison, roomLine, selectShown } from '../answer-composer';
import { ConversationState, PendingBooking, SearchSlots } from '../copilot.types';
import { ListingCandidate, MatchedListing, matchListings } from '../listing-matcher';
import { formatVnd } from '../text';
import { hasAnyConstraint, mergeSlots, understandByRules } from '../understanding';
import { describeViewingTime, parseViewingTime, resolveViewingTime, ViewingTimeProblem } from '../viewing-time';

/**
 * Danh mục công cụ trợ lý được phép tự gọi khi xử lý yêu cầu nhiều bước.
 *
 * Mỗi công cụ chỉ là lớp vỏ mỏng quanh logic sẵn có của trợ lý (bộ đọc điều kiện, bộ so khớp tin, định giá
 * theo mặt bằng, kiểm tra trùng lịch), nên không có quy tắc nghiệp vụ nào bị viết lại. Tham số luôn được kiểm
 * tra và giới hạn trước khi chạy, dù kế hoạch đến từ bộ luật hay từ mô hình AI. Công cụ loại "draft" chỉ SOẠN
 * sẵn thao tác; không công cụ nào ghi dữ liệu, lịch chỉ được tạo khi người dùng bấm Xác nhận.
 */

export type AgentToolName =
  | 'search_rooms'
  | 'compare_rooms'
  | 'get_market_price'
  | 'check_schedule_conflict'
  | 'draft_viewing_appointment'
  | 'get_my_appointments';

export type AgentStepStatus = 'ok' | 'warning' | 'skipped' | 'error';

/** Cách chọn phòng giữa các bước: "phòng hời hơn", "phòng rẻ nhất", "phòng đầu", "phòng 2". */
export const ROOM_PICKS = ['best_value', 'cheapest', 'first', 'index'] as const;
export type RoomPick = (typeof ROOM_PICKS)[number];

export interface OwnLead {
  id: string;
  appointments: Array<{ id: string; status: string; scheduledAt: Date }>;
}

export interface OwnClash {
  scheduledAt: Date;
  status: string;
  title: string;
}

export interface UpcomingViewing {
  id: string;
  status: string;
  scheduledAt: Date;
  lead: { listing: { id: string; title: string } };
}

/** Những gì công cụ được dùng từ trợ lý. Do CopilotOrchestrator cung cấp, nên logic chỉ nằm ở một chỗ. */
export interface AgentHost {
  snapshot: ListingSnapshot;
  now: Date;
  userId?: string;
  latitude?: number;
  longitude?: number;
  previous?: ConversationState;
  marketValueOf(listing: ListingCandidate): MarketValue | undefined;
  toCard(item: MatchedListing): SuggestedListingCard;
  findOwnLead(listingId: string): Promise<OwnLead | null>;
  slotTaken(listingId: string, at: Date, ownLeadId?: string): Promise<boolean>;
  freeSlotsNear(listingId: string, at: Date, ownLeadId?: string): Promise<Date[]>;
  findOwnClash(listingId: string, at: Date): Promise<OwnClash | null>;
  bookingFormAction(target: { index: number; listing: ListingCandidate }, label: string): Promise<ChatActionItem>;
  confirmAction(listing: ListingCandidate, at: Date, clashed: boolean): ChatActionItem;
  upcomingViewings(): Promise<UpcomingViewing[]>;
  timeProblemMessage(problem: ViewingTimeProblem, at: Date): string;
  replyTime(at: Date): string;
  recordSearch(query: string, slots: SearchSlots): void;
}

export interface FocusRoom {
  /** Số thứ tự hiển thị (từ 1), trùng với thứ tự thẻ phòng trong câu trả lời. */
  index: number;
  item: MatchedListing;
}

/** Bộ nhớ làm việc chung giữa các bước: kết quả bước trước là đầu vào của bước sau. */
export interface AgentMemory {
  plannedTools: AgentToolName[];
  slots?: SearchSlots;
  appliedFilters?: string[];
  totalMatches?: number;
  matchLevel?: 'EXACT' | 'PARTIAL' | 'NONE';
  /** Mọi phòng khớp của bước tìm (khớp đủ trước, gần đúng sau). */
  pool: MatchedListing[];
  /** Các phòng đang được nói tới: kết quả hiển thị, hoặc các phòng vừa so sánh. */
  focus: FocusRoom[];
  compared: boolean;
  market: Map<string, MarketValue>;
  target?: FocusRoom & { why: string };
  slot?: { at: Date; when: string; notes: string[]; clash?: OwnClash; waitingAt?: Date; form: ChatActionItem };
  actions: ChatActionItem[];
  quickReplies: string[];
  pendingBooking?: PendingBooking;
  needsLogin?: boolean;
}

export interface AgentToolResult {
  status: AgentStepStatus;
  /** Một dòng cho dòng thời gian "Trợ lý đã thực hiện". */
  summary: string;
  /** Đoạn markdown đưa vào câu trả lời. */
  block?: string;
  /** Các bước sau không thể chạy (thiếu dữ liệu đầu vào). */
  halt?: boolean;
}

export interface AgentContext {
  host: AgentHost;
  memory: AgentMemory;
}

interface SchemaProperty {
  type: 'string' | 'integer' | 'array';
  description: string;
  enum?: string[];
  items?: { type: 'integer' };
}

export interface ToolParameters {
  type: 'object';
  properties: Record<string, SchemaProperty>;
  required?: string[];
}

export interface AgentTool<A = any> {
  name: AgentToolName;
  label: string;
  icon: string;
  /** read: chỉ đọc. draft: soạn sẵn thao tác, chờ người dùng xác nhận. */
  kind: 'read' | 'draft';
  description: string;
  parameters: ToolParameters;
  /** Kiểm tra, lọc trường lạ và giới hạn tham số; null nếu không hợp lệ. */
  parse(raw: unknown): A | null;
  describe(args: A, memory: AgentMemory): string;
  execute(args: A, ctx: AgentContext): Promise<AgentToolResult>;
}

// ---------------------------------------------------------------- kiểm tra tham số

const record = (raw: unknown): Record<string, unknown> | null =>
  raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

function int(value: unknown, min: number, max: number): number | undefined {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined;
}

const VIEWING_HOURS_REPLIES = ['9 giờ sáng', '2 giờ chiều', '5 giờ chiều', '7 giờ tối'];
const STATUS_LABEL: Record<string, string> = { PENDING: 'chờ chủ trọ xác nhận', CONFIRMED: 'đã được xác nhận' };

const pricePerM2 = (l: ListingCandidate) => Math.round(l.rentalPrice / Math.max(l.area, 1));

function verdictShort(m: MarketValue): string {
  return m.verdict === 'FAIR' ? 'ngang mặt bằng' : `${m.verdict === 'CHEAP' ? 'rẻ hơn' : 'cao hơn'} ${Math.abs(m.deltaPct)}%`;
}

/**
 * Chọn một phòng trong các phòng đang được nói tới. "Hời hơn" = giá thấp nhất so với mặt bằng của chính nó
 * (cùng quy tắc với kết luận của bảng so sánh); thiếu dữ liệu mặt bằng thì dùng giá mỗi m² thấp nhất.
 */
export function pickRoom(memory: AgentMemory, host: AgentHost, pick: RoomPick, index?: number): (FocusRoom & { why: string }) | undefined {
  const rooms = memory.focus;
  if (!rooms.length) return undefined;
  if (pick === 'index') {
    const chosen = rooms.find((room) => room.index === index);
    return chosen && { ...chosen, why: `bạn chọn phòng ${chosen.index}` };
  }
  if (rooms.length === 1) return { ...rooms[0], why: 'đây là phòng duy nhất phù hợp' };
  if (pick === 'first') return { ...rooms[0], why: 'đây là phòng đầu tiên trong danh sách' };
  if (pick === 'cheapest') {
    const chosen = [...rooms].sort((a, b) => a.item.listing.rentalPrice - b.item.listing.rentalPrice)[0];
    return { ...chosen, why: `phòng này rẻ nhất (${formatVnd(chosen.item.listing.rentalPrice)}/tháng)` };
  }
  const priced = rooms
    .map((room) => ({ room, market: memory.market.get(room.item.listing.id) ?? host.marketValueOf(room.item.listing) }))
    .filter((entry): entry is { room: FocusRoom; market: MarketValue } => Boolean(entry.market))
    .sort((a, b) => a.market.deltaPct - b.market.deltaPct);
  if (priced.length >= 2 && priced[0].market.deltaPct !== priced[1].market.deltaPct) {
    const { room, market } = priced[0];
    const relation =
      market.verdict === 'PRICEY' ? `gần mặt bằng nhất (cao hơn ${market.deltaPct}%)` : `${verdictShort(market)} so với mặt bằng ${market.groupLabel}`;
    return { ...room, why: `phòng này hời hơn: ${relation}` };
  }
  const chosen = [...rooms].sort(
    (a, b) => pricePerM2(a.item.listing) - pricePerM2(b.item.listing) || a.item.listing.rentalPrice - b.item.listing.rentalPrice,
  )[0];
  return { ...chosen, why: `phòng này hời hơn: giá mỗi m² thấp nhất (${formatVnd(pricePerM2(chosen.item.listing))}/m²)` };
}

// ---------------------------------------------------------------- công cụ

interface SearchArgs {
  query: string;
}

const searchRooms: AgentTool<SearchArgs> = {
  name: 'search_rooms',
  label: 'Tìm phòng',
  icon: 'search',
  kind: 'read',
  description: 'Tìm phòng trọ đang đăng trên Trọ Mate theo điều kiện viết bằng lời (khu vực, mốc địa điểm, giá, diện tích, loại phòng, tiện ích).',
  parameters: {
    type: 'object',
    properties: { query: { type: 'string', description: 'Điều kiện tìm phòng, ví dụ "studio gần IUH dưới 4 triệu".' } },
    required: ['query'],
  },
  parse(raw) {
    const query = text(record(raw)?.query, 300);
    return query ? { query } : null;
  },
  describe(args, memory) {
    return memory.appliedFilters?.length ? memory.appliedFilters.join(' · ') : `"${args.query}"`;
  },
  async execute({ query }, { host, memory }) {
    const understanding = understandByRules(query, {
      gazetteer: host.snapshot.gazetteer,
      hasPreviousSearch: false,
      latitude: host.latitude,
      longitude: host.longitude,
      now: host.now,
    });
    if (understanding.nearUser && (host.latitude === undefined || host.longitude === undefined)) {
      memory.actions.push({ label: 'Chia sẻ vị trí của tôi', actionType: 'OPEN_GPS', icon: 'map-pin' });
      return {
        status: 'error',
        halt: true,
        summary: 'Cần vị trí hiện tại để tìm phòng quanh bạn',
        block: 'Để tìm phòng quanh bạn, mình cần biết vị trí hiện tại. Bạn bấm nút bên dưới để chia sẻ vị trí, hoặc nhắn tên quận hay trường bạn muốn ở gần.',
      };
    }
    // Lượt tìm trong một yêu cầu nhiều bước luôn là lượt tìm mới, không cộng dồn với điều kiện cũ
    const slots = mergeSlots(undefined, { ...understanding, isFollowUp: false, relative: undefined, remove: [] }, {
      latitude: host.latitude,
      longitude: host.longitude,
    });
    if (!hasAnyConstraint(slots)) {
      return {
        status: 'error',
        halt: true,
        summary: 'Chưa rõ điều kiện tìm phòng',
        block: 'Mình chưa rõ bạn muốn tìm phòng ở đâu và giá bao nhiêu. Bạn nêu khu vực và ngân sách giúp mình nhé.',
      };
    }
    const report = matchListings(host.snapshot.candidates, slots);
    const selection = selectShown(report);
    memory.slots = slots;
    memory.appliedFilters = report.appliedLabels;
    memory.totalMatches = selection.exactCount;
    memory.matchLevel = selection.exactCount > 0 ? 'EXACT' : selection.shown.length > 0 ? 'PARTIAL' : 'NONE';
    memory.pool = [...report.exact, ...report.near];
    memory.focus = selection.shown.map((item, i) => ({ index: i + 1, item }));
    host.recordSearch(query, slots);

    const conditions = report.appliedLabels.join(' · ');
    if (!selection.shown.length) {
      const tips = report.suggestions.slice(0, 3);
      memory.quickReplies.push(...tips.map((tip) => tip.prompt));
      return {
        status: 'error',
        halt: true,
        summary: `Không có phòng nào khớp (${conditions})`,
        block: `Hiện chưa có phòng nào khớp điều kiện (${conditions}), nên mình dừng ở bước tìm phòng thay vì so sánh hay đặt lịch trên dữ liệu không có.${
          tips.length ? ` Bạn có thể thử: ${tips.map((tip) => `"${tip.prompt}" (thêm ${tip.count} phòng)`).join(', ')}.` : ''
        }`,
      };
    }
    // Không có bước so sánh phía sau thì liệt kê luôn các phòng để người dùng thấy phòng được chọn nằm ở đâu
    const lines = memory.plannedTools.includes('compare_rooms') ? [] : memory.focus.map((room) => roomLine(room.index, room.item));
    const exact = selection.exactCount > 0;
    return {
      status: exact ? 'ok' : 'warning',
      summary: exact
        ? `Có ${selection.exactCount} phòng khớp đủ điều kiện`
        : `Chưa có phòng khớp đủ; dùng ${selection.shown.length} phòng gần đúng`,
      block: [
        exact
          ? `**Tìm phòng:** có **${selection.exactCount} phòng** khớp đủ điều kiện (${conditions}).`
          : `**Tìm phòng:** chưa có phòng khớp đủ điều kiện (${conditions}); mình dùng ${selection.shown.length} phòng gần đúng, mỗi phòng lệch một điều kiện.`,
        ...lines,
      ].join('\n'),
    };
  },
};

interface CompareArgs {
  pick: 'cheapest' | 'first' | 'index';
  count: number;
  indexes: number[];
}

const compareRooms: AgentTool<CompareArgs> = {
  name: 'compare_rooms',
  label: 'So sánh phòng',
  icon: 'scale',
  kind: 'read',
  description: 'So sánh 2-3 phòng vừa tìm được: giá, diện tích, giá/m² so với mặt bằng khu vực, tiện ích, xác thực.',
  parameters: {
    type: 'object',
    properties: {
      pick: { type: 'string', enum: ['cheapest', 'first', 'index'], description: 'cheapest: n phòng rẻ nhất; first: n phòng đầu; index: theo số thứ tự.' },
      count: { type: 'integer', description: 'Số phòng cần so sánh (2-3).' },
      indexes: { type: 'array', items: { type: 'integer' }, description: 'Số thứ tự phòng (từ 1) khi pick = index.' },
    },
    required: ['pick'],
  },
  parse(raw) {
    const input = record(raw) ?? {};
    const pick = ['cheapest', 'first', 'index'].includes(input.pick as string) ? (input.pick as CompareArgs['pick']) : 'first';
    const indexes = Array.isArray(input.indexes)
      ? [...new Set(input.indexes.map((n) => int(n, 1, 5)).filter((n): n is number => n !== undefined))].slice(0, 3)
      : [];
    if (pick === 'index' && indexes.length < 2) return null;
    return { pick, count: int(input.count, 2, 3) ?? 2, indexes };
  },
  describe(args) {
    if (args.pick === 'index') return `phòng ${args.indexes.join(', ')}`;
    return args.pick === 'cheapest' ? `${args.count} phòng rẻ nhất` : `${args.count} phòng đầu`;
  },
  async execute(args, { host, memory }) {
    let chosen: MatchedListing[];
    if (args.pick === 'index') {
      chosen = memory.focus.filter((room) => args.indexes.includes(room.index)).map((room) => room.item);
    } else if (args.pick === 'cheapest') {
      const exact = memory.pool.filter((item) => item.exact);
      const source = exact.length >= args.count ? exact : memory.pool;
      chosen = [...source].sort((a, b) => a.listing.rentalPrice - b.listing.rentalPrice).slice(0, args.count);
    } else {
      chosen = memory.pool.slice(0, args.count);
    }
    if (chosen.length === 0) {
      return {
        status: 'error',
        halt: true,
        summary: 'Chưa có phòng nào để so sánh',
        block: 'Mình cần ít nhất hai phòng để so sánh. Bạn nêu khu vực và ngân sách để mình tìm phòng trước nhé.',
      };
    }
    if (chosen.length === 1) {
      memory.focus = [{ index: 1, item: chosen[0] }];
      return { status: 'skipped', summary: 'Chỉ có 1 phòng phù hợp nên không cần so sánh' };
    }
    memory.focus = chosen.map((item, i) => ({ index: i + 1, item }));
    memory.compared = true;
    for (const room of memory.focus) {
      const market = host.marketValueOf(room.item.listing);
      if (market) memory.market.set(room.item.listing.id, market);
    }
    const best = pickRoom(memory, host, 'best_value');
    return {
      status: 'ok',
      summary: `${memory.focus.map((room) => `Phòng ${room.index}: ${formatVnd(room.item.listing.rentalPrice)}`).join(', ')}${
        best ? `; hời hơn: Phòng ${best.index}` : ''
      }`,
      block: composeComparison(
        memory.focus.map((room) => ({ index: room.index, listing: room.item.listing, market: memory.market.get(room.item.listing.id) })),
      ),
    };
  },
};

const getMarketPrice: AgentTool<Record<string, never>> = {
  name: 'get_market_price',
  label: 'Định giá theo mặt bằng',
  icon: 'trending-down',
  kind: 'read',
  description: 'Cho biết từng phòng đang xét rẻ hay đắt so với mặt bằng giá/m² của các phòng tương tự cùng khu vực.',
  parameters: { type: 'object', properties: {} },
  parse: () => ({}),
  describe: (_args, memory) => `${Math.min(memory.focus.length, 3)} phòng đang xét`,
  async execute(_args, { host, memory }) {
    const rooms = memory.focus.slice(0, 3);
    if (!rooms.length) return { status: 'error', halt: true, summary: 'Chưa có phòng để định giá' };
    const lines = rooms.map((room) => {
      const market = memory.market.get(room.item.listing.id) ?? host.marketValueOf(room.item.listing);
      if (market) memory.market.set(room.item.listing.id, market);
      return market
        ? `- Phòng ${room.index}: ${market.note}`
        : `- Phòng ${room.index}: chưa đủ tin tương tự để định giá (giá/m² ${formatVnd(pricePerM2(room.item.listing))}/m²)`;
    });
    const best = rooms.length > 1 ? pickRoom(memory, host, 'best_value') : undefined;
    const priced = rooms.filter((room) => memory.market.has(room.item.listing.id));
    return {
      status: priced.length ? 'ok' : 'skipped',
      summary: priced.length
        ? `${priced.map((room) => `Phòng ${room.index}: ${verdictShort(memory.market.get(room.item.listing.id)!)}`).join(' · ')}${best ? `; hời nhất: Phòng ${best.index}` : ''}`
        : 'Chưa đủ dữ liệu mặt bằng; dùng giá mỗi m² để so',
      block: ['**Định giá theo mặt bằng giá/m²:**', ...lines, best ? `- Hời nhất: Phòng ${best.index} (${best.why.replace(/^phòng này hời hơn: /, '')})` : '']
        .filter(Boolean)
        .join('\n'),
    };
  },
};

interface BookingArgs {
  room: RoomPick;
  index?: number;
  time: string;
}

const bookingParameters: ToolParameters = {
  type: 'object',
  properties: {
    room: {
      type: 'string',
      enum: [...ROOM_PICKS],
      description: 'best_value: phòng hời nhất so với mặt bằng; cheapest: phòng rẻ nhất; first: phòng đầu; index: theo số thứ tự.',
    },
    index: { type: 'integer', description: 'Số thứ tự phòng (từ 1) khi room = index.' },
    time: { type: 'string', description: 'Thời điểm xem phòng bằng lời, ví dụ "5 giờ chiều mai" hoặc "17:30 ngày 28/11".' },
  },
  required: ['room', 'time'],
};

function parseBooking(raw: unknown): BookingArgs | null {
  const input = record(raw) ?? {};
  const room = ROOM_PICKS.includes(input.room as RoomPick) ? (input.room as RoomPick) : 'best_value';
  const index = int(input.index, 1, 5);
  if (room === 'index' && index === undefined) return null;
  return { room, index: room === 'index' ? index : undefined, time: text(input.time, 160) };
}

function describeBooking(args: BookingArgs, memory: AgentMemory): string {
  const room = memory.target
    ? `Phòng ${memory.target.index}`
    : { best_value: 'phòng hời hơn', cheapest: 'phòng rẻ nhất', first: 'phòng đầu', index: `phòng ${args.index}` }[args.room];
  return memory.slot ? `${room} · ${memory.slot.when}` : room;
}

/** Kiểm tra trước giờ hẹn bằng đúng các quy tắc của luồng đặt lịch: giờ hợp lệ, lịch đã xác nhận, chủ trọ bận, trùng lịch của chính mình. */
async function checkSlot(args: BookingArgs, { host, memory }: AgentContext): Promise<AgentToolResult> {
  const target = pickRoom(memory, host, args.room, args.index);
  if (!target) {
    return {
      status: 'error',
      halt: true,
      summary: 'Chưa xác định được phòng cần đặt lịch',
      block: 'Mình chưa xác định được bạn muốn xem phòng nào. Bạn nhắn theo số thứ tự phòng, ví dụ "đặt lịch xem phòng 1 lúc 5 giờ chiều mai".',
    };
  }
  memory.target = target;
  const listing = target.item.listing;
  const parsed = parseViewingTime(args.time, host.now);
  if (!host.userId) {
    memory.needsLogin = true;
    memory.pendingBooking = { listingId: listing.id, index: target.index, day: parsed.day };
    return { status: 'skipped', summary: 'Cần đăng nhập để kiểm tra lịch của bạn và của chủ trọ' };
  }
  if (listing.posterId === host.userId) {
    return { status: 'error', halt: true, summary: 'Đây là tin đăng của chính bạn', block: 'Phòng được chọn là tin đăng của chính bạn nên không cần đặt lịch xem phòng.' };
  }
  const form = await host.bookingFormAction({ index: target.index, listing }, parsed.clock ? 'Chọn ngày giờ khác' : `Chọn ngày giờ xem phòng ${target.index}`);
  if (!parsed.clock) {
    memory.pendingBooking = { listingId: listing.id, index: target.index, day: parsed.day };
    memory.actions.push(form);
    memory.quickReplies.push(...(parsed.day ? VIEWING_HOURS_REPLIES : ['5 giờ chiều mai', '9 giờ sáng thứ bảy', '10 giờ sáng chủ nhật']));
    return {
      status: 'skipped',
      halt: true,
      summary: 'Chưa rõ giờ xem phòng',
      block: `Bạn muốn xem **Phòng ${target.index} - ${listing.title}** lúc nào? Nhắn cho mình ngày giờ, ví dụ "5 giờ chiều mai", hoặc bấm nút bên dưới để chọn trên lịch.`,
    };
  }
  const resolved = resolveViewingTime({ day: parsed.day, clock: parsed.clock }, host.now)!;
  if (resolved.problem) {
    memory.pendingBooking = { listingId: listing.id, index: target.index };
    memory.actions.push(form);
    return { status: 'error', halt: true, summary: 'Thời điểm xem phòng không hợp lệ', block: host.timeProblemMessage(resolved.problem, resolved.at) };
  }
  const when = describeViewingTime(resolved.at);
  const lead = await host.findOwnLead(listing.id);
  const confirmed = lead?.appointments.find((item) => item.status === 'CONFIRMED');
  if (confirmed) {
    memory.actions.push({ label: 'Xem lịch hẹn của tôi', actionType: 'NAVIGATE', url: '/quan-ly/lich-hen?side=mine', icon: 'calendar' });
    const at = describeViewingTime(confirmed.scheduledAt);
    return {
      status: 'warning',
      halt: true,
      summary: `Bạn đã có lịch xem phòng này lúc ${at}`,
      block: `Bạn đã có lịch xem **${listing.title}** lúc **${at}** và chủ trọ đã xác nhận. Muốn đổi giờ, bạn hủy lịch này rồi đặt lại, hoặc liên hệ trực tiếp chủ trọ.`,
    };
  }
  if (await host.slotTaken(listing.id, resolved.at, lead?.id)) {
    const alternatives = await host.freeSlotsNear(listing.id, resolved.at, lead?.id);
    memory.pendingBooking = { listingId: listing.id, index: target.index };
    memory.actions.push(form);
    memory.quickReplies.push(...alternatives.map((slot) => `Phòng ${target.index} lúc ${host.replyTime(slot)}`));
    const free = alternatives.map((slot) => `**${describeViewingTime(slot)}**`).join(', ');
    return {
      status: 'warning',
      halt: true,
      summary: `Chủ trọ đã có khách lúc ${when}${alternatives.length ? `; còn trống ${alternatives.map(describeViewingTime).join(', ')}` : ''}`,
      block: `Lúc **${when}** chủ trọ đã có lịch với khách khác nên mình chưa soạn lịch.${free ? ` Các giờ gần đó còn trống: ${free}. Bạn chọn một giờ nhé.` : ' Bạn chọn một giờ khác giúp mình nhé.'}`,
    };
  }
  const clash = await host.findOwnClash(listing.id, resolved.at);
  const notes: string[] = [];
  if (parsed.assumedPeriod) notes.push(`mình hiểu giờ bạn nêu là ${when.slice(0, 5)}`);
  if (resolved.assumedDay) notes.push('bạn không nêu ngày nên mình lấy lần gần nhất');
  memory.slot = {
    at: resolved.at,
    when,
    notes,
    clash: clash ?? undefined,
    waitingAt: lead?.appointments.find((item) => item.status === 'PENDING')?.scheduledAt,
    form,
  };
  if (clash) {
    const at = describeViewingTime(clash.scheduledAt);
    memory.quickReplies.push(`Phòng ${target.index} lúc ${host.replyTime(new Date(clash.scheduledAt.getTime() + 2 * 60 * 60 * 1000))}`);
    return {
      status: 'warning',
      summary: `Trùng lịch: bạn đã có lịch xem "${clash.title}" lúc ${at}`,
      block: `⚠️ **Trùng lịch:** bạn đã có lịch xem **${clash.title}** lúc **${at}** (${STATUS_LABEL[clash.status] ?? 'đang chờ'}), quá sát giờ này nên khó kịp di chuyển. Bạn cân nhắc chọn giờ khác trước khi xác nhận.`,
    };
  }
  return {
    status: 'ok',
    summary: `${when} còn trống, không trùng lịch nào của bạn`,
    block: `**Kiểm tra lịch:** lúc **${when}** chủ trọ chưa có lịch với khách khác và bạn không có lịch xem phòng nào sát giờ này.`,
  };
}

const checkScheduleConflict: AgentTool<BookingArgs> = {
  name: 'check_schedule_conflict',
  label: 'Kiểm tra trùng lịch',
  icon: 'calendar-search',
  kind: 'read',
  description: 'Kiểm tra giờ hẹn xem phòng: giờ hợp lệ, chủ trọ đã có khách khác chưa, người dùng có lịch xem phòng khác sát giờ không.',
  parameters: bookingParameters,
  parse: parseBooking,
  describe: describeBooking,
  execute: checkSlot,
};

const draftViewingAppointment: AgentTool<BookingArgs> = {
  name: 'draft_viewing_appointment',
  label: 'Soạn lịch xem phòng',
  icon: 'calendar-check',
  kind: 'draft',
  description: 'Soạn sẵn yêu cầu xem phòng và trả về nút Xác nhận. Không tự gửi: lịch chỉ được tạo khi người dùng bấm Xác nhận.',
  parameters: bookingParameters,
  parse: parseBooking,
  describe: describeBooking,
  async execute(args, ctx) {
    const { host, memory } = ctx;
    // Kế hoạch bỏ qua bước kiểm tra (ví dụ do mô hình AI lập) thì vẫn kiểm tra trước khi soạn
    if (!memory.slot && !memory.needsLogin) {
      const check = await checkSlot(args, ctx);
      if (check.halt || check.status === 'error') return check;
    }
    const target = memory.target ?? pickRoom(memory, host, args.room, args.index);
    if (!target) return { status: 'error', halt: true, summary: 'Chưa xác định được phòng cần đặt lịch' };
    const listing = target.item.listing;
    if (!host.userId) {
      const parsed = parseViewingTime(args.time, host.now);
      const resolved = parsed.clock ? resolveViewingTime({ day: parsed.day, clock: parsed.clock }, host.now) : undefined;
      const retry = `Đặt lịch xem phòng ${target.index}${resolved && !resolved.problem ? ` lúc ${host.replyTime(resolved.at)}` : ''}`;
      memory.pendingBooking = { listingId: listing.id, index: target.index, day: parsed.day };
      memory.actions.push({ label: 'Đăng nhập', actionType: 'LOGIN', url: '#login', icon: 'log-in' });
      memory.quickReplies.push(retry);
      return {
        status: 'skipped',
        summary: 'Cần đăng nhập để soạn lịch xem phòng',
        block: `Mình chọn **Phòng ${target.index} - ${listing.title}** vì ${target.why.replace(/^phòng này /, '')}. Để đặt lịch xem, bạn cần đăng nhập trước; sau khi đăng nhập, nhắn lại "${retry}" là được.`,
      };
    }
    const slot = memory.slot;
    if (!slot) return { status: 'skipped', summary: 'Chưa có giờ hợp lệ để soạn lịch' };
    memory.actions.push(host.confirmAction(listing, slot.at, Boolean(slot.clash)), slot.form);
    memory.pendingBooking = undefined;
    for (const room of memory.focus) {
      if (room.index !== target.index) memory.quickReplies.push(`Đặt lịch xem phòng ${room.index} lúc ${host.replyTime(slot.at)}`);
    }
    return {
      status: 'ok',
      summary: `Đã soạn lịch xem Phòng ${target.index} lúc ${slot.when}, chờ bạn bấm Xác nhận`,
      block: [
        `**Soạn lịch:** mình chọn **Phòng ${target.index} - ${listing.title}** (${formatVnd(listing.rentalPrice)}/tháng) vì ${target.why.replace(/^phòng này /, '')}, và đã soạn yêu cầu xem phòng lúc **${slot.when}**${slot.notes.length ? ` (${slot.notes.join('; ')})` : ''}.`,
        slot.waitingAt ? `Yêu cầu đang chờ của bạn lúc ${describeViewingTime(slot.waitingAt)} sẽ được đổi sang giờ mới.` : '',
        'Bấm **Xác nhận** để gửi cho chủ trọ. Lịch chỉ chốt sau khi chủ trọ đồng ý, và bạn sẽ được nhắc trước giờ hẹn.',
      ]
        .filter(Boolean)
        .join(' '),
    };
  },
};

const getMyAppointments: AgentTool<Record<string, never>> = {
  name: 'get_my_appointments',
  label: 'Xem lịch hẹn của tôi',
  icon: 'calendar',
  kind: 'read',
  description: 'Liệt kê các lịch xem phòng sắp tới của người dùng đang đăng nhập.',
  parameters: { type: 'object', properties: {} },
  parse: () => ({}),
  describe: () => 'lịch sắp tới',
  async execute(_args, { host, memory }) {
    if (!host.userId) {
      memory.actions.push({ label: 'Đăng nhập', actionType: 'LOGIN', url: '#login', icon: 'log-in' });
      return { status: 'skipped', summary: 'Cần đăng nhập để xem lịch hẹn' };
    }
    const upcoming = await host.upcomingViewings();
    if (!upcoming.length) return { status: 'ok', summary: 'Không có lịch xem phòng nào sắp tới', block: 'Bạn không có lịch xem phòng nào sắp tới.' };
    return {
      status: 'ok',
      summary: `Có ${upcoming.length} lịch xem phòng sắp tới`,
      block: [
        '**Lịch xem phòng sắp tới của bạn:**',
        ...upcoming.map((item) => `- **${describeViewingTime(item.scheduledAt)}** · ${item.lead.listing.title} (${STATUS_LABEL[item.status] ?? item.status})`),
      ].join('\n'),
    };
  },
};

export const AGENT_TOOLS: Record<AgentToolName, AgentTool> = {
  search_rooms: searchRooms,
  compare_rooms: compareRooms,
  get_market_price: getMarketPrice,
  check_schedule_conflict: checkScheduleConflict,
  draft_viewing_appointment: draftViewingAppointment,
  get_my_appointments: getMyAppointments,
};

export const isAgentToolName = (name: unknown): name is AgentToolName => typeof name === 'string' && name in AGENT_TOOLS;

/**
 * Danh mục công cụ ở dạng khai báo hàm (functionDeclarations) của Gemini, để bộ lập kế hoạch bằng AI dùng
 * chung đúng danh mục và lược đồ tham số với bộ luật. Mọi lời gọi mô hình trả về vẫn phải qua `parse`.
 */
export function agentFunctionDeclarations() {
  return Object.values(AGENT_TOOLS).map((tool) => ({ name: tool.name, description: tool.description, parameters: tool.parameters }));
}
