import { InteractionType } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aggregateLandlordStats,
  alignToBucket,
  bucketStarts,
  pickGranularity,
  statsRangeStart,
} from './landlord-stats';
import { LandlordStatsService } from './landlord-stats.service';
import { LandlordStatsQueryDto } from './landlord-stats.dto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

const DAY = 86400000;
// 03/12/2026 10:30 giờ Việt Nam = 03:30 UTC
const now = new Date('2026-12-03T03:30:00.000Z');

describe('statsRangeStart (giờ Việt Nam, giống frontend rangeStart)', () => {
  it('"Hôm nay" bắt đầu lúc 00:00 giờ Việt Nam', () => {
    expect(statsRangeStart('today', now)!.toISOString()).toBe('2026-12-02T17:00:00.000Z');
  });

  it('"Hôm nay" lúc 23:30 UTC (06:30 sáng hôm sau ở Việt Nam) đã sang ngày mới', () => {
    expect(statsRangeStart('today', new Date('2026-12-03T23:30:00.000Z'))!.toISOString()).toBe('2026-12-03T17:00:00.000Z');
  });

  it('7 ngày / 30 ngày lùi đúng số ngày tính từ bây giờ', () => {
    expect(statsRangeStart('7d', now)!.getTime()).toBe(now.getTime() - 7 * DAY);
    expect(statsRangeStart('30d', now)!.getTime()).toBe(now.getTime() - 30 * DAY);
  });

  it('"Tháng này" bắt đầu ngày 1 lúc 00:00 giờ Việt Nam, kể cả khi giờ UTC vẫn ở tháng trước', () => {
    expect(statsRangeStart('month', now)!.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    // 30/11 20:00 UTC = 01/12 03:00 giờ Việt Nam -> tháng 12
    expect(statsRangeStart('month', new Date('2026-11-30T20:00:00.000Z'))!.toISOString()).toBe('2026-11-30T17:00:00.000Z');
  });

  it('"Từ trước tới nay" không có mốc bắt đầu', () => {
    expect(statsRangeStart('all', now)).toBeNull();
  });
});

describe('chia cột biểu đồ', () => {
  it('chọn độ chia theo độ dài khoảng', () => {
    expect(pickGranularity('today', statsRangeStart('today', now)!, now)).toBe('hour');
    expect(pickGranularity('7d', statsRangeStart('7d', now)!, now)).toBe('day');
    expect(pickGranularity('30d', statsRangeStart('30d', now)!, now)).toBe('day');
    expect(pickGranularity('all', new Date(now.getTime() - 90 * DAY), now)).toBe('week');
    expect(pickGranularity('all', new Date(now.getTime() - 400 * DAY), now)).toBe('month');
  });

  it('căn đầu ngày, đầu tuần (thứ Hai) và đầu tháng theo giờ Việt Nam', () => {
    const t = new Date('2026-12-03T20:00:00.000Z').getTime(); // 04/12 03:00 VN, thứ Sáu
    expect(new Date(alignToBucket(t, 'day')).toISOString()).toBe('2026-12-03T17:00:00.000Z');
    expect(new Date(alignToBucket(t, 'week')).toISOString()).toBe('2026-11-29T17:00:00.000Z'); // thứ Hai 30/11
    expect(new Date(alignToBucket(t, 'month')).toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(new Date(alignToBucket(t, 'hour')).toISOString()).toBe('2026-12-03T20:00:00.000Z');
  });

  it('7 ngày qua gồm 8 cột ngày (ngày đầu bị cắt một phần và hôm nay)', () => {
    const starts = bucketStarts(statsRangeStart('7d', now)!, now, 'day');
    expect(starts).toHaveLength(8);
    expect(new Date(starts[7]).toISOString()).toBe('2026-12-02T17:00:00.000Z');
  });

  it('hôm nay chia theo giờ từ 0h tới giờ hiện tại', () => {
    expect(bucketStarts(statsRangeStart('today', now)!, now, 'hour')).toHaveLength(11);
  });
});

describe('aggregateLandlordStats', () => {
  const listings = [
    { id: 'a', viewCount: 50, createdAt: new Date('2026-11-01T00:00:00.000Z') },
    { id: 'b', viewCount: 7, createdAt: new Date('2026-11-20T00:00:00.000Z') },
  ];

  it('đếm lượt xem trong khoảng theo từng tin và cộng đúng bằng tổng', () => {
    const stats = aggregateLandlordStats({
      range: '7d',
      now,
      listings,
      viewEvents: [
        { listingId: 'a', createdAt: new Date('2026-12-03T01:00:00.000Z') },
        { listingId: 'a', createdAt: new Date('2026-12-01T01:00:00.000Z') },
        { listingId: 'b', createdAt: new Date('2026-12-01T02:00:00.000Z') },
      ],
      leadDates: [new Date('2026-12-02T05:00:00.000Z')],
      appointments: 2,
    });
    expect(stats.views).toBe(3);
    expect(stats.viewsBasis).toBe('interactions');
    expect(stats.perListingViews).toEqual({ a: 2, b: 1 });
    expect(stats.newLeads).toBe(1);
    expect(stats.appointments).toBe(2);
    expect(stats.series.granularity).toBe('day');
    expect(stats.series.totalViews).toBe(3);
    expect(stats.series.totalLeads).toBe(1);
    const dec1 = stats.series.points.find((p) => p.start === '2026-11-30T17:00:00.000Z')!;
    expect(dec1.views).toBe(2);
    expect(stats.start).toBe(new Date(now.getTime() - 7 * DAY).toISOString());
  });

  it('tin không có lượt xem trong khoảng vẫn có mặt với số 0', () => {
    const stats = aggregateLandlordStats({ range: 'today', now, listings, viewEvents: [], leadDates: [], appointments: 0 });
    expect(stats.perListingViews).toEqual({ a: 0, b: 0 });
    expect(stats.views).toBe(0);
    expect(stats.series.points.every((p) => p.views === 0 && p.leads === 0)).toBe(true);
  });

  it('"Từ trước tới nay" dùng tổng lượt xem cộng dồn và ghi rõ nguồn', () => {
    const stats = aggregateLandlordStats({
      range: 'all',
      now,
      listings,
      viewEvents: [{ listingId: 'a', createdAt: new Date('2026-11-25T00:00:00.000Z') }],
      leadDates: [],
      appointments: 0,
    });
    expect(stats.views).toBe(57);
    expect(stats.viewsBasis).toBe('viewCount');
    expect(stats.perListingViews).toEqual({ a: 50, b: 7 });
    expect(stats.start).toBeNull();
    // Biểu đồ bắt đầu từ tin đầu tiên (01/11) -> hơn 31 ngày nên chia theo tuần
    expect(stats.series.granularity).toBe('week');
    expect(stats.series.totalViews).toBe(1);
  });
});

describe('LandlordStatsService', () => {
  let prisma: any;
  let service: LandlordStatsService;

  beforeEach(() => {
    prisma = {
      listing: { findMany: vi.fn().mockResolvedValue([{ id: 'a', viewCount: 9, createdAt: new Date('2026-11-01T00:00:00.000Z') }]) },
      listingInteraction: {
        findMany: vi.fn().mockResolvedValue([{ listingId: 'a', createdAt: new Date('2026-12-03T02:00:00.000Z') }]),
      },
      lead: { findMany: vi.fn().mockResolvedValue([{ createdAt: new Date('2026-12-03T01:00:00.000Z') }]) },
      viewingAppointment: { count: vi.fn().mockResolvedValue(4) },
    };
    service = new LandlordStatsService(prisma);
  });

  it('chỉ truy vấn tin của chủ trọ và lọc đúng mốc thời gian', async () => {
    const stats = await service.getStats('owner', 'today', now);
    const start = new Date('2026-12-02T17:00:00.000Z');
    expect(prisma.listing.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { posterId: 'owner' } }));
    expect(prisma.listingInteraction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { type: InteractionType.VIEW, listing: { posterId: 'owner' }, createdAt: { gte: start, lte: now } },
      }),
    );
    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { listing: { posterId: 'owner' }, createdAt: { gte: start, lte: now } } }),
    );
    expect(prisma.viewingAppointment.count).toHaveBeenCalledWith({
      where: { lead: { listing: { posterId: 'owner' } }, createdAt: { gte: start, lte: now } },
    });
    expect(stats).toMatchObject({ views: 1, newLeads: 1, appointments: 4, viewsBasis: 'interactions' });
  });

  it('"Từ trước tới nay" không đặt mốc bắt đầu', async () => {
    const stats = await service.getStats('owner', 'all', now);
    expect(prisma.lead.findMany.mock.calls[0][0].where.createdAt).toEqual({ lte: now });
    expect(stats.views).toBe(9);
  });
});

describe('LandlordStatsQueryDto', () => {
  it('mặc định 7 ngày và từ chối giá trị lạ', () => {
    expect(plainToInstance(LandlordStatsQueryDto, {}).range).toBe('7d');
    expect(validateSync(plainToInstance(LandlordStatsQueryDto, { range: 'month' }))).toHaveLength(0);
    expect(validateSync(plainToInstance(LandlordStatsQueryDto, { range: '90d' }))).toHaveLength(1);
  });
});
