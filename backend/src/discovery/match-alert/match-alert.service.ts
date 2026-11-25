import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ListingStatus, NotificationChannel, NotificationType } from '@prisma/client';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { PrismaService } from '../../prisma/prisma.service';
import { RecommendationService } from '../recommendation/recommendation.service';
import { ListingSnapshotService } from '../snapshot/listing-snapshot.service';
import {
  AUDIENCE_WINDOW_DAYS,
  AudienceMember,
  DAILY_ALERT_CAP,
  FRESH_LISTING_HOURS,
  LISTING_BATCH,
  LISTING_MATCH,
  MAX_AUDIENCE,
  pickAlerts,
} from './match-alert';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PROFILE_CONCURRENCY = 8;

/**
 * Định kỳ xét các tin vừa xuất bản và báo cho những người đang tìm phòng có hồ sơ sở thích khớp.
 * Mỗi tin chỉ được xét một lần (đánh dấu matchAlertSentAt trước khi gửi), kể cả khi không ai khớp.
 */
@Injectable()
export class MatchAlertService {
  private readonly logger = new Logger(MatchAlertService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots: ListingSnapshotService,
    private readonly recommendations: RecommendationService,
  ) {}

  @Cron(CronExpression.EVERY_10_MINUTES)
  async handleCron() {
    try {
      const result = await this.run();
      if (result.listings > 0) {
        this.logger.log(`Match alerts: listings=${result.listings} audience=${result.audience} sent=${result.sent}`);
      }
    } catch (err: any) {
      this.logger.error(`Match alerts failed: ${err.message}`, err.stack);
    }
  }

  async run(now: Date = new Date()): Promise<{ listings: number; audience: number; sent: number }> {
    const fresh = await this.claimFreshListings(now);
    if (fresh.length === 0) return { listings: 0, audience: 0, sent: 0 };

    // Ảnh chụp tin đang hiển thị có thể chưa chứa tin vừa xuất bản
    this.snapshots.invalidate();
    const snapshot = await this.snapshots.getSnapshot(now.getTime());
    const byId = new Map(snapshot.candidates.map((candidate) => [candidate.id, candidate]));
    const listings = fresh.map((id) => byId.get(id)).filter((item): item is ListingCandidate => Boolean(item));
    if (listings.length === 0) return { listings: 0, audience: 0, sent: 0 };

    const audience = await this.loadAudience(now);
    const notices = pickAlerts(listings, audience);
    if (notices.length > 0) {
      await this.prisma.notification.createMany({
        data: notices.map((notice) => ({ ...notice, type: NotificationType.LISTING, channel: NotificationChannel.IN_APP })),
      });
    }
    return { listings: listings.length, audience: audience.length, sent: notices.length };
  }

  private async claimFreshListings(now: Date): Promise<string[]> {
    const rows = await this.prisma.listing.findMany({
      where: {
        status: ListingStatus.PUBLISHED,
        matchAlertSentAt: null,
        publishedAt: { gte: new Date(now.getTime() - FRESH_LISTING_HOURS * HOUR_MS) },
      },
      orderBy: { publishedAt: 'asc' },
      take: LISTING_BATCH,
      select: { id: true },
    });
    const claimed: string[] = [];
    for (const row of rows) {
      const result = await this.prisma.listing.updateMany({
        where: { id: row.id, matchAlertSentAt: null },
        data: { matchAlertSentAt: now },
      });
      if (result.count === 1) claimed.push(row.id);
    }
    return claimed;
  }

  /** Người đã đăng nhập, có xem tin hoặc tìm kiếm gần đây và chưa nhận đủ thông báo trong ngày. */
  private async loadAudience(now: Date): Promise<AudienceMember[]> {
    const since = new Date(now.getTime() - AUDIENCE_WINDOW_DAYS * DAY_MS);
    const [viewers, searchers] = await Promise.all([
      this.prisma.listingInteraction.findMany({
        where: { userId: { not: null }, createdAt: { gte: since } },
        distinct: ['userId'],
        orderBy: { createdAt: 'desc' },
        take: MAX_AUDIENCE,
        select: { userId: true },
      }),
      this.prisma.searchQuery.findMany({
        where: { userId: { not: null }, createdAt: { gte: since } },
        distinct: ['userId'],
        orderBy: { createdAt: 'desc' },
        take: MAX_AUDIENCE,
        select: { userId: true },
      }),
    ]);
    const userIds = [...new Set([...viewers, ...searchers].map((row) => row.userId).filter((id): id is string => Boolean(id)))].slice(
      0,
      MAX_AUDIENCE,
    );
    if (userIds.length === 0) return [];

    const recent = await this.prisma.notification.groupBy({
      by: ['userId'],
      where: { userId: { in: userIds }, category: LISTING_MATCH, createdAt: { gte: new Date(now.getTime() - DAY_MS) } },
      _count: { _all: true },
    });
    const sentRecently = new Map(recent.map((row) => [row.userId, row._count._all]));
    const eligible = userIds.filter((userId) => (sentRecently.get(userId) ?? 0) < DAILY_ALERT_CAP);

    const audience: AudienceMember[] = [];
    for (let index = 0; index < eligible.length; index += PROFILE_CONCURRENCY) {
      const chunk = eligible.slice(index, index + PROFILE_CONCURRENCY);
      const profiles = await Promise.all(chunk.map((userId) => this.recommendations.profileOf({ userId }, now)));
      chunk.forEach((userId, position) =>
        audience.push({ userId, profile: profiles[position], sentRecently: sentRecently.get(userId) ?? 0 }),
      );
    }
    return audience;
  }
}
