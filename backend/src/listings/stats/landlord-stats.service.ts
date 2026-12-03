import { Injectable } from '@nestjs/common';
import { InteractionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { aggregateLandlordStats, LandlordStats, StatsRange, statsRangeStart } from './landlord-stats';

/**
 * Số liệu trang tổng quan của chủ trọ theo khoảng thời gian: lượt xem, khách mới, lịch hẹn và chuỗi theo ngày cho biểu đồ.
 * Chỉ tính trên tin do chính chủ trọ đăng.
 */
@Injectable()
export class LandlordStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(posterId: string, range: StatsRange = '7d', now: Date = new Date()): Promise<LandlordStats> {
    const start = statsRangeStart(range, now);
    const createdAt = start ? { gte: start, lte: now } : { lte: now };

    const [listings, viewEvents, leads, appointments] = await Promise.all([
      this.prisma.listing.findMany({
        where: { posterId },
        select: { id: true, viewCount: true, createdAt: true },
      }),
      this.prisma.listingInteraction.findMany({
        where: { type: InteractionType.VIEW, listing: { posterId }, createdAt },
        select: { createdAt: true, listingId: true },
      }),
      this.prisma.lead.findMany({
        where: { listing: { posterId }, createdAt },
        select: { createdAt: true },
      }),
      this.prisma.viewingAppointment.count({
        where: { lead: { listing: { posterId } }, createdAt },
      }),
    ]);

    return aggregateLandlordStats({
      range,
      now,
      listings,
      viewEvents,
      leadDates: leads.map((lead) => lead.createdAt),
      appointments,
    });
  }
}
