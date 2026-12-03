import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConversationStore } from './conversation-store';
import { CopilotOrchestrator } from './copilot-orchestrator.service';
import { Gazetteer } from './gazetteer';
import { ADVICE_KNOWLEDGE, findAdvice, findKnowledge } from './knowledge-base';
import { ListingCandidate } from './listing-matcher';
import { understandByRules } from './understanding';

const M = 1_000_000;

const room = (id: string, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id,
  title: `Phòng ${id}`,
  description: '',
  rentalPrice: 2.5 * M,
  area: 25,
  maxOccupants: 2,
  roomType: 'HOUSE',
  rentalType: 'PRIVATE',
  amenityNames: ['Điều hòa / Máy lạnh', 'Camera an ninh 24/7'],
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

const gazetteer = new Gazetteer([{ province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', count: 3 }]);

describe('Cẩm nang tư vấn (trả lời câu xin lời khuyên khi không có AI)', () => {
  let llm: { extract: any; insight: any; advise: any };
  let orchestrator: CopilotOrchestrator;

  beforeEach(() => {
    const data = {
      getSnapshot: vi.fn().mockResolvedValue({
        candidates: [room('a'), room('b', { rentalPrice: 1.8 * M, rentalType: 'SHARED', maxOccupants: 4 }), room('c', { rentalPrice: 3.5 * M })],
        gazetteer,
        loadedAt: 0,
      }),
    };
    // AI ngừng hoạt động hoàn toàn: mọi lời gọi trả về null
    llm = {
      extract: vi.fn().mockResolvedValue(null),
      insight: vi.fn().mockResolvedValue(null),
      advise: vi.fn().mockResolvedValue(null),
    };
    const prisma = {
      wallet: { findUnique: vi.fn().mockResolvedValue({ balance: 0 }) },
      viewingAppointment: { count: vi.fn().mockResolvedValue(0), findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]) },
      lead: { findUnique: vi.fn().mockResolvedValue(null) },
      user: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    const tracking = { recordSearch: vi.fn().mockResolvedValue({ recorded: true }) };
    orchestrator = new CopilotOrchestrator(data as any, llm as any, new ConversationStore(), prisma as any, tracking as any);
  });

  // Câu diễn đạt lại, cố ý KHÔNG trùng câu trong bộ đánh giá vàng
  const paraphrases: Array<[string, string]> = [
    ['Mới lên thành phố học, nên ở KTX hay thuê trọ bên ngoài?', 'advice-dorm-or-rent'],
    ['Sinh viên mới nhập học có nên ở nội trú không?', 'advice-dorm-or-rent'],
    ['Lần đầu ở chung với người lạ thì nên lưu ý gì?', 'advice-roommate'],
    ['Mình nên lên ngân sách thuê trọ thế nào cho hợp lý?', 'advice-budget'],
    ['Con gái ở trọ một mình nên lưu ý gì cho an toàn?', 'advice-women-safety'],
    ['Đi làm thêm buổi tối thì nên chọn phòng gần trường hay gần nơi làm?', 'advice-school-or-work'],
    ['Làm sao biết phòng có bị ẩm mốc, thấm dột hay không?', 'advice-viewing-check'],
    ['Có nên trả giá khi thuê phòng không, mặc cả thế nào cho khéo?', 'advice-negotiate'],
  ];

  it.each(paraphrases)('trả lời "%s" bằng mục cẩm nang %s, không gọi AI và không từ chối', async (message, entryId) => {
    const res = await orchestrator.chat({ message });

    const entry = ADVICE_KNOWLEDGE.find((e) => e.id === entryId)!;
    expect(res.message).toBe(entry.content);
    expect(res.message).not.toContain('chưa có thông tin chính xác');
    expect(res.suggestedListings).toEqual([]);
    expect(res.quickReplies).toContain('Tìm phòng gần tôi');
    expect(res.confidence?.label).toBe('Cao');
    expect(llm.advise).not.toHaveBeenCalled();
  });

  it('mỗi mục tư vấn kết thúc bằng lời mời tìm phòng và có gợi ý tìm phòng', () => {
    expect(ADVICE_KNOWLEDGE.length).toBeGreaterThanOrEqual(6);
    for (const entry of ADVICE_KNOWLEDGE) {
      expect(entry.content).toMatch(/tìm/i);
      expect(entry.quickReplies).toEqual(expect.arrayContaining(['Tìm phòng gần tôi', 'Phòng dưới 3 triệu có máy lạnh']));
    }
  });

  it('cẩm nang tư vấn không tham gia phân loại ý định: kho hỏi đáp cũ không đổi', () => {
    expect(findKnowledge('ở ghép với người lạ cần lưu ý gì')).toBeUndefined();
    expect(findAdvice('nạp tiền vào ví thế nào')).toBeUndefined();
  });

  const searches = [
    'tìm phòng ở ghép Gò Vấp dưới 2 triệu',
    'phòng cho nữ ở Gò Vấp giá dưới 3 triệu',
    'phòng có camera an ninh ở Gò Vấp dưới 3 triệu',
  ];

  it.each(searches)('"%s" vẫn là lượt tìm phòng, không bị cẩm nang tư vấn chen vào', async (message) => {
    expect(understandByRules(message, { gazetteer, hasPreviousSearch: false }).intent).toBe('SEARCH');

    const res = await orchestrator.chat({ message });
    expect(res.message.startsWith('### ')).toBe(false);
    expect(ADVICE_KNOWLEDGE.some((entry) => entry.content === res.message)).toBe(false);
    expect(res.appliedFilters).toContain('ở Quận Gò Vấp');
  });
});
