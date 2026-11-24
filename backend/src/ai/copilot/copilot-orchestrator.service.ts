import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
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
import { ConversationState, SearchSlots, Understanding } from './copilot.types';
import { ListingSnapshot, ListingSnapshotService } from '../../discovery/snapshot/listing-snapshot.service';
import { CopilotLlmService } from './copilot-llm.service';
import { placeKey } from './gazetteer';
import { findKnowledge, KnowledgeEntry } from './knowledge-base';
import { ListingCandidate, MatchedListing, matchListings } from './listing-matcher';
import { formatVnd, hasAnyPhrase, toWords } from './text';
import { SECURITY_PHRASES } from './vocabulary';
import {
  hasAnyConstraint,
  mergeSlots,
  reconcileWithRules,
  understandByRules,
  UnderstandingContext,
} from './understanding';

export interface CopilotCaller {
  userId?: string;
  visitorId?: string;
  abortSignal?: AbortSignal;
}

const GREETING_MESSAGE = `Chào bạn, mình là trợ lý AI của Trọ Mate. Bạn có thể nhắn cho mình nhu cầu bằng lời thường, ví dụ: **"phòng gần IUH dưới 3 triệu có máy lạnh"**.

Mình tìm phòng theo khu vực, mốc địa điểm, giá, diện tích, loại phòng và tiện ích; lọc tiếp theo ngữ cảnh; so sánh các phòng; mở form đặt lịch xem phòng; và hướng dẫn cách dùng Trọ Mate.`;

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
  ) {}

  async chat(dto: CopilotChatDto, caller: CopilotCaller = {}): Promise<CopilotChatResponse> {
    const message = dto.message.trim().slice(0, 1000);
    const sessionId = dto.sessionId?.trim() || `session-${randomUUID()}`;
    const state = this.store.get(sessionId);
    const snapshot = await this.data.getSnapshot();
    const latitude = this.coordinate(dto.latitude, 90);
    const longitude = this.coordinate(dto.longitude, 180);

    const context: UnderstandingContext = {
      gazetteer: snapshot.gazetteer,
      hasPreviousSearch: Boolean(state),
      latitude,
      longitude,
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
    return { ...response, sessionId, understoodBy: understanding.source };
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
        return this.handleBooking(understanding, turn.state, turn.snapshot, turn.caller.userId);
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
      default:
        return {
          message: hasAnyPhrase(toWords(message), SECURITY_PHRASES) ? GUARDRAIL_MESSAGE : OUT_OF_SCOPE_MESSAGE,
          suggestedListings: [],
          quickReplies: DEFAULT_QUICK_REPLIES,
        };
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

    return {
      message: answer,
      suggestedListings: selection.shown.map((item) => this.toCard(item)),
      totalMatches: selection.exactCount,
      viewAllUrl: selection.exactCount > selection.shown.filter((i) => i.exact).length ? this.viewAllUrl(slots) : undefined,
      quickReplies: unconstrained ? DEFAULT_QUICK_REPLIES : searchQuickReplies(report, selection),
      appliedFilters: report.appliedLabels,
      matchLevel: selection.exactCount > 0 ? 'EXACT' : selection.shown.length > 0 ? 'PARTIAL' : 'NONE',
    };
  }

  private toCard(item: MatchedListing) {
    const l = item.listing;
    return {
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
    return {
      message: composeComparison(chosen),
      suggestedListings: chosen.map((item) => this.toCard({ listing: item.listing, exact: true, notes: [] })),
      quickReplies: chosen.map((item) => `Đặt lịch xem phòng ${item.index}`).slice(0, 3),
    };
  }

  private async handleBooking(
    understanding: Understanding,
    state: ConversationState | undefined,
    snapshot: ListingSnapshot,
    userId?: string,
  ): Promise<CopilotChatResponse> {
    const available = this.shownListings(state, snapshot);
    const target = available.find((item) => item.index === understanding.roomRefs[0]);
    if (!target) {
      return {
        message: 'Mình chưa xác định được bạn muốn xem phòng nào. Bạn nhắn theo số thứ tự phòng mình vừa gợi ý nhé, ví dụ "đặt lịch xem phòng 1".',
        suggestedListings: [],
        quickReplies: available.slice(0, 3).map((item) => `Đặt lịch xem phòng ${item.index}`),
      };
    }
    const card = this.toCard({ listing: target.listing, exact: true, notes: [] });
    if (!userId) {
      return {
        message: `Để đặt lịch xem **${target.listing.title}**, bạn cần đăng nhập trước. Sau khi đăng nhập, nhắn lại "đặt lịch xem phòng ${target.index}" là được.`,
        suggestedListings: [card],
        actions: [{ label: 'Đăng nhập', actionType: 'LOGIN', url: '#login', icon: 'log-in' }],
      };
    }
    if (target.listing.posterId === userId) {
      return { message: 'Đây là tin đăng của chính bạn nên không cần đặt lịch xem phòng.', suggestedListings: [card] };
    }

    // Số điện thoại chủ trọ chỉ được đọc cho người đã đăng nhập, đúng như ở trang chi tiết tin
    const poster = await this.prisma.user.findUnique({
      where: { id: target.listing.posterId },
      select: { id: true, fullName: true, avatarUrl: true, phoneNumber: { select: { number: true } } },
    });
    const action: ChatActionItem = {
      label: `Chọn ngày giờ xem phòng ${target.index}`,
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
    return {
      message: `Mình đã chuẩn bị form đặt lịch cho **${target.listing.title}** (${formatVnd(target.listing.rentalPrice)}/tháng). Bạn bấm nút bên dưới để chọn ngày giờ và xác nhận; lịch chỉ được gửi cho chủ trọ sau khi bạn xác nhận.`,
      suggestedListings: [card],
      actions: [action],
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
