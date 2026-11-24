import { beforeEach, describe, expect, it, vi } from 'vitest';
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
      viewingAppointment: { count: vi.fn().mockResolvedValue(0) },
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
