import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConversationStore } from './conversation-store';
import { CopilotOrchestrator } from './copilot-orchestrator.service';
import { Gazetteer } from './gazetteer';
import { ListingCandidate } from './listing-matcher';

const M = 1_000_000;
const AIR = 'Điều hòa / Máy lạnh';

const room = (id: string, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id,
  title: `Phòng ${id}`,
  description: '',
  rentalPrice: 3 * M,
  area: 25,
  maxOccupants: 2,
  roomType: 'HOUSE',
  rentalType: 'PRIVATE',
  amenityNames: [AIR],
  province: 'TP. Hồ Chí Minh',
  district: 'Quận Gò Vấp',
  address: 'Quận Gò Vấp, TP. Hồ Chí Minh',
  latitude: 10.8222,
  longitude: 106.6868,
  vipTier: 'NORMAL',
  priorityLevel: 0,
  isVerified: false,
  aiTrustScore: 85,
  publishedAt: new Date('2026-11-01T00:00:00Z'),
  imageUrl: null,
  posterId: 'owner-1',
  ...data,
});

describe('CopilotOrchestrator', () => {
  let llm: { extract: any; insight: any; advise: any };
  let prisma: any;
  let tracking: { recordSearch: any };
  let orchestrator: CopilotOrchestrator;

  beforeEach(() => {
    const candidates = [
      room('a', { rentalPrice: 2.8 * M }),
      room('b', { rentalPrice: 3.4 * M }),
      room('c', { rentalPrice: 2.5 * M, amenityNames: [] }),
    ];
    const data = {
      getSnapshot: vi.fn().mockResolvedValue({
        candidates,
        gazetteer: new Gazetteer([{ province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', count: 3 }]),
        loadedAt: 0,
      }),
    };
    // AI ngừng hoạt động hoàn toàn: mọi lời gọi trả về null
    llm = {
      extract: vi.fn().mockResolvedValue(null),
      insight: vi.fn().mockResolvedValue(null),
      advise: vi.fn().mockResolvedValue(null),
    };
    prisma = {
      wallet: { findUnique: vi.fn().mockResolvedValue({ balance: 480000 }) },
      viewingAppointment: {
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
      },
      lead: { findUnique: vi.fn().mockResolvedValue(null) },
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'owner-1',
          fullName: 'Chủ trọ A',
          avatarUrl: null,
          phoneNumber: { number: '0912345678' },
        }),
      },
    };
    tracking = { recordSearch: vi.fn().mockResolvedValue({ recorded: true }) };
    orchestrator = new CopilotOrchestrator(data as any, llm as any, new ConversationStore(), prisma, tracking as any);
  });

  it('still answers correctly from the database when the AI is completely down', async () => {
    const res = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 3 triệu có máy lạnh' });

    expect(res.understoodBy).toBe('RULES');
    expect(res.totalMatches).toBe(1);
    expect(res.suggestedListings?.map((c) => c.id)).toEqual(['a', 'b', 'c']);
    expect(res.suggestedListings?.[0].matchNote).toBeUndefined();
    expect(res.suggestedListings?.[1].matchNote).toContain('cao hơn ngân sách');
    expect(res.suggestedListings?.[2].matchNote).toContain('máy lạnh');
    expect(res.message).not.toContain('[Trọ Mate AI]');
    expect(res.appliedFilters).toEqual(['ở Quận Gò Vấp', 'giá dưới 3 triệu', 'có máy lạnh']);
  });

  it('discards an AI remark that states a figure not in the data', async () => {
    llm.insight.mockResolvedValue('Phòng 1 chỉ 1,5 triệu nên rất đáng thuê.');
    const res = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu' });
    expect(res.message).not.toContain('1,5 triệu');
    expect(res.message).not.toContain('Nhận xét');
  });

  it('keeps a grounded AI remark', async () => {
    llm.insight.mockResolvedValue('Phòng 1 rẻ nhất với giá 2,5 triệu, Phòng 2 giá 2,8 triệu có máy lạnh.');
    const res = await orchestrator.chat({ message: 'phòng rẻ nhất ở Gò Vấp dưới 4 triệu' });
    expect(res.message).toContain('**Nhận xét:** Phòng 1 rẻ nhất');
  });

  it('remembers the conversation: refine, compare, then book', async () => {
    const first = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu' });
    const sessionId = first.sessionId!;
    expect(first.suggestedListings).toHaveLength(3);

    const refined = await orchestrator.chat({ message: 'rẻ hơn 2,6 triệu', sessionId });
    expect(refined.appliedFilters).toEqual(['ở Quận Gò Vấp', 'giá dưới 2,6 triệu']);
    expect(refined.suggestedListings?.[0].id).toBe('c');

    await orchestrator.chat({ message: 'tăng ngân sách lên 4 triệu', sessionId });
    const compared = await orchestrator.chat({ message: 'so sánh phòng 1 và 2', sessionId });
    expect(compared.message).toContain('So sánh các phòng');
    expect(compared.suggestedListings).toHaveLength(2);

    const anonymous = await orchestrator.chat({ message: 'đặt lịch xem phòng 1', sessionId });
    expect(anonymous.actions?.[0].actionType).toBe('LOGIN');
    // khách chưa đăng nhập không đọc được số điện thoại chủ trọ
    expect(prisma.user.findUnique).not.toHaveBeenCalled();

    const loggedIn = await orchestrator.chat({ message: 'đặt lịch xem phòng 1', sessionId }, { userId: 'renter-1' });
    expect(loggedIn.actions?.[0]).toMatchObject({
      actionType: 'BOOK_APPOINTMENT',
      metadata: { landlord: { phoneNumber: '0912345678' } },
    });
  });

  describe('booking a viewing inside the conversation', () => {
    // Thứ Tư 25/11/2026, 10:00 giờ Việt Nam
    const NOW = new Date('2026-11-25T03:00:00.000Z');
    const renter = { userId: 'renter-1' };
    let sessionId: string;
    /** Mã tin theo đúng thứ tự trợ lý đã gợi ý: shown[0] là "phòng 1". */
    let shown: string[];

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
      const first = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu' });
      sessionId = first.sessionId!;
      shown = first.suggestedListings!.map((card) => card.id);
    });
    afterEach(() => vi.useRealTimers());

    const say = (message: string, caller: { userId?: string } = renter) => orchestrator.chat({ message, sessionId }, caller);

    it('prepares the exact time for confirmation and creates nothing itself', async () => {
      const reply = await say('đặt lịch xem phòng 1 lúc 5 giờ chiều mai');

      expect(reply.actions?.[0]).toMatchObject({
        actionType: 'CONFIRM_APPOINTMENT',
        metadata: { listingId: shown[0], scheduledAt: '2026-11-26T10:00:00.000Z', displayTime: '17:00 thứ Năm 26/11' },
      });
      expect(reply.actions?.[1].actionType).toBe('BOOK_APPOINTMENT');
      expect(reply.message).toContain('17:00 thứ Năm 26/11');
      expect(reply.message).toContain('Xác nhận');
    });

    it('books without the words "đặt lịch" when a room and an hour are given', async () => {
      const reply = await say('phòng 2 lúc 9h sáng thứ bảy');
      expect(reply.actions?.[0]).toMatchObject({ actionType: 'CONFIRM_APPOINTMENT', metadata: { displayTime: '09:00 thứ Bảy 28/11' } });
    });

    it('asks for the hour, then understands the short answer', async () => {
      const asked = await say('đặt lịch xem phòng 1 ngày mai');
      expect(asked.message).toContain('thứ Năm 26/11');
      expect(asked.message).toContain('mấy giờ');
      expect(asked.actions?.[0].actionType).toBe('BOOK_APPOINTMENT');

      const answered = await say('5 giờ chiều');
      expect(answered.actions?.[0]).toMatchObject({ actionType: 'CONFIRM_APPOINTMENT', metadata: { listingId: shown[0], displayTime: '17:00 thứ Năm 26/11' } });
    });

    it('asks when, then understands a full day and hour', async () => {
      await say('đặt lịch xem phòng 2');
      const answered = await say('9 giờ sáng chủ nhật');
      expect(answered.actions?.[0]).toMatchObject({ actionType: 'CONFIRM_APPOINTMENT', metadata: { displayTime: '09:00 Chủ nhật 29/11' } });
    });

    it('says which hour it assumed when the user did not say morning or afternoon', async () => {
      const reply = await say('đặt lịch xem phòng 1 lúc 5 giờ mai');
      expect(reply.message).toContain('mình hiểu giờ bạn nêu là 17:00');
    });

    it('refuses a time that has passed or is outside viewing hours', async () => {
      const past = await say('đặt lịch xem phòng 1 lúc 8 giờ sáng hôm nay');
      expect(past.message).toContain('đã qua');
      expect(past.actions?.some((action) => action.actionType === 'CONFIRM_APPOINTMENT')).toBe(false);

      const late = await say('đặt lịch xem phòng 1 lúc 11 giờ đêm mai');
      expect(late.message).toContain('ngoài khung giờ');
    });

    it('offers nearby free hours when the landlord already has a confirmed guest', async () => {
      prisma.viewingAppointment.findFirst
        .mockResolvedValueOnce({ id: 'other' }) // 17:00 đã bận
        .mockResolvedValue(null);

      const reply = await say('đặt lịch xem phòng 1 lúc 5 giờ chiều mai');

      expect(reply.message).toContain('đã có lịch với khách khác');
      expect(reply.actions?.some((action) => action.actionType === 'CONFIRM_APPOINTMENT')).toBe(false);
      expect(reply.quickReplies).toEqual(['Phòng 1 lúc 16:00 ngày 26/11', 'Phòng 1 lúc 18:00 ngày 26/11']);

      const picked = await say(reply.quickReplies![1]);
      expect(picked.actions?.[0]).toMatchObject({ actionType: 'CONFIRM_APPOINTMENT', metadata: { displayTime: '18:00 thứ Năm 26/11' } });
    });

    it('does not prepare a second booking when one is already confirmed', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: 'lead-1',
        appointments: [{ id: 'apt-1', status: 'CONFIRMED', scheduledAt: new Date('2026-11-27T02:00:00.000Z') }],
      });
      const reply = await say('đặt lịch xem phòng 1 lúc 5 giờ chiều mai');
      expect(reply.message).toContain('09:00 thứ Sáu 27/11');
      expect(reply.actions?.some((action) => action.actionType === 'CONFIRM_APPOINTMENT')).toBe(false);
    });

    it('tells the user a waiting request will move to the new time', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: 'lead-1',
        appointments: [{ id: 'apt-1', status: 'PENDING', scheduledAt: new Date('2026-11-27T02:00:00.000Z') }],
      });
      const reply = await say('đặt lịch xem phòng 1 lúc 5 giờ chiều mai');
      expect(reply.message).toContain('sẽ được đổi sang giờ mới');
      expect(reply.actions?.[0].actionType).toBe('CONFIRM_APPOINTMENT');
    });

    it('asks an anonymous user to log in and reads nothing about the landlord', async () => {
      const reply = await say('đặt lịch xem phòng 1 lúc 5 giờ chiều mai', {});
      expect(reply.actions?.[0].actionType).toBe('LOGIN');
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.lead.findUnique).not.toHaveBeenCalled();
    });

    it('still treats "phòng thứ hai" as the second room', async () => {
      const reply = await say('đặt lịch xem phòng thứ hai lúc 9h sáng mai');
      expect(reply.actions?.[0]).toMatchObject({ actionType: 'CONFIRM_APPOINTMENT', metadata: { listingId: shown[1], displayTime: '09:00 thứ Năm 26/11' } });
    });

    it('a new search is still a search, not a booking', async () => {
      const reply = await say('phòng dưới 3 triệu ở Gò Vấp');
      expect(reply.appliedFilters).toEqual(['ở Quận Gò Vấp', 'giá dưới 3 triệu']);
    });
  });

  describe('cancelling a viewing', () => {
    it('lists upcoming viewings with one cancel button each, and cancels nothing itself', async () => {
      prisma.viewingAppointment.findMany.mockResolvedValue([
        { id: 'apt-1', status: 'CONFIRMED', scheduledAt: new Date('2026-12-26T10:00:00.000Z'), lead: { listing: { id: 'a', title: 'Phòng a' } } },
      ]);
      prisma.viewingAppointment.update = vi.fn();

      const reply = await orchestrator.chat({ message: 'hủy lịch xem phòng' }, { userId: 'renter-1' });

      expect(reply.actions).toHaveLength(1);
      expect(reply.actions?.[0]).toMatchObject({ actionType: 'CANCEL_APPOINTMENT', metadata: { appointmentId: 'apt-1', listingTitle: 'Phòng a' } });
      expect(prisma.viewingAppointment.findMany.mock.calls[0][0].where.lead).toEqual({ userId: 'renter-1' });
      expect(prisma.viewingAppointment.update).not.toHaveBeenCalled();
    });

    it('says so when there is nothing to cancel, and asks anonymous users to log in', async () => {
      const none = await orchestrator.chat({ message: 'hủy lịch hẹn' }, { userId: 'renter-1' });
      expect(none.message).toContain('không có lịch');
      const anonymous = await orchestrator.chat({ message: 'hủy lịch hẹn' });
      expect(anonymous.actions?.[0].actionType).toBe('LOGIN');
      expect(prisma.viewingAppointment.findMany).toHaveBeenCalledTimes(1);
    });
  });

  it('never reveals account data to an anonymous caller', async () => {
    const anonymous = await orchestrator.chat({ message: 'số dư ví của tôi còn bao nhiêu' });
    expect(anonymous.message).not.toMatch(/480/);
    expect(prisma.wallet.findUnique).not.toHaveBeenCalled();

    const owner = await orchestrator.chat({ message: 'số dư ví của tôi còn bao nhiêu' }, { userId: 'u-1' });
    expect(owner.message).toContain('480.000');
  });

  it('asks for the location instead of guessing when "near me" has no coordinates', async () => {
    const res = await orchestrator.chat({ message: 'tìm phòng gần tôi' });
    expect(res.suggestedListings).toEqual([]);
    expect(res.actions?.[0].actionType).toBe('OPEN_GPS');

    const withGps = await orchestrator.chat({ message: 'tìm phòng gần tôi', latitude: 10.8222, longitude: 106.6868 });
    expect(withGps.suggestedListings).toHaveLength(3);
    expect(withGps.suggestedListings?.[0].distanceKm).toBe(0);
  });

  it('admits it has no answer rather than inventing one when the AI is down', async () => {
    const res = await orchestrator.chat({ message: 'nên thuê trọ vào tháng mấy thì dễ tìm' });
    expect(res.message).toContain('chưa có thông tin chính xác');
    expect(res.suggestedListings).toEqual([]);
  });

  it('records the search as an implicit preference signal, with the visitor identity', async () => {
    await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 3 triệu' }, { visitorId: 'v-1' });
    expect(tracking.recordSearch).toHaveBeenCalledWith(
      { userId: undefined, visitorId: 'v-1' },
      expect.objectContaining({
        searchType: 'AI',
        criteria: expect.objectContaining({ maxPrice: 3 * M, district: 'Quận Gò Vấp' }),
      }),
    );
  });
});

describe('CopilotOrchestrator market valuation', () => {
  it('adds the market verdict to room cards and to the comparison', async () => {
    const candidates = [room('a', { rentalPrice: 2.8 * M }), room('b', { rentalPrice: 3.4 * M })];
    const data = {
      getSnapshot: vi.fn().mockResolvedValue({
        candidates,
        gazetteer: new Gazetteer([{ province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', count: 2 }]),
        loadedAt: 0,
      }),
    };
    const llm = { extract: vi.fn().mockResolvedValue(null), insight: vi.fn().mockResolvedValue(null), advise: vi.fn().mockResolvedValue(null) };
    const value = (deltaPct: number, verdict: 'CHEAP' | 'PRICEY') => ({
      scope: 'DISTRICT_SAME_TYPE', groupLabel: 'phòng trọ ở Quận Gò Vấp', sampleSize: 9, typeAdjusted: false,
      pricePerM2: 112_000, medianPricePerM2: 127_000, expectedPrice: 3.2 * M, expectedLow: 3 * M, expectedHigh: 3.4 * M,
      deltaPct, verdict, note: `${verdict === 'CHEAP' ? 'Rẻ hơn' : 'Cao hơn'} ${Math.abs(deltaPct)}% so với mặt bằng phòng trọ ở Quận Gò Vấp`,
    });
    const pricing = { marketValueOf: vi.fn((l: ListingCandidate) => (l.id === 'a' ? value(-12, 'CHEAP') : value(16, 'PRICEY'))) };
    const orchestrator = new CopilotOrchestrator(
      data as any, llm as any, new ConversationStore(), {} as any, { recordSearch: vi.fn() } as any, pricing as any,
    );

    const res = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu' });
    const cardA = res.suggestedListings?.find((card) => card.id === 'a');
    expect(cardA).toMatchObject({ marketVerdict: 'CHEAP', marketDeltaPct: -12 });
    expect(cardA?.marketNote).toContain('Rẻ hơn 12% so với mặt bằng');

    const compared = await orchestrator.chat({ message: 'so sánh phòng 1 và 2', sessionId: res.sessionId });
    expect(compared.message).toContain('Hời nhất so với mặt bằng khu vực: Phòng 1');
  });
});
