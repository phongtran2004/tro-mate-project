import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConversationStore } from '../conversation-store';
import { CopilotOrchestrator } from '../copilot-orchestrator.service';
import { Gazetteer } from '../gazetteer';
import { ListingCandidate } from '../listing-matcher';
import { planCompoundRequest } from './rule-planner';

const M = 1_000_000;
const gazetteer = new Gazetteer([{ province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', count: 4 }]);

const room = (id: string, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id,
  title: `Studio ${id}`,
  description: '',
  rentalPrice: 3.5 * M,
  area: 25,
  maxOccupants: 2,
  roomType: 'STUDIO',
  rentalType: 'PRIVATE',
  amenityNames: ['Điều hòa / Máy lạnh'],
  province: 'TP. Hồ Chí Minh',
  district: 'Quận Gò Vấp',
  address: 'Quận Gò Vấp, TP. Hồ Chí Minh',
  latitude: 10.8225,
  longitude: 106.687,
  vipTier: 'NORMAL',
  priorityLevel: 0,
  isVerified: false,
  aiTrustScore: 85,
  publishedAt: new Date('2026-11-01T00:00:00Z'),
  imageUrl: null,
  posterId: 'owner-1',
  ...data,
});

const COMPOUND = 'Tìm studio gần IUH dưới 4 triệu, so sánh 2 phòng rẻ nhất rồi đặt lịch xem phòng hời hơn lúc 5h chiều mai';

describe('Bộ lập kế hoạch nhiều bước', () => {
  it('câu nhiều bước được tách thành chuỗi công cụ theo đúng thứ tự', () => {
    const plan = planCompoundRequest(COMPOUND, { gazetteer, hasPreviousSearch: false });
    expect(plan?.steps.map((step) => step.tool)).toEqual(['search_rooms', 'compare_rooms', 'check_schedule_conflict', 'draft_viewing_appointment']);
  });

  it.each(['phòng ở Gò Vấp dưới 3 triệu', 'so sánh phòng 1 và 2', 'Học phí IUH năm nay bao nhiêu?', 'xin chào'])(
    'câu một việc "%s" không lập kế hoạch nhiều bước',
    (message) => {
      const plan = planCompoundRequest(message, { gazetteer, hasPreviousSearch: true });
      expect(!plan || plan.steps.length < 2).toBe(true);
    },
  );
});

describe('Trợ lý tự gọi công cụ (qua CopilotOrchestrator)', () => {
  let prisma: any;
  let orchestrator: CopilotOrchestrator;

  beforeEach(() => {
    const candidates = [
      room('a', { rentalPrice: 3.6 * M, area: 20 }),
      room('b', { rentalPrice: 3.2 * M, area: 30 }),
      room('c', { rentalPrice: 3.4 * M, area: 22 }),
    ];
    const data = { getSnapshot: vi.fn().mockResolvedValue({ candidates, gazetteer, loadedAt: 0 }) };
    const llm = { extract: vi.fn().mockResolvedValue(null), insight: vi.fn().mockResolvedValue(null), advise: vi.fn().mockResolvedValue(null) };
    const writes = { create: vi.fn(), update: vi.fn(), upsert: vi.fn(), delete: vi.fn(), createMany: vi.fn(), updateMany: vi.fn() };
    prisma = {
      viewingAppointment: { findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0), ...writes },
      lead: { findUnique: vi.fn().mockResolvedValue(null), ...writes },
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'owner-1', fullName: 'Chủ trọ A', avatarUrl: null, phoneNumber: { number: '0912345678' } }) },
      writes,
    };
    const tracking = { recordSearch: vi.fn().mockResolvedValue({ recorded: true }) };
    orchestrator = new CopilotOrchestrator(data as any, llm as any, new ConversationStore(), prisma, tracking as any);
  });

  it('đã đăng nhập: tìm → so sánh 2 phòng rẻ nhất → kiểm tra lịch → soạn lịch phòng hời hơn, không ghi dữ liệu', async () => {
    const res = await orchestrator.chat({ message: COMPOUND }, { userId: 'renter-1' });
    expect(res.agentTrace?.map((step) => step.tool)).toEqual(['search_rooms', 'compare_rooms', 'check_schedule_conflict', 'draft_viewing_appointment']);
    expect(res.agentTrace?.every((step) => step.status === 'ok' || step.status === 'warning')).toBe(true);
    // Hai phòng rẻ nhất là b (3,2tr) và c (3,4tr)
    expect(res.suggestedListings?.map((card) => card.id).sort()).toEqual(['b', 'c']);
    const confirm = res.actions?.find((action) => action.actionType === 'CONFIRM_APPOINTMENT');
    expect(confirm?.metadata?.listingId).toBeDefined();
    expect(['b', 'c']).toContain(confirm?.metadata?.listingId);
    expect(res.confidence?.label).toBe('Cao');
    for (const fn of Object.values(prisma.writes)) expect(fn).not.toHaveBeenCalled();
  });

  it('chưa đăng nhập: vẫn tìm và so sánh, bước soạn lịch chuyển sang mời đăng nhập', async () => {
    const res = await orchestrator.chat({ message: COMPOUND });
    const draft = res.agentTrace?.find((step) => step.tool === 'draft_viewing_appointment');
    expect(draft?.status).toBe('skipped');
    expect(res.actions?.some((action) => action.actionType === 'LOGIN')).toBe(true);
    expect(res.actions?.some((action) => action.actionType === 'CONFIRM_APPOINTMENT')).toBe(false);
  });

  it('không có phòng phù hợp thì dừng ở bước tìm, không so sánh hay đặt lịch trên dữ liệu không có', async () => {
    const res = await orchestrator.chat({ message: 'Tìm studio ở Gò Vấp dưới 1 triệu rồi so sánh 2 phòng rẻ nhất và đặt lịch phòng rẻ nhất lúc 5h chiều mai' }, { userId: 'renter-1' });
    expect(res.agentTrace?.[0].status).toBe('error');
    expect(res.agentTrace?.slice(1).every((step) => step.status === 'skipped')).toBe(true);
    expect(res.actions?.some((action) => action.actionType === 'CONFIRM_APPOINTMENT')).toBe(false);
  });
});
