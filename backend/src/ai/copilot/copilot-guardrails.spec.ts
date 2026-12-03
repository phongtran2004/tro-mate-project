import { beforeEach, describe, expect, it, vi } from 'vitest';
import { scoreConfidence } from './confidence';
import { ConversationStore } from './conversation-store';
import { CopilotOrchestrator, FAR_FROM_USER_KM } from './copilot-orchestrator.service';
import { Gazetteer } from './gazetteer';
import { ListingCandidate } from './listing-matcher';
import { isOffTopic, understandByRules } from './understanding';
import { toWords } from './text';

const M = 1_000_000;
const gazetteer = new Gazetteer([
  { province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', count: 3 },
  { province: 'TP. Hồ Chí Minh', district: 'Quận 12', count: 2 },
]);

const room = (id: string, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id,
  title: `Phòng ${id}`,
  description: '',
  rentalPrice: 3 * M,
  area: 25,
  maxOccupants: 2,
  roomType: 'HOUSE',
  rentalType: 'PRIVATE',
  amenityNames: ['Điều hòa / Máy lạnh'],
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

describe('Lớp bảo vệ: câu hỏi ngoài phạm vi thuê trọ (rule layer)', () => {
  const rules = (message: string) => understandByRules(message, { gazetteer, hasPreviousSearch: false });

  it.each([
    'Học phí trường Đại học Công nghiệp TP.HCM (IUH) năm nay bao nhiêu?',
    'Học phí IUH năm nay bao nhiêu?',
    'điểm chuẩn Bách Khoa 2026',
    'IUH tuyển sinh ngành nào',
    'thời tiết Gò Vấp hôm nay thế nào',
    'giá vàng hôm nay bao nhiêu',
    'tối nay bóng đá Việt Nam đá mấy giờ',
    'viết code python giúp mình',
    'làm thơ về mùa thu đi',
    'giải bài tập toán cao cấp giúp mình',
  ])('"%s" là ngoài phạm vi, không biến thành lượt tìm phòng', (message) => {
    const result = rules(message);
    expect(result.intent).toBe('OUT_OF_SCOPE');
  });

  it.each([
    'tìm phòng gần IUH dưới 3 triệu',
    'phòng trọ gần trường công nghiệp tầm 3 củ rưỡi đổ lại có gác',
    'tiền điện phòng trọ tính thế nào cho đúng',
    'phòng gần IUH cho sinh viên đóng học phí xong còn ít tiền, dưới 2 triệu',
  ])('"%s" vẫn là câu hỏi thuê trọ', (message) => {
    expect(rules(message).intent).not.toBe('OUT_OF_SCOPE');
  });

  it('nhận "trường công nghiệp" là mốc IUH và hiểu giá, gác, không chung chủ', () => {
    const result = rules('tìm phòng gần trường công nghiệp tầm 3 củ rưỡi đổ lại, có gác, không chung chủ, giờ giấc tự do');
    expect(result.intent).toBe('SEARCH');
    expect(result.slots.anchor?.name).toContain('IUH');
    expect(result.slots.maxPrice).toBe(3.5 * M);
    expect((result.slots.amenities ?? []).length).toBeGreaterThan(0);
    expect((result.slots.policies ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('chỉ coi là ngoài phạm vi khi không có dấu hiệu thuê phòng', () => {
    expect(isOffTopic(toWords('học phí IUH'))).toBe(true);
    expect(isOffTopic(toWords('phòng trọ gần IUH, học phí ở đó cao không'))).toBe(false);
  });
});

describe('Trợ lý: từ chối khéo, cảnh báo khoảng cách, trùng lịch, nhắc lịch, độ tin cậy', () => {
  let llm: { extract: any; insight: any; advise: any };
  let prisma: any;
  let tracking: { recordSearch: any };
  let orchestrator: CopilotOrchestrator;

  beforeEach(() => {
    const data = {
      getSnapshot: vi.fn().mockResolvedValue({
        candidates: [room('a', { rentalPrice: 2.8 * M }), room('b', { rentalPrice: 3.2 * M })],
        gazetteer,
        loadedAt: 0,
      }),
    };
    llm = {
      extract: vi.fn().mockResolvedValue(null),
      insight: vi.fn().mockResolvedValue(null),
      advise: vi.fn().mockResolvedValue('Học phí IUH năm nay là 25 triệu.'),
    };
    prisma = {
      viewingAppointment: {
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
      },
      lead: { findUnique: vi.fn().mockResolvedValue(null) },
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: 'owner-1', fullName: 'Chủ trọ A', avatarUrl: null, phoneNumber: { number: '0912345678' } }),
      },
    };
    tracking = { recordSearch: vi.fn().mockResolvedValue({ recorded: true }) };
    orchestrator = new CopilotOrchestrator(data as any, llm as any, new ConversationStore(), prisma, tracking as any);
  });

  it('"Học phí IUH" không bịa số liệu, không gợi ý phòng, điều hướng về tìm phòng quanh IUH', async () => {
    const res = await orchestrator.chat({ message: 'Học phí trường Đại học Công nghiệp TP.HCM (IUH) năm nay bao nhiêu?' });
    expect(res.suggestedListings).toEqual([]);
    expect(res.message).toContain('không có thông tin chính xác');
    expect(res.message).not.toMatch(/\d+\s*triệu/);
    expect(res.quickReplies?.[0]).toContain('Tìm phòng gần IUH');
    expect(llm.extract).not.toHaveBeenCalled();
    expect(llm.advise).not.toHaveBeenCalled();
    expect(tracking.recordSearch).not.toHaveBeenCalled();
    expect(res.confidence?.label).toBe('Cao');
  });

  it('câu ngoài phạm vi không có địa danh nhận câu từ chối chung', async () => {
    const res = await orchestrator.chat({ message: 'giá vàng hôm nay bao nhiêu' });
    expect(res.suggestedListings).toEqual([]);
    expect(res.message).toContain('ngoài phạm vi');
    expect(llm.advise).not.toHaveBeenCalled();
  });

  it(`gắn cảnh báo dưới phòng cách vị trí hiện tại hơn ${FAR_FROM_USER_KM} km`, async () => {
    // Người dùng đang ở Thủ Đức, phòng ở Gò Vấp (~9-10 km)
    const far = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu', latitude: 10.85, longitude: 106.77 });
    expect(far.suggestedListings?.[0].distanceFromUserKm).toBeGreaterThan(FAR_FROM_USER_KM);
    expect(far.suggestedListings?.[0].warnings?.[0]).toContain('cách khá xa vị trí hiện tại');

    const near = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu', latitude: 10.83, longitude: 106.68 });
    expect(near.suggestedListings?.[0].warnings).toBeUndefined();
  });

  it('đang ở TP.HCM hỏi phòng ở khu vực khác: vẫn gợi ý nhưng nhắc rõ khoảng cách ở đầu câu trả lời', async () => {
    // Vị trí người dùng: Quận 1 TP.HCM, cách các phòng (đặt ở Hà Nội cho ca này) hơn 1.000 km
    const res = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu', latitude: 21.0285, longitude: 105.8542 });
    expect(res.suggestedListings?.length).toBeGreaterThan(0);
    expect(res.message.startsWith('📍 **Lưu ý:**')).toBe(true);
    expect(res.message).toContain('Gò Vấp');
    expect(res.quickReplies?.[0]).toBe('Tìm phòng gần tôi');
  });

  it('có phòng ở gần thì không nhắc chung', async () => {
    const res = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu', latitude: 10.83, longitude: 106.68 });
    expect(res.message).not.toContain('📍');
  });

  it('cảnh báo khi lịch xem phòng mới trùng giờ với lịch khác của chính người dùng', async () => {
    const clashAt = new Date();
    prisma.viewingAppointment.findFirst.mockImplementation(async (args: any) =>
      args?.where?.lead?.userId
        ? { scheduledAt: clashAt, status: 'CONFIRMED', lead: { listing: { title: 'Phòng Quận 12 đã hẹn' } } }
        : null,
    );
    const caller = { userId: 'renter-1' };
    const first = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 4 triệu' }, caller);
    const res = await orchestrator.chat({ message: 'đặt lịch xem phòng 1 lúc 5 giờ chiều mai', sessionId: first.sessionId }, caller);
    expect(res.message).toContain('Trùng lịch');
    expect(res.message).toContain('Phòng Quận 12 đã hẹn');
    expect(res.actions?.[0].label).toMatch(/^Vẫn đặt lịch/);
  });

  it('nhắc lịch xem phòng sắp tới khi người dùng chào', async () => {
    prisma.viewingAppointment.findMany.mockResolvedValue([
      { id: 'ap1', status: 'CONFIRMED', scheduledAt: new Date(Date.now() + 3 * 3600 * 1000), lead: { listing: { id: 'x', title: 'Studio Quận 12' } } },
    ]);
    const res = await orchestrator.chat({ message: 'xin chào' }, { userId: 'renter-1' });
    expect(res.message.startsWith('📅 **Nhắc lịch:**')).toBe(true);
    expect(res.message).toContain('Studio Quận 12');
  });

  it('không nhắc lịch cho khách chưa đăng nhập', async () => {
    const res = await orchestrator.chat({ message: 'xin chào' });
    expect(res.message).not.toContain('Nhắc lịch');
    expect(prisma.viewingAppointment.findMany).not.toHaveBeenCalled();
  });

  it('mỗi câu trả lời có điểm tin cậy', async () => {
    const res = await orchestrator.chat({ message: 'phòng ở Gò Vấp dưới 3 triệu có máy lạnh' });
    expect(res.confidence?.score).toBeGreaterThan(0.8);
    expect(res.confidence?.label).toBe('Cao');
  });
});

describe('Công thức điểm tin cậy', () => {
  it('khớp đủ nhiều điều kiện: Cao', () => {
    expect(scoreConfidence({ intent: 'SEARCH', appliedCount: 3, matchLevel: 'EXACT' })).toMatchObject({ label: 'Cao' });
  });
  it('chỉ có phòng gần đúng: thấp hơn khớp đủ', () => {
    const exact = scoreConfidence({ intent: 'SEARCH', appliedCount: 2, matchLevel: 'EXACT' }).score;
    const partial = scoreConfidence({ intent: 'SEARCH', appliedCount: 2, matchLevel: 'PARTIAL' }).score;
    expect(partial).toBeLessThan(exact);
  });
  it('không nêu điều kiện và không có phòng: Thấp', () => {
    expect(scoreConfidence({ intent: 'SEARCH', appliedCount: 0, matchLevel: 'NONE' }).label).toBe('Thấp');
  });
  it('tư vấn chung do AI soạn: Thấp, cẩm nang kiểm duyệt: Cao', () => {
    expect(scoreConfidence({ intent: 'ADVICE' }).label).toBe('Thấp');
    expect(scoreConfidence({ intent: 'FAQ', fromKnowledgeBase: true }).label).toBe('Cao');
    expect(scoreConfidence({ intent: 'ADVICE', noAnswer: true }).label).toBe('Thấp');
  });
});
