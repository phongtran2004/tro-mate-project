import { Injectable, Logger } from '@nestjs/common';
import { InteractionType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SearchCriteriaDto } from '../dto/search.dto';
import { Actor, actorWhere, hasIdentity } from './actor';
import { SearchType } from './dto/tracking.dto';

const MINUTE = 60_000;

/**
 * Khoảng thời gian mà cùng một hành vi trên cùng một tin chỉ được ghi một lần.
 * Mục đích: một người tải lại trang 20 lần không biến thành 20 lượt quan tâm.
 */
export const INTERACTION_DEDUPE_WINDOW_MS: Record<InteractionType, number> = {
  VIEW: 30 * MINUTE,
  LONG_VIEW: 30 * MINUTE,
  MAP_VIEW: 30 * MINUTE,
  RECOMMENDATION_IMPRESSION: 30 * MINUTE,
  RECOMMENDATION_CLICK: MINUTE,
  CONTACT: MINUTE,
  SHARE: MINUTE,
  SAVE: MINUTE,
};

/** Hai lần tìm giống hệt nhau trong khoảng này được coi là một lần (đổi trang, tải lại). */
export const SEARCH_DEDUPE_WINDOW_MS = 10 * MINUTE;

const MAX_CLAIM_CACHE = 5_000;

export interface TrackedInteraction {
  type: InteractionType;
  listingId: string;
}

export interface TrackedSearch {
  rawQuery?: string;
  searchType: SearchType;
  criteria?: SearchCriteriaDto;
}

/** Chuẩn hóa tiêu chí về một chuỗi ổn định để so sánh hai lần tìm kiếm. */
export function searchSignature(search: TrackedSearch): string {
  const c = search.criteria ?? {};
  const round = (n?: number) =>
    n === undefined || n === null ? null : Math.round(Number(n) * 1000) / 1000;
  return JSON.stringify([
    (search.rawQuery ?? '').trim().toLowerCase(),
    round(c.minPrice),
    round(c.maxPrice),
    (c.location ?? '').trim().toLowerCase(),
    (c.province ?? '').trim().toLowerCase(),
    (c.district ?? '').trim().toLowerCase(),
    round(c.latitude),
    round(c.longitude),
    round(c.maxDistance),
    round(c.minArea),
    round(c.maxArea),
    c.occupants ?? null,
    c.roomType ?? null,
    c.preferredGender ?? null,
    [...(c.amenityIds ?? [])].sort(),
  ]);
}

export function isMeaningfulSearch(search: TrackedSearch): boolean {
  if ((search.rawQuery ?? '').trim().length >= 2) return true;
  const c = search.criteria;
  if (!c) return false;
  return Object.entries(c).some(([, value]) =>
    Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && value !== '',
  );
}

/**
 * Ghi lại hành vi của người dùng (xem tin, xem lâu, mở bản đồ, liên hệ, tìm kiếm) để hệ thống gợi ý
 * học sở thích một cách ngầm định. Người dùng không phải khai báo gì.
 *
 * Nguyên tắc: việc ghi hành vi không bao giờ được làm hỏng thao tác chính của người dùng, nên mọi lỗi
 * đều được nuốt và ghi log.
 */
@Injectable()
export class BehaviorTrackingService {
  private readonly logger = new Logger(BehaviorTrackingService.name);
  private readonly claimedPairs = new Set<string>();

  constructor(private readonly prisma: PrismaService) {}

  async recordInteractions(
    actor: Actor,
    events: TrackedInteraction[],
    now: Date = new Date(),
  ): Promise<{ recorded: number }> {
    if (!hasIdentity(actor) || events.length === 0) return { recorded: 0 };
    try {
      await this.claimVisitorHistory(actor);

      // Bỏ trùng ngay trong lô gửi lên.
      const unique = new Map<string, TrackedInteraction>();
      for (const event of events) unique.set(`${event.type}:${event.listingId}`, event);
      const candidates = [...unique.values()];

      const listingIds = [...new Set(candidates.map((e) => e.listingId))];
      const existingListings = await this.prisma.listing.findMany({
        where: { id: { in: listingIds } },
        select: { id: true, posterId: true },
      });
      const posterByListing = new Map(existingListings.map((l) => [l.id, l.posterId]));

      const longestWindow = Math.max(
        ...candidates.map((e) => INTERACTION_DEDUPE_WINDOW_MS[e.type]),
      );
      const recent = await this.prisma.listingInteraction.findMany({
        where: {
          ...actorWhere(actor),
          listingId: { in: listingIds },
          createdAt: { gte: new Date(now.getTime() - longestWindow) },
        },
        select: { type: true, listingId: true, createdAt: true },
      });
      const lastSeen = new Map<string, number>();
      for (const row of recent) {
        const key = `${row.type}:${row.listingId}`;
        lastSeen.set(key, Math.max(lastSeen.get(key) ?? 0, row.createdAt.getTime()));
      }

      const rows: Prisma.ListingInteractionCreateManyInput[] = [];
      for (const event of candidates) {
        const posterId = posterByListing.get(event.listingId);
        if (posterId === undefined) continue; // tin không tồn tại
        if (actor.userId && posterId === actor.userId) continue; // chủ tin tự xem tin của mình
        const last = lastSeen.get(`${event.type}:${event.listingId}`);
        if (last !== undefined && now.getTime() - last < INTERACTION_DEDUPE_WINDOW_MS[event.type]) {
          continue;
        }
        rows.push({
          type: event.type,
          listingId: event.listingId,
          userId: actor.userId ?? null,
          visitorId: actor.visitorId ?? null,
          createdAt: now,
        });
      }
      if (rows.length === 0) return { recorded: 0 };
      const result = await this.prisma.listingInteraction.createMany({ data: rows });
      return { recorded: result.count };
    } catch (error) {
      this.logger.warn(`Không ghi được hành vi: ${(error as Error).message}`);
      return { recorded: 0 };
    }
  }

  async recordSearch(
    actor: Actor,
    search: TrackedSearch,
    now: Date = new Date(),
  ): Promise<{ recorded: boolean }> {
    if (!hasIdentity(actor) || !isMeaningfulSearch(search)) return { recorded: false };
    try {
      await this.claimVisitorHistory(actor);

      // Lọc tiện ích không tồn tại trước khi so sánh, để chữ ký khớp với đúng những gì được lưu.
      const { amenityIds, ...criteria } = search.criteria ?? {};
      const validAmenityIds = amenityIds?.length
        ? (
            await this.prisma.amenity.findMany({
              where: { id: { in: amenityIds } },
              select: { id: true },
            })
          ).map((a) => a.id)
        : [];
      const signature = searchSignature({
        ...search,
        criteria: search.criteria ? { ...criteria, amenityIds: validAmenityIds } : undefined,
      });
      const recent = await this.prisma.searchQuery.findMany({
        where: {
          ...actorWhere(actor),
          createdAt: { gte: new Date(now.getTime() - SEARCH_DEDUPE_WINDOW_MS) },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { criteria: { include: { amenities: { select: { id: true } } } } },
      });
      const isDuplicate = recent.some((row) => {
        const c = row.criteria;
        return (
          searchSignature({
            rawQuery: row.rawQuery,
            searchType: row.searchType as SearchType,
            criteria: c
              ? {
                  minPrice: c.minPrice === null ? undefined : Number(c.minPrice),
                  maxPrice: c.maxPrice === null ? undefined : Number(c.maxPrice),
                  location: c.location ?? undefined,
                  province: c.province ?? undefined,
                  district: c.district ?? undefined,
                  latitude: c.latitude ?? undefined,
                  longitude: c.longitude ?? undefined,
                  maxDistance: c.maxDistance ?? undefined,
                  minArea: c.minArea ?? undefined,
                  maxArea: c.maxArea ?? undefined,
                  occupants: c.occupants ?? undefined,
                  roomType: c.roomType ?? undefined,
                  preferredGender: c.preferredGender ?? undefined,
                  amenityIds: c.amenities.map((a) => a.id),
                }
              : undefined,
          }) === signature
        );
      });
      if (isDuplicate) return { recorded: false };

      await this.prisma.searchQuery.create({
        data: {
          rawQuery: (search.rawQuery ?? '').trim(),
          searchType: search.searchType,
          userId: actor.userId ?? null,
          visitorId: actor.visitorId ?? null,
          createdAt: now,
          criteria: search.criteria
            ? {
                create: {
                  ...criteria,
                  amenities: validAmenityIds.length
                    ? { connect: validAmenityIds.map((id) => ({ id })) }
                    : undefined,
                },
              }
            : undefined,
        },
      });
      return { recorded: true };
    } catch (error) {
      this.logger.warn(`Không ghi được lượt tìm kiếm: ${(error as Error).message}`);
      return { recorded: false };
    }
  }

  /**
   * Gộp lịch sử ẩn danh của thiết bị vào tài khoản ngay khi người dùng đăng nhập trên thiết bị đó.
   * Thao tác lặp lại nhiều lần vẫn cho cùng kết quả; bộ nhớ đệm chỉ để khỏi chạy lại câu lệnh thừa.
   */
  async claimVisitorHistory(actor: Actor): Promise<void> {
    if (!actor.userId || !actor.visitorId) return;
    const key = `${actor.userId}:${actor.visitorId}`;
    if (this.claimedPairs.has(key)) return;

    const where = { visitorId: actor.visitorId, userId: null };
    const data = { userId: actor.userId };
    await this.prisma.$transaction([
      this.prisma.listingInteraction.updateMany({ where, data }),
      this.prisma.searchQuery.updateMany({ where, data }),
    ]);

    if (this.claimedPairs.size >= MAX_CLAIM_CACHE) this.claimedPairs.clear();
    this.claimedPairs.add(key);
  }
}
