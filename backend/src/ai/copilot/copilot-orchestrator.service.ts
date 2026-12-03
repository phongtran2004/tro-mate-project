import { randomUUID } from 'crypto';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BehaviorTrackingService } from '../../discovery/tracking/behavior-tracking.service';
import { ChatActionItem, CopilotChatDto, CopilotChatResponse } from '../dto/copilot-chat.dto';
import {
  composeComparison,
  composeSearchAnswer,
  isGroundedInsight,
  searchQuickReplies,
  selectShown,
  toInsightRooms,
} from './answer-composer';
import { ConversationStore } from './conversation-store';
import { ConversationState, PendingBooking, SearchSlots, Understanding } from './copilot.types';
import { ListingSnapshot, ListingSnapshotService } from '../../discovery/snapshot/listing-snapshot.service';
import { PriceInsightService } from '../../discovery/pricing/price-insight.service';
import { CopilotLlmService } from './copilot-llm.service';
import { placeKey } from './gazetteer';
import { findAdvice, findKnowledge, KnowledgeEntry } from './knowledge-base';
import { ListingCandidate, MatchedListing, matchListings } from './listing-matcher';
import { formatVnd, hasAnyPhrase, haversineKm, toWords } from './text';
import { scoreAgentConfidence, scoreConfidence } from './confidence';
import { runAgentPlan } from './agent/agent-executor';
import { AgentPlan, planCompoundRequest } from './agent/rule-planner';
import { AgentHost } from './agent/tools';
import { proximityReminder } from './proximity';
import { SECURITY_PHRASES } from './vocabulary';
import {
  hasAnyConstraint,
  mergeSlots,
  reconcileWithRules,
  understandByRules,
  UnderstandingContext,
} from './understanding';
import {
  describeDay,
  describeViewingTime,
  EARLIEST_HOUR,
  LATEST_HOUR,
  MAX_DAYS_AHEAD,
  parseViewingTime,
  resolveViewingTime,
  ViewingTimeProblem,
} from './viewing-time';

/** Hai lịch đã xác nhận của hai khách khác nhau trên cùng một tin phải cách nhau ít nhất chừng này. */
const SLOT_BUFFER_MS = 30 * 60 * 1000;
/** Hai lịch xem phòng của cùng một người ở hai tin khác nhau cách nhau dưới mức này thì coi là trùng giờ. */
const OWN_CLASH_MS = 60 * 60 * 1000;
/** Phòng cách vị trí hiện tại của người dùng xa hơn mức này thì gắn cảnh báo dưới thẻ phòng. */
export const FAR_FROM_USER_KM = 8;
/** Nhắc lịch xem phòng sắp diễn ra trong khoảng này ở đầu cuộc trò chuyện. */
const REMINDER_WINDOW_MS = 48 * 60 * 60 * 1000;
const HOUR_QUICK_REPLIES = ['9 giờ sáng', '2 giờ chiều', '5 giờ chiều', '7 giờ tối'];
const APPOINTMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'chờ chủ trọ xác nhận',
  CONFIRMED: 'đã được xác nhận',
};

export interface CopilotCaller {
  userId?: string;
  visitorId?: string;
  abortSignal?: AbortSignal;
}

const GREETING_MESSAGE = `Chào bạn, mình là trợ lý AI của Trọ Mate. Bạn có thể nhắn cho mình nhu cầu bằng lời thường, ví dụ: **"phòng gần IUH dưới 3 triệu có máy lạnh"**.

Mình tìm phòng theo khu vực, mốc địa điểm, giá, diện tích, loại phòng và tiện ích; lọc tiếp theo ngữ cảnh; so sánh các phòng; soạn lịch xem phòng để bạn xác nhận (ví dụ \"đặt lịch xem phòng 1 lúc 5 giờ chiều mai\"); hủy lịch; và hướng dẫn cách dùng Trọ Mate.`;

const GUARDRAIL_MESSAGE =
  'Mình không thể chia sẻ thông tin về cấu hình, khóa bí mật hay hướng dẫn nội bộ của hệ thống. Mình sẵn sàng giúp bạn tìm phòng trọ hoặc giải đáp cách dùng Trọ Mate.';

const OUT_OF_SCOPE_MESSAGE =
  'Câu hỏi này nằm ngoài phạm vi của mình. Mình chỉ hỗ trợ tìm phòng trọ, kinh nghiệm thuê trọ và cách dùng Trọ Mate. Bạn thử nêu khu vực và ngân sách để mình tìm phòng nhé.';

const NO_ANSWER_MESSAGE =
  'Mình chưa có thông tin chính xác cho câu hỏi này, nên không muốn trả lời phỏng đoán. Bạn có thể hỏi mình về tìm phòng, đặt cọc, hợp đồng, điện nước, hoặc cách dùng các tính năng của Trọ Mate.';

const DEFAULT_QUICK_REPLIES = ['Tìm phòng gần tôi', 'Phòng dưới 3 triệu có máy lạnh', 'Kinh nghiệm đặt cọc an toàn'];

/**
 * Điều phối một lượt trò chuyện: hiểu câu hỏi -> truy xuất dữ liệu thật -> soạn câu trả lời.
 *
 * Nguyên tắc tin cậy:
 * 1. Phòng được gợi ý luôn lấy từ cơ sở dữ liệu và được so khớp bằng mã xác định, không do AI chọn.
 * 2. Câu chữ và thẻ phòng cùng sinh ra từ một danh sách, nên không bao giờ lệch nhau.
 * 3. Không có phòng khớp thì nói là không có, kèm cách nới điều kiện có số liệu thật.
 * 4. AI ngừng hoạt động thì trợ lý vẫn trả lời đúng bằng đường xử lý xác định, không dùng câu giả lập.
 */
@Injectable()
export class CopilotOrchestrator {
  private readonly logger = new Logger(CopilotOrchestrator.name);

  constructor(
    private readonly data: ListingSnapshotService,
    private readonly llm: CopilotLlmService,
    private readonly store: ConversationStore,
    private readonly prisma: PrismaService,
    private readonly tracking: BehaviorTrackingService,
    /** Định giá theo mặt bằng giá/m²; không có (trong kiểm thử) thì thẻ phòng không kèm nhận định giá. */
    @Optional() private readonly pricing?: PriceInsightService,
  ) {}

  async chat(dto: CopilotChatDto, caller: CopilotCaller = {}): Promise<CopilotChatResponse> {
    const message = dto.message.trim().slice(0, 1000);
    const sessionId = dto.sessionId?.trim() || `session-${randomUUID()}`;
    const state = this.store.get(sessionId);
    const snapshot = await this.data.getSnapshot();
    const latitude = this.coordinate(dto.latitude, 90);
    const longitude = this.coordinate(dto.longitude, 180);

    // Yêu cầu nhiều bước ("tìm ... rồi so sánh ... rồi đặt lịch ..."): trợ lý tự gọi lần lượt các công cụ.
    // Chỉ khi kế hoạch bắt đầu bằng bước tìm phòng; câu một việc đi theo luồng cũ không đổi.
    const plan = planCompoundRequest(message, { gazetteer: snapshot.gazetteer, hasPreviousSearch: Boolean(state), latitude, longitude });
    if (plan && plan.steps.length >= 2 && plan.steps[0].tool === 'search_rooms') {
      return this.handleAgentPlan(plan, { sessionId, snapshot, latitude, longitude, caller, state });
    }

    const context: UnderstandingContext = {
      gazetteer: snapshot.gazetteer,
      hasPreviousSearch: Boolean(state),
      latitude,
      longitude,
      shownCount: state?.shown.length ?? 0,
      hasPendingBooking: Boolean(state?.pendingBooking),
    };
    const understanding = await this.understand(message, dto, state, context, snapshot, caller.abortSignal);
    this.logger.debug(`[${understanding.source}] ${understanding.intent} ${JSON.stringify(understanding.slots)}`);

    const response = await this.route(message, understanding, {
      sessionId,
      state,
      snapshot,
      latitude,
      longitude,
      caller,
    });
    const confidence = scoreConfidence({
      intent: understanding.intent,
      appliedCount: response.appliedFilters?.length,
      matchLevel: response.matchLevel,
      unknownLocation: Boolean(understanding.unknownLocation),
      fromKnowledgeBase:
        (understanding.intent === 'FAQ' && Boolean(findKnowledge(message))) ||
        (['FAQ', 'ADVICE'].includes(understanding.intent) && Boolean(findAdvice(message))),
      noAnswer: response.message === NO_ANSWER_MESSAGE,
    });

    // Nhắc lịch xem phòng sắp tới ở đầu cuộc trò chuyện (lời chào hoặc lượt tìm đầu tiên của phiên)
    if (caller.userId && (understanding.intent === 'GREETING' || (!state && understanding.intent === 'SEARCH'))) {
      const reminder = await this.upcomingReminder(caller.userId);
      if (reminder) response.message = `${reminder}\n\n${response.message}`;
    }
    return { ...response, sessionId, understoodBy: understanding.source, confidence };
  }

  /** Chạy kế hoạch nhiều bước với các công cụ là chính logic sẵn có của trợ lý (không viết lại nghiệp vụ). */
  private async handleAgentPlan(
    plan: AgentPlan,
    turn: { sessionId: string; snapshot: ListingSnapshot; latitude?: number; longitude?: number; caller: CopilotCaller; state?: ConversationState },
  ): Promise<CopilotChatResponse> {
    const { sessionId, snapshot, latitude, longitude, caller } = turn;
    const userId = caller.userId;
    const now = new Date();
    const host: AgentHost = {
      snapshot,
      now,
      userId,
      latitude,
      longitude,
      previous: turn.state,
      marketValueOf: (listing) => this.pricing?.marketValueOf(listing) ?? undefined,
      toCard: (item) => this.toCard(item, latitude, longitude),
      findOwnLead: (listingId) =>
        userId
          ? this.prisma.lead.findUnique({
              where: { userId_listingId: { userId, listingId } },
              select: {
                id: true,
                appointments: {
                  where: { status: { in: ['PENDING', 'CONFIRMED'] }, scheduledAt: { gt: now } },
                  orderBy: { scheduledAt: 'asc' },
                  select: { id: true, status: true, scheduledAt: true },
                },
              },
            })
          : Promise.resolve(null),
      slotTaken: (listingId, at, ownLeadId) => this.slotTaken(listingId, at, ownLeadId),
      freeSlotsNear: (listingId, at, ownLeadId) => this.freeSlotsNear(listingId, at, ownLeadId, now),
      findOwnClash: async (listingId, at) => {
        if (!userId) return null;
        const clash = await this.prisma.viewingAppointment.findFirst({
          where: {
            status: { in: ['PENDING', 'CONFIRMED'] },
            scheduledAt: { gt: new Date(at.getTime() - OWN_CLASH_MS), lt: new Date(at.getTime() + OWN_CLASH_MS) },
            lead: { userId, listingId: { not: listingId } },
          },
          select: { scheduledAt: true, status: true, lead: { select: { listing: { select: { title: true } } } } },
        });
        return clash ? { scheduledAt: clash.scheduledAt, status: clash.status, title: clash.lead.listing.title } : null;
      },
      bookingFormAction: (target, label) => this.bookingFormAction(target, label),
      confirmAction: (listing, at, clashed) => {
        const when = describeViewingTime(at);
        return {
          label: clashed ? `Vẫn đặt lịch ${when}` : `Xác nhận đặt lịch ${when}`,
          actionType: 'CONFIRM_APPOINTMENT',
          icon: 'calendar-check',
          metadata: { listingId: listing.id, listingTitle: listing.title, scheduledAt: at.toISOString(), displayTime: when },
        };
      },
      upcomingViewings: () => (userId ? this.upcomingViewings(userId, now) : Promise.resolve([])),
      timeProblemMessage: (problem, at) => this.timeProblemMessage(problem, at),
      replyTime: (at) => this.replyTime(at),
      recordSearch: (query, slots) => this.recordSearch(query, slots, caller),
    };

    const run = await runAgentPlan(plan, host);
    const { memory } = run;
    if (memory.slots) {
      this.store.set(sessionId, {
        slots: memory.slots,
        shown: memory.focus.map(({ item }) => ({
          id: item.listing.id,
          title: item.listing.title,
          rentalPrice: item.listing.rentalPrice,
          area: item.listing.area,
        })),
        pendingBooking: memory.pendingBooking,
      });
    }
    return {
      message: run.message,
      suggestedListings: run.suggestedListings,
      actions: run.actions,
      quickReplies: run.quickReplies,
      appliedFilters: memory.appliedFilters,
      totalMatches: memory.totalMatches,
      matchLevel: memory.matchLevel,
      agentTrace: run.trace,
      sessionId,
      understoodBy: plan.source,
      confidence: scoreAgentConfidence(run.trace),
    };
  }

  /** "📅 Nhắc lịch: ..." cho lịch xem phòng gần nhất trong 48 giờ tới, hoặc null. */
  private async upcomingReminder(userId: string, now: Date = new Date()): Promise<string | null> {
    try {
      const [next] = await this.upcomingViewings(userId, now);
      if (!next || next.scheduledAt.getTime() - now.getTime() > REMINDER_WINDOW_MS) return null;
      return `📅 **Nhắc lịch:** bạn có lịch xem **${next.lead.listing.title}** lúc **${describeViewingTime(next.scheduledAt)}** (${APPOINTMENT_STATUS_LABEL[next.status] ?? next.status}).`;
    } catch (err: any) {
      this.logger.warn(`Không đọc được lịch hẹn để nhắc: ${err.message}`);
      return null;
    }
  }

  private coordinate(value: unknown, limit: number): number | undefined {
    const n = typeof value === 'number' ? value : Number(value);
    return value !== undefined && value !== null && Number.isFinite(n) && Math.abs(n) <= limit ? n : undefined;
  }

  private async understand(
    message: string,
    dto: CopilotChatDto,
    state: ConversationState | undefined,
    context: UnderstandingContext,
    snapshot: ListingSnapshot,
    abortSignal?: AbortSignal,
  ): Promise<Understanding> {
    const rules = understandByRules(message, context);
    // Luật đã chắc chắn với các ý định này; gọi AI chỉ làm chậm thêm.
    if (!['SEARCH', 'ADVICE'].includes(rules.intent)) return rules;

    const previousFilters = state ? matchListings([], state.slots).appliedLabels : [];
    const extraction = await this.llm.extract(
      {
        message,
        history: (dto.history ?? [])
          .filter((turn) => turn.role === 'user' || turn.role === 'assistant')
          .map((turn) => ({ role: turn.role, content: String(turn.content ?? '') })),
        previousFilters,
        shownCount: state?.shown.length ?? 0,
      },
      abortSignal,
    );
    if (!extraction) return rules;
    return reconcileWithRules(extraction, rules, message, context);
  }

  private async route(
    message: string,
    understanding: Understanding,
    turn: {
      sessionId: string;
      state?: ConversationState;
      snapshot: ListingSnapshot;
      latitude?: number;
      longitude?: number;
      caller: CopilotCaller;
    },
  ): Promise<CopilotChatResponse> {
    switch (understanding.intent) {
      case 'SEARCH':
        return this.handleSearch(message, understanding, turn);
      case 'COMPARE':
        return this.handleCompare(understanding, turn.state, turn.snapshot);
      case 'BOOK_VIEWING':
        return this.handleBooking(message, understanding, turn);
      case 'CANCEL_VIEWING':
        return this.handleCancel(turn.caller.userId);
      case 'ACCOUNT':
        return this.handleAccount(understanding, turn.caller.userId);
      case 'FAQ': {
        const knowledge = findKnowledge(message);
        return knowledge ? this.knowledgeResponse(knowledge.entry) : this.handleAdvice(message, turn.caller.abortSignal);
      }
      case 'ADVICE':
        return this.handleAdvice(message, turn.caller.abortSignal);
      case 'GREETING':
        return { message: GREETING_MESSAGE, suggestedListings: [], quickReplies: DEFAULT_QUICK_REPLIES };
      default: {
        if (hasAnyPhrase(toWords(message), SECURITY_PHRASES)) {
          return { message: GUARDRAIL_MESSAGE, suggestedListings: [], quickReplies: DEFAULT_QUICK_REPLIES };
        }
        // Câu ngoài phạm vi có nhắc một địa danh (ví dụ "học phí IUH"): từ chối phần không biết, gợi ý tìm phòng quanh đó
        const anchor = understanding.slots.anchor?.kind === 'LANDMARK' ? understanding.slots.anchor : undefined;
        if (anchor) {
          const shortName = anchor.name.match(/\(([^)]+)\)/)?.[1] ?? anchor.name;
          return {
            message: `Mình là trợ lý tìm phòng trọ nên không có thông tin chính xác về câu hỏi này, và không muốn đoán để bạn khỏi nhận số liệu sai. Bạn nên xem trên trang chính thức của **${anchor.name}**.\n\nNếu bạn đang học hoặc làm việc ở đó, mình có thể tìm ngay phòng trọ quanh **${shortName}** cho bạn.`,
            suggestedListings: [],
            quickReplies: [`Tìm phòng gần ${shortName} dưới 3 triệu`, `Phòng gần ${shortName} có máy lạnh`, 'Kinh nghiệm đặt cọc an toàn'],
          };
        }
        return { message: OUT_OF_SCOPE_MESSAGE, suggestedListings: [], quickReplies: DEFAULT_QUICK_REPLIES };
      }
    }
  }

  // ---------------------------------------------------------------- tìm phòng

  private async handleSearch(
    message: string,
    understanding: Understanding,
    turn: {
      sessionId: string;
      state?: ConversationState;
      snapshot: ListingSnapshot;
      latitude?: number;
      longitude?: number;
      caller: CopilotCaller;
    },
  ): Promise<CopilotChatResponse> {
    const { snapshot, state, latitude, longitude, caller } = turn;

    if (understanding.nearUser && (latitude === undefined || longitude === undefined)) {
      return {
        message: 'Để tìm phòng quanh bạn, mình cần biết vị trí hiện tại. Bạn bấm nút bên dưới để chia sẻ vị trí, hoặc nhắn cho mình tên quận hay trường bạn muốn ở gần.',
        suggestedListings: [],
        actions: [{ label: 'Chia sẻ vị trí của tôi', actionType: 'OPEN_GPS', icon: 'map-pin' }],
        quickReplies: ['Tìm phòng gần IUH', 'Tìm phòng ở Gò Vấp'],
      };
    }

    const slots = mergeSlots(state, understanding, { latitude, longitude });
    const unconstrained = !hasAnyConstraint(slots);
    const report = matchListings(snapshot.candidates, slots);
    const selection = selectShown(report);

    let insight: string | null = null;
    if (!unconstrained && selection.shown.length >= 2) {
      const draft = await this.llm.insight(report.appliedLabels, toInsightRooms(selection.shown), caller.abortSignal);
      if (draft && isGroundedInsight(draft, selection.shown, slots)) insight = draft;
      else if (draft) this.logger.warn(`Bỏ nhận xét của AI vì không bám dữ liệu: ${draft}`);
    }

    const unknownLocation = slots.keyword && selection.shown.length === 0 ? slots.keyword : undefined;
    const answer = composeSearchAnswer({
      slots,
      report,
      selection,
      insight,
      unconstrained,
      unknownLocation,
      popularAreas: this.popularAreas(snapshot),
    });

    if (!unconstrained) {
      this.store.set(turn.sessionId, {
        slots,
        shown: selection.shown.map((item) => ({
          id: item.listing.id,
          title: item.listing.title,
          rentalPrice: item.listing.rentalPrice,
          area: item.listing.area,
        })),
      });
      this.recordSearch(message, slots, caller);
    }

    const cards = selection.shown.map((item) => this.toCard(item, latitude, longitude));
    // Vẫn gợi ý đúng khu vực được hỏi, nhưng nhắc nếu mọi phòng đều xa vị trí hiện tại (ví dụ đang ở TP.HCM hỏi phòng Hà Nội).
    // Lượt "tìm gần tôi" đã lấy chính vị trí người dùng làm mốc nên không cần nhắc.
    const reminder =
      slots.anchor?.kind === 'USER'
        ? null
        : proximityReminder(
            selection.shown.map((item, index) => ({ distanceFromUserKm: cards[index].distanceFromUserKm, province: item.listing.province })),
            FAR_FROM_USER_KM,
          );
    const replies = unconstrained ? DEFAULT_QUICK_REPLIES : searchQuickReplies(report, selection);

    return {
      message: reminder ? `${reminder.message}\n\n${answer}` : answer,
      suggestedListings: cards,
      totalMatches: selection.exactCount,
      viewAllUrl: selection.exactCount > selection.shown.filter((i) => i.exact).length ? this.viewAllUrl(slots) : undefined,
      quickReplies: reminder ? [reminder.quickReply, ...replies.filter((r) => r !== reminder.quickReply)].slice(0, 4) : replies,
      appliedFilters: report.appliedLabels,
      matchLevel: selection.exactCount > 0 ? 'EXACT' : selection.shown.length > 0 ? 'PARTIAL' : 'NONE',
    };
  }

  private toCard(item: MatchedListing, latitude?: number, longitude?: number) {
    const l = item.listing;
    // Đối chiếu với vị trí hiện tại của người dùng (khi trình duyệt cho phép), độc lập với mốc tìm kiếm
    const fromUser =
      latitude !== undefined && longitude !== undefined && Number.isFinite(l.latitude) && Number.isFinite(l.longitude)
        ? Math.round(haversineKm(latitude, longitude, l.latitude, l.longitude) * 10) / 10
        : undefined;
    const warnings =
      fromUser !== undefined && fromUser > FAR_FROM_USER_KM
        ? [`Lưu ý: phòng này cách khá xa vị trí hiện tại của bạn (~${String(fromUser).replace('.', ',')} km)`]
        : undefined;
    const market = this.pricing?.marketValueOf(l) ?? undefined;
    return {
      distanceFromUserKm: fromUser,
      warnings,
      marketVerdict: market?.verdict,
      marketDeltaPct: market?.deltaPct,
      marketNote: market?.note,
      id: l.id,
      title: l.title,
      rentalPrice: l.rentalPrice,
      area: l.area,
      address: l.address,
      imageUrl: l.imageUrl,
      vipTier: l.vipTier,
      isVerified: l.isVerified,
      distanceKm: item.distanceKm === undefined ? undefined : Math.round(item.distanceKm * 10) / 10,
      matchNote: item.notes[0],
    };
  }

  private popularAreas(snapshot: ListingSnapshot): string[] {
    const counts = new Map<string, number>();
    for (const candidate of snapshot.candidates) {
      counts.set(candidate.province, (counts.get(candidate.province) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([province]) => province);
  }

  /**
   * Đường dẫn "Xem tất cả" chỉ được trả về khi trang tìm kiếm thể hiện được ĐẦY ĐỦ các điều kiện đang
   * áp dụng; nếu không, số phòng người dùng thấy ở đó sẽ khác con số trợ lý vừa nêu.
   */
  private viewAllUrl(slots: SearchSlots): string | undefined {
    const inexpressible =
      slots.anchor || slots.keyword || slots.amenities.length || slots.policies.length ||
      slots.minArea !== undefined || slots.maxArea !== undefined || slots.occupants !== undefined ||
      slots.roomTypes.length > 1 || slots.roomTypes.some((type) => !['HOUSE', 'STUDIO', 'SLEEPBOX'].includes(type));
    if (inexpressible) return undefined;
    const params = new URLSearchParams();
    if (slots.province) params.set('province', placeKey(slots.province) === 'ho chi minh' ? 'TP. Hồ Chí Minh' : slots.province);
    if (slots.district) params.set('district', slots.district);
    if (slots.minPrice !== undefined) params.set('minPrice', String(slots.minPrice));
    if (slots.maxPrice !== undefined) params.set('maxPrice', String(slots.maxPrice));
    if (slots.rentalType === 'SHARED') params.set('category', 'O_GHEP');
    else if (slots.roomTypes[0] === 'HOUSE') params.set('category', 'PHONG_TRO');
    else if (slots.roomTypes[0] === 'STUDIO') params.set('category', 'CAN_HO_MINI');
    else if (slots.roomTypes[0] === 'SLEEPBOX') params.set('category', 'KTX_SLEEPBOX');
    const query = params.toString();
    return query ? `/phong-tro?${query}` : '/phong-tro';
  }

  /** Lượt hỏi trợ lý cũng là một tín hiệu sở thích cho hệ thống gợi ý. */
  private recordSearch(message: string, slots: SearchSlots, caller: CopilotCaller): void {
    void this.tracking.recordSearch(
      { userId: caller.userId, visitorId: caller.visitorId },
      {
        rawQuery: message.slice(0, 300),
        searchType: 'AI',
        criteria: {
          minPrice: slots.minPrice,
          maxPrice: slots.maxPrice,
          province: slots.province,
          district: slots.district,
          location: slots.anchor?.name ?? slots.keyword,
          latitude: slots.anchor?.latitude,
          longitude: slots.anchor?.longitude,
          maxDistance: slots.anchor?.radiusKm,
          minArea: slots.minArea,
          maxArea: slots.maxArea,
          occupants: slots.occupants,
          roomType: slots.roomTypes[0],
        },
      },
    );
  }

  // ---------------------------------------------------------------- so sánh, đặt lịch

  private shownListings(
    state: ConversationState | undefined,
    snapshot: ListingSnapshot,
  ): Array<{ index: number; listing: ListingCandidate }> {
    const byId = new Map(snapshot.candidates.map((candidate) => [candidate.id, candidate]));
    return (state?.shown ?? [])
      .map((shown, i) => ({ index: i + 1, listing: byId.get(shown.id) }))
      .filter((item): item is { index: number; listing: ListingCandidate } => Boolean(item.listing));
  }

  private handleCompare(
    understanding: Understanding,
    state: ConversationState | undefined,
    snapshot: ListingSnapshot,
  ): CopilotChatResponse {
    const available = this.shownListings(state, snapshot);
    const wanted = understanding.roomRefs.length >= 2 ? understanding.roomRefs : available.map((item) => item.index);
    const chosen = available.filter((item) => wanted.includes(item.index)).slice(0, 3);
    if (chosen.length < 2) {
      return {
        message: 'Mình cần ít nhất hai phòng đã gợi ý để so sánh. Bạn hãy tìm phòng trước, ví dụ "phòng ở Gò Vấp dưới 4 triệu", rồi nhắn "so sánh phòng 1 và 2".',
        suggestedListings: [],
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }
    const priced = chosen.map((item) => ({ ...item, market: this.pricing?.marketValueOf(item.listing) ?? undefined }));
    return {
      message: composeComparison(priced),
      suggestedListings: chosen.map((item) => this.toCard({ listing: item.listing, exact: true, notes: [] })),
      quickReplies: chosen.map((item) => `Đặt lịch xem phòng ${item.index}`).slice(0, 3),
    };
  }

  /**
   * Đặt lịch xem phòng ngay trong hội thoại. Trợ lý chỉ SOẠN yêu cầu (phòng nào, lúc nào) và kiểm tra
   * trước những gì kiểm tra được; lịch chỉ được tạo khi người dùng bấm nút xác nhận, qua đúng API đặt
   * lịch thông thường. Trợ lý không tự thay người dùng gửi yêu cầu cho chủ trọ.
   */
  private async handleBooking(
    message: string,
    understanding: Understanding,
    turn: { sessionId: string; state?: ConversationState; snapshot: ListingSnapshot; caller: CopilotCaller },
    now: Date = new Date(),
  ): Promise<CopilotChatResponse> {
    const { state, snapshot } = turn;
    const userId = turn.caller.userId;
    const available = this.shownListings(state, snapshot);
    const pending = state?.pendingBooking;
    const target =
      available.find((item) => item.index === understanding.roomRefs[0]) ??
      (understanding.roomRefs.length === 0
        ? available.find((item) => item.listing.id === pending?.listingId) ?? (available.length === 1 ? available[0] : undefined)
        : undefined);
    if (!target) {
      return {
        message: 'Mình chưa xác định được bạn muốn xem phòng nào. Bạn nhắn theo số thứ tự phòng mình vừa gợi ý nhé, ví dụ "đặt lịch xem phòng 1 lúc 5 giờ chiều mai".',
        suggestedListings: [],
        quickReplies: available.slice(0, 3).map((item) => `Đặt lịch xem phòng ${item.index}`),
      };
    }

    const card = this.toCard({ listing: target.listing, exact: true, notes: [] });
    const samePending = pending?.listingId === target.listing.id ? pending : undefined;
    const parsed = understanding.viewingTime ?? parseViewingTime(message, now);
    const day = parsed.day ?? samePending?.day;
    const remember = (booking: PendingBooking | undefined) => {
      if (state) this.store.set(turn.sessionId, { slots: state.slots, shown: state.shown, pendingBooking: booking });
    };

    if (!userId) {
      remember({ listingId: target.listing.id, index: target.index, day });
      return {
        message: `Để đặt lịch xem **${target.listing.title}**, bạn cần đăng nhập trước. Sau khi đăng nhập, nhắn lại "đặt lịch xem phòng ${target.index}" là được.`,
        suggestedListings: [card],
        actions: [{ label: 'Đăng nhập', actionType: 'LOGIN', url: '#login', icon: 'log-in' }],
      };
    }
    if (target.listing.posterId === userId) {
      return { message: 'Đây là tin đăng của chính bạn nên không cần đặt lịch xem phòng.', suggestedListings: [card] };
    }

    const formAction = await this.bookingFormAction(target, parsed.clock ? 'Chọn ngày giờ khác' : `Chọn ngày giờ xem phòng ${target.index}`);
    const price = `${formatVnd(target.listing.rentalPrice)}/tháng`;

    // Chưa có giờ: hỏi lại thay vì tự chọn giờ thay người dùng
    if (!parsed.clock) {
      remember({ listingId: target.listing.id, index: target.index, day });
      return {
        message: day
          ? `Bạn muốn xem **${target.listing.title}** (${price}) vào **${describeDay(day)}** lúc mấy giờ? Nhắn giờ cho mình, ví dụ "5 giờ chiều".`
          : `Bạn muốn xem **${target.listing.title}** (${price}) lúc nào? Nhắn cho mình ngày giờ, ví dụ "5 giờ chiều mai", hoặc bấm nút bên dưới để chọn trên lịch.`,
        suggestedListings: [card],
        actions: [formAction],
        quickReplies: day ? HOUR_QUICK_REPLIES : ['5 giờ chiều mai', '9 giờ sáng thứ bảy', '10 giờ sáng chủ nhật'],
      };
    }

    const resolved = resolveViewingTime({ day, clock: parsed.clock }, now)!;
    if (resolved.problem) {
      remember({ listingId: target.listing.id, index: target.index });
      return {
        message: this.timeProblemMessage(resolved.problem, resolved.at),
        suggestedListings: [card],
        actions: [formAction],
        quickReplies: ['5 giờ chiều mai', '9 giờ sáng thứ bảy'],
      };
    }

    const when = describeViewingTime(resolved.at);
    const mine = await this.prisma.lead.findUnique({
      where: { userId_listingId: { userId, listingId: target.listing.id } },
      select: {
        id: true,
        appointments: {
          where: { status: { in: ['PENDING', 'CONFIRMED'] }, scheduledAt: { gt: now } },
          orderBy: { scheduledAt: 'asc' },
          select: { id: true, status: true, scheduledAt: true },
        },
      },
    });
    const confirmed = mine?.appointments.find((item) => item.status === 'CONFIRMED');
    if (confirmed) {
      remember(undefined);
      return {
        message: `Bạn đã có lịch xem **${target.listing.title}** lúc **${describeViewingTime(confirmed.scheduledAt)}** và chủ trọ đã xác nhận. Muốn đổi giờ, bạn hủy lịch này rồi đặt lại, hoặc liên hệ trực tiếp chủ trọ.`,
        suggestedListings: [card],
        actions: [{ label: 'Xem lịch hẹn của tôi', actionType: 'NAVIGATE', url: '/quan-ly/lich-hen?side=mine', icon: 'calendar' }],
        quickReplies: ['Hủy lịch xem phòng'],
      };
    }

    if (await this.slotTaken(target.listing.id, resolved.at, mine?.id)) {
      const alternatives = await this.freeSlotsNear(target.listing.id, resolved.at, mine?.id, now);
      remember({ listingId: target.listing.id, index: target.index });
      return {
        message: alternatives.length
          ? `Lúc **${when}** chủ trọ đã có lịch với khách khác. Các giờ gần đó còn trống: ${alternatives.map((slot) => `**${describeViewingTime(slot)}**`).join(', ')}. Bạn chọn một giờ nhé.`
          : `Lúc **${when}** chủ trọ đã có lịch với khách khác. Bạn chọn một giờ khác giúp mình nhé.`,
        suggestedListings: [card],
        actions: [formAction],
        quickReplies: alternatives.map((slot) => `Phòng ${target.index} lúc ${this.replyTime(slot)}`),
      };
    }

    // Trùng giờ với lịch xem phòng khác của chính người dùng (tin khác, trong vòng 1 giờ): cảnh báo trước khi gửi
    const ownClash = await this.prisma.viewingAppointment.findFirst({
      where: {
        status: { in: ['PENDING', 'CONFIRMED'] },
        scheduledAt: { gt: new Date(resolved.at.getTime() - OWN_CLASH_MS), lt: new Date(resolved.at.getTime() + OWN_CLASH_MS) },
        lead: { userId, listingId: { not: target.listing.id } },
      },
      select: { scheduledAt: true, status: true, lead: { select: { listing: { select: { title: true } } } } },
    });

    const waiting = mine?.appointments.find((item) => item.status === 'PENDING');
    const notes: string[] = [];
    if (parsed.assumedPeriod) notes.push(`mình hiểu giờ bạn nêu là ${describeViewingTime(resolved.at).slice(0, 5)}`);
    if (resolved.assumedDay) notes.push('bạn không nêu ngày nên mình lấy lần gần nhất');
    remember(undefined);
    const clashWarning = ownClash
      ? `⚠️ **Trùng lịch:** bạn đã có lịch xem **${ownClash.lead.listing.title}** lúc **${describeViewingTime(ownClash.scheduledAt)}** (${APPOINTMENT_STATUS_LABEL[ownClash.status] ?? 'đang chờ'}), quá sát giờ này nên khó kịp di chuyển. Bạn cân nhắc chọn giờ khác trước khi xác nhận.`
      : '';
    return {
      ...(ownClash
        ? { quickReplies: [`Phòng ${target.index} lúc ${this.replyTime(new Date(ownClash.scheduledAt.getTime() + 2 * 60 * 60 * 1000))}`] }
        : {}),
      message: [
        clashWarning,
        `Mình đã soạn yêu cầu xem **${target.listing.title}** (${price}) lúc **${when}**${notes.length ? ` (${notes.join('; ')})` : ''}.`,
        waiting
          ? `Yêu cầu đang chờ của bạn lúc ${describeViewingTime(waiting.scheduledAt)} sẽ được đổi sang giờ mới.`
          : '',
        'Bấm **Xác nhận** để gửi cho chủ trọ. Lịch chỉ chốt sau khi chủ trọ đồng ý, và bạn sẽ được nhắc trước giờ hẹn.',
      ].filter(Boolean).join(' '),
      suggestedListings: [card],
      actions: [
        {
          label: ownClash ? `Vẫn đặt lịch ${when}` : `Xác nhận đặt lịch ${when}`,
          actionType: 'CONFIRM_APPOINTMENT',
          icon: 'calendar-check',
          metadata: {
            listingId: target.listing.id,
            listingTitle: target.listing.title,
            scheduledAt: resolved.at.toISOString(),
            displayTime: when,
          },
        },
        formAction,
      ],
    };
  }

  /** Nút mở form đặt lịch đầy đủ (chọn ngày giờ trên lịch, xem số điện thoại chủ trọ). */
  private async bookingFormAction(target: { index: number; listing: ListingCandidate }, label: string): Promise<ChatActionItem> {
    // Số điện thoại chủ trọ chỉ được đọc cho người đã đăng nhập, đúng như ở trang chi tiết tin
    const poster = await this.prisma.user.findUnique({
      where: { id: target.listing.posterId },
      select: { id: true, fullName: true, avatarUrl: true, phoneNumber: { select: { number: true } } },
    });
    return {
      label,
      actionType: 'BOOK_APPOINTMENT',
      icon: 'calendar',
      metadata: {
        listingId: target.listing.id,
        listingTitle: target.listing.title,
        landlord: {
          id: poster?.id ?? target.listing.posterId,
          name: poster?.fullName ?? 'Chủ trọ',
          phoneNumber: poster?.phoneNumber?.number ?? '',
          avatarUrl: poster?.avatarUrl ?? undefined,
        },
      },
    };
  }

  private timeProblemMessage(problem: ViewingTimeProblem, at: Date): string {
    const when = describeViewingTime(at);
    switch (problem) {
      case 'PAST':
        return `**${when}** đã qua rồi. Bạn chọn một thời điểm sắp tới giúp mình nhé.`;
      case 'TOO_SOON':
        return `**${when}** gần quá, chủ trọ khó kịp xác nhận. Bạn chọn giờ cách hiện tại ít nhất 30 phút nhé.`;
      case 'OUTSIDE_HOURS':
        return `**${when}** nằm ngoài khung giờ xem phòng thông thường (${EARLIEST_HOUR}:00 đến ${LATEST_HOUR}:00). Bạn chọn một giờ trong khung này nhé.`;
      default:
        return `**${when}** xa quá. Mình chỉ soạn lịch trong vòng ${MAX_DAYS_AHEAD} ngày tới, vì sau đó phòng có thể đã được thuê.`;
    }
  }

  /** Chủ trọ đã có lịch ĐÃ XÁC NHẬN với khách khác quanh thời điểm này hay chưa. */
  private async slotTaken(listingId: string, at: Date, ownLeadId?: string): Promise<boolean> {
    const clash = await this.prisma.viewingAppointment.findFirst({
      where: {
        status: 'CONFIRMED',
        scheduledAt: { gte: new Date(at.getTime() - SLOT_BUFFER_MS), lte: new Date(at.getTime() + SLOT_BUFFER_MS) },
        lead: { listingId },
        ...(ownLeadId ? { leadId: { not: ownLeadId } } : {}),
      },
      select: { id: true },
    });
    return Boolean(clash);
  }

  /** Tối đa hai giờ trống gần giờ người dùng muốn (sau 1 giờ, trước 1 giờ, sau 2 giờ). */
  private async freeSlotsNear(listingId: string, at: Date, ownLeadId: string | undefined, now: Date): Promise<Date[]> {
    const free: Date[] = [];
    for (const offsetHours of [1, -1, 2]) {
      const candidate = new Date(at.getTime() + offsetHours * 60 * 60 * 1000);
      const shifted = new Date(candidate.getTime() + 7 * 60 * 60 * 1000);
      const check = resolveViewingTime(
        {
          day: { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() },
          clock: { hour: shifted.getUTCHours(), minute: shifted.getUTCMinutes() },
        },
        now,
      );
      if (!check || check.problem) continue;
      if (await this.slotTaken(listingId, candidate, ownLeadId)) continue;
      free.push(candidate);
      if (free.length === 2) break;
    }
    return free.sort((a, b) => a.getTime() - b.getTime());
  }

  /** "18:00 ngày 26/11": dạng mà bộ đọc thời gian hiểu lại được khi người dùng bấm gợi ý. */
  private replyTime(at: Date): string {
    const text = describeViewingTime(at);
    return `${text.slice(0, 5)} ngày ${text.slice(-5)}`;
  }

  private upcomingViewings(userId: string, now: Date = new Date()) {
    return this.prisma.viewingAppointment.findMany({
      where: { status: { in: ['PENDING', 'CONFIRMED'] }, scheduledAt: { gte: now }, lead: { userId } },
      orderBy: { scheduledAt: 'asc' },
      take: 3,
      select: { id: true, status: true, scheduledAt: true, lead: { select: { listing: { select: { id: true, title: true } } } } },
    });
  }

  /** Hủy lịch xem phòng: liệt kê các lịch sắp tới, mỗi lịch một nút; hủy chỉ diễn ra khi người dùng bấm. */
  private async handleCancel(userId?: string): Promise<CopilotChatResponse> {
    if (!userId) {
      return {
        message: 'Lịch hẹn là thông tin riêng của tài khoản. Bạn đăng nhập rồi nhắn lại "hủy lịch xem phòng" nhé.',
        suggestedListings: [],
        actions: [{ label: 'Đăng nhập', actionType: 'LOGIN', url: '#login', icon: 'log-in' }],
      };
    }
    const upcoming = await this.upcomingViewings(userId);
    if (upcoming.length === 0) {
      return { message: 'Bạn không có lịch xem phòng nào sắp tới để hủy.', suggestedListings: [], quickReplies: DEFAULT_QUICK_REPLIES };
    }
    const lines = upcoming.map(
      (item) => `- **${describeViewingTime(item.scheduledAt)}** · ${item.lead.listing.title} (${APPOINTMENT_STATUS_LABEL[item.status] ?? item.status})`,
    );
    return {
      message: `Lịch xem phòng sắp tới của bạn:\n${lines.join('\n')}\n\nBạn bấm vào lịch muốn hủy. Chủ trọ sẽ được báo ngay.`,
      suggestedListings: [],
      actions: upcoming.map((item) => ({
        label: `Hủy lịch ${describeViewingTime(item.scheduledAt)}`,
        actionType: 'CANCEL_APPOINTMENT' as const,
        icon: 'calendar-x',
        metadata: {
          appointmentId: item.id,
          listingId: item.lead.listing.id,
          listingTitle: item.lead.listing.title,
          displayTime: describeViewingTime(item.scheduledAt),
        },
      })),
    };
  }

  // ---------------------------------------------------------------- tài khoản, hướng dẫn, tư vấn

  private async handleAccount(understanding: Understanding, userId?: string): Promise<CopilotChatResponse> {
    if (!userId) {
      return {
        message: 'Thông tin ví và lịch hẹn là thông tin riêng của tài khoản. Bạn đăng nhập rồi hỏi lại mình nhé.',
        suggestedListings: [],
        actions: [{ label: 'Đăng nhập', actionType: 'LOGIN', url: '#login', icon: 'log-in' }],
      };
    }
    if (understanding.accountTopic === 'APPOINTMENTS') {
      const [asRenter, asLandlord] = await Promise.all([
        this.prisma.viewingAppointment.count({
          where: { status: { in: ['PENDING', 'CONFIRMED'] }, scheduledAt: { gte: new Date() }, lead: { userId } },
        }),
        this.prisma.viewingAppointment.count({
          where: { status: { in: ['PENDING', 'CONFIRMED'] }, scheduledAt: { gte: new Date() }, lead: { listing: { posterId: userId } } },
        }),
      ]);
      const parts = [`Bạn có **${asRenter} lịch xem phòng** sắp tới với vai trò người thuê.`];
      if (asRenter > 0) {
        const upcoming = await this.upcomingViewings(userId);
        parts.push(
          '\n' +
            upcoming
              .map((item) => `- **${describeViewingTime(item.scheduledAt)}** · ${item.lead.listing.title} (${APPOINTMENT_STATUS_LABEL[item.status] ?? item.status})`)
              .join('\n') +
            '\n',
        );
      }
      if (asLandlord > 0) parts.push(`Có **${asLandlord} lịch hẹn** khách đặt xem phòng của bạn.`);
      return {
        message: parts.join(' '),
        suggestedListings: [],
        actions: [{ label: 'Xem lịch hẹn', actionType: 'NAVIGATE', url: '/quan-ly/lich-hen', icon: 'calendar' }],
      };
    }
    const wallet = await this.prisma.wallet.findUnique({ where: { userId }, select: { balance: true } });
    return {
      message: `Số dư ví của bạn hiện là **${Number(wallet?.balance ?? 0).toLocaleString('vi-VN')} đ**.`,
      suggestedListings: [],
      actions: [
        { label: 'Nạp tiền vào ví', actionType: 'DEPOSIT', url: '#deposit', icon: 'wallet' },
        { label: 'Mở ví tiền', actionType: 'NAVIGATE', url: '/quan-ly/vi-tien', icon: 'credit-card' },
      ],
      quickReplies: ['Cách nạp tiền vào ví', 'Bảng giá tin VIP'],
    };
  }

  private knowledgeResponse(entry: KnowledgeEntry): CopilotChatResponse {
    return {
      message: entry.content,
      suggestedListings: [],
      actions: entry.actions?.map((action) => ({ label: action.label, actionType: 'NAVIGATE', url: action.url })),
      quickReplies: entry.quickReplies,
    };
  }

  private async handleAdvice(message: string, abortSignal?: AbortSignal): Promise<CopilotChatResponse> {
    // Câu xin lời khuyên có sẵn trong cẩm nang tư vấn: trả lời ngay bằng nội dung đã soạn, không phụ thuộc AI
    const advice = findAdvice(message);
    if (advice) return this.knowledgeResponse(advice.entry);
    const draft = await this.llm.advise(message, abortSignal);
    const answer = draft ? this.completeSentences(draft) : null;
    return {
      message: answer ?? NO_ANSWER_MESSAGE,
      suggestedListings: [],
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  /** Cắt bỏ câu cuối nếu mô hình bị ngắt giữa chừng, để không hiển thị câu dở dang. */
  private completeSentences(text: string): string | null {
    const trimmed = text.trim();
    if (/[.!?…:)"”]$/.test(trimmed)) return trimmed;
    const lastStop = Math.max(trimmed.lastIndexOf('. '), trimmed.lastIndexOf('.\n'), trimmed.lastIndexOf('!'), trimmed.lastIndexOf('?'));
    const complete = lastStop > 40 ? trimmed.slice(0, lastStop + 1).trim() : '';
    return complete.length >= 40 ? complete : null;
  }
}
