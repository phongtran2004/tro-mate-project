import { ListingQuestionStatus, ViewingAppointmentStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activityRangeStart, startOfVietnamDay } from './activity-range';
import { InteractionsService } from './interactions.service';

// 03/12/2026 09:30 giờ Việt Nam = 02:30 UTC
const NOW = new Date('2026-12-03T02:30:00.000Z');

function listing(id: string, posterName = 'Chủ trọ A') {
  return {
    id,
    title: `Phòng ${id}`,
    rentalPrice: 3_000_000,
    status: 'PUBLISHED',
    poster: { fullName: posterName },
    room: { propertyId: `prop-${id}`, property: { district: 'Quận 1', province: 'TP. Hồ Chí Minh' } },
    images: [{ imageUrl: `https://img/${id}.jpg` }],
  };
}

describe('activityRangeStart (giờ Việt Nam, khớp frontend rangeStart)', () => {
  it('today = 0 giờ hôm nay giờ VN', () => {
    expect(activityRangeStart('today', NOW)?.toISOString()).toBe('2026-12-02T17:00:00.000Z');
  });

  it('today ngay sau nửa đêm VN đã sang ngày mới dù UTC vẫn là hôm trước', () => {
    const justAfterMidnight = new Date('2026-12-02T17:05:00.000Z');
    expect(activityRangeStart('today', justAfterMidnight)?.toISOString()).toBe('2026-12-02T17:00:00.000Z');
    expect(startOfVietnamDay(new Date('2026-12-02T16:59:00.000Z')).toISOString()).toBe('2026-12-01T17:00:00.000Z');
  });

  it('7d / 30d là cửa sổ trượt tính từ bây giờ', () => {
    expect(activityRangeStart('7d', NOW)?.toISOString()).toBe('2026-11-26T02:30:00.000Z');
    expect(activityRangeStart('30d', NOW)?.toISOString()).toBe('2026-11-03T02:30:00.000Z');
  });

  it('month = 0 giờ ngày 1 của tháng hiện tại giờ VN, kể cả lúc UTC còn ở tháng trước', () => {
    expect(activityRangeStart('month', NOW)?.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    // 01/12/2026 03:00 giờ VN = 30/11 20:00 UTC: vẫn là tháng 12 theo giờ VN
    expect(activityRangeStart('month', new Date('2026-11-30T20:00:00.000Z'))?.toISOString()).toBe(
      '2026-11-30T17:00:00.000Z',
    );
  });

  it('all = không giới hạn', () => {
    expect(activityRangeStart('all', NOW)).toBeNull();
  });
});

describe('InteractionsService - người thuê', () => {
  let service: InteractionsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      listingInteraction: { groupBy: vi.fn().mockResolvedValue([]) },
      listing: { findMany: vi.fn().mockResolvedValue([]) },
      listingQuestion: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
      viewingAppointment: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
      listingFaq: { findMany: vi.fn().mockResolvedValue([]) },
    };
    service = new InteractionsService(prisma);
  });

  describe('viewedListings', () => {
    it('lọc theo mốc của khoảng, sắp theo lần xem gần nhất và phân trang', async () => {
      prisma.listingInteraction.groupBy.mockResolvedValue([
        { listingId: 'a', _max: { createdAt: new Date('2026-12-01T00:00:00Z') }, _count: { _all: 2 } },
        { listingId: 'b', _max: { createdAt: new Date('2026-12-03T01:00:00Z') }, _count: { _all: 5 } },
        { listingId: 'c', _max: { createdAt: new Date('2026-12-02T00:00:00Z') }, _count: { _all: 1 } },
      ]);
      prisma.listing.findMany.mockImplementation(({ where }: any) =>
        Promise.resolve(where.id.in.map((id: string) => listing(id))),
      );

      const page1 = await service.viewedListings('u1', 'today', 1, 2, NOW);

      const where = prisma.listingInteraction.groupBy.mock.calls[0][0].where;
      expect(where.userId).toBe('u1');
      expect(where.createdAt).toEqual({ gte: new Date('2026-12-02T17:00:00.000Z') });
      expect(page1.items.map((item) => item.listingId)).toEqual(['b', 'c']);
      expect(page1.items[0]).toMatchObject({ viewCount: 5, area: 'Quận 1, TP. Hồ Chí Minh', imageUrl: 'https://img/b.jpg' });
      expect(page1).toMatchObject({ total: 3, page: 1, limit: 2, hasMore: true, range: 'today' });

      const page2 = await service.viewedListings('u1', 'today', 2, 2, NOW);
      expect(page2.items.map((item) => item.listingId)).toEqual(['a']);
      expect(page2.hasMore).toBe(false);
    });

    it('range=all không đặt điều kiện thời gian', async () => {
      await service.viewedListings('u1', 'all', 1, 20, NOW);
      expect(prisma.listingInteraction.groupBy.mock.calls[0][0].where.createdAt).toBeUndefined();
      expect(prisma.listing.findMany).not.toHaveBeenCalled();
    });
  });

  describe('replies', () => {
    it('gộp câu trả lời và lịch hẹn, sắp mới nhất trước, tổng = tổng hai nguồn', async () => {
      prisma.listingQuestion.count.mockResolvedValue(2);
      prisma.viewingAppointment.count.mockResolvedValue(1);
      prisma.listingQuestion.findMany.mockResolvedValue([
        { id: 'q1', topic: null, question: 'Có chỗ để xe không?', answer: 'Có, miễn phí', answeredAt: new Date('2026-12-03T02:00:00Z'), listing: listing('l1') },
        { id: 'q2', topic: 'PARKING', question: 'Giờ giấc?', answer: null, answeredAt: new Date('2026-12-01T02:00:00Z'), listing: listing('l2') },
      ]);
      prisma.viewingAppointment.findMany.mockResolvedValue([
        { id: 'a1', status: ViewingAppointmentStatus.REJECTED, scheduledAt: new Date('2026-12-05T03:00:00Z'), updatedAt: new Date('2026-12-02T05:00:00Z'), lead: { listing: listing('l3', 'Chủ trọ B') } },
      ]);
      prisma.listingFaq.findMany.mockResolvedValue([{ listingId: 'l2', propertyId: null, topic: 'PARKING', answer: 'Tự do' }]);

      const result = await service.replies('u1', '7d', 1, 20, NOW);

      expect(prisma.listingQuestion.count.mock.calls[0][0].where).toMatchObject({
        askerId: 'u1',
        status: ListingQuestionStatus.ANSWERED,
        answeredAt: { gte: new Date('2026-11-26T02:30:00.000Z') },
      });
      expect(prisma.viewingAppointment.count.mock.calls[0][0].where.updatedAt).toEqual({ gte: new Date('2026-11-26T02:30:00.000Z') });
      expect(result.items.map((item) => item.id)).toEqual(['q-q1', 'a-a1', 'q-q2']);
      expect(result.items[1]).toMatchObject({ kind: 'APPOINTMENT_REJECTED', responderName: 'Chủ trọ B' });
      expect(result.items[1].summary).toBe('Đã từ chối lịch xem phòng lúc 10:00 ngày 05/12');
      expect(result.items[2].summary).toContain('Tự do');
      expect(result).toMatchObject({ total: 3, hasMore: false });
    });

    it('trang 2 lấy đủ dòng của hai nguồn rồi cắt đúng đoạn', async () => {
      prisma.listingQuestion.count.mockResolvedValue(3);
      prisma.viewingAppointment.count.mockResolvedValue(0);
      prisma.listingQuestion.findMany.mockResolvedValue([
        { id: 'q1', topic: null, question: 'a', answer: 'x', answeredAt: new Date('2026-12-03T02:00:00Z'), listing: listing('l1') },
        { id: 'q2', topic: null, question: 'b', answer: 'y', answeredAt: new Date('2026-12-03T01:00:00Z'), listing: listing('l1') },
      ]);

      const result = await service.replies('u1', 'all', 2, 1, NOW);

      expect(prisma.listingQuestion.findMany.mock.calls[0][0].take).toBe(2);
      expect(prisma.listingQuestion.count.mock.calls[0][0].where.answeredAt).toEqual({ not: null });
      expect(prisma.viewingAppointment.count.mock.calls[0][0].where.updatedAt).toBeUndefined();
      expect(result.items.map((item) => item.id)).toEqual(['q-q2']);
      expect(result).toMatchObject({ total: 3, page: 2, hasMore: true });
      expect(prisma.listingFaq.findMany).not.toHaveBeenCalled();
    });
  });

  describe('renterOverview', () => {
    it('con số thẻ = tổng của danh sách cùng khoảng; xem trước tối đa 8 dòng', async () => {
      prisma.listingInteraction.groupBy.mockResolvedValue(
        Array.from({ length: 10 }, (_, idx) => ({
          listingId: `l${idx}`,
          _max: { createdAt: new Date(NOW.getTime() - idx * 60_000) },
          _count: { _all: 1 },
        })),
      );
      prisma.listing.findMany.mockImplementation(({ where }: any) =>
        Promise.resolve(where.id.in.map((id: string) => listing(id))),
      );
      prisma.listingQuestion.count.mockResolvedValue(4);
      prisma.viewingAppointment.count.mockImplementation(({ where }: any) =>
        Promise.resolve(where.scheduledAt ? 2 : 1),
      );

      const overview = await service.renterOverview('u1', '30d', NOW);
      const list = await service.viewedListings('u1', '30d', 1, 20, NOW);

      expect(overview.viewedCount).toBe(10);
      expect(overview.viewedCount).toBe(list.total);
      expect(overview.recentViews).toHaveLength(8);
      expect(overview.repliesCount).toBe(5);
      expect(overview.upcomingAppointments).toBe(2);
      expect(overview.range).toBe('30d');
      const upcomingWhere = prisma.viewingAppointment.count.mock.calls.find(([arg]: any) => arg.where.scheduledAt)[0].where;
      expect(upcomingWhere.scheduledAt).toEqual({ gte: NOW });
    });
  });
});
