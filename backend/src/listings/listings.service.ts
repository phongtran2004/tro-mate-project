import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ListingPackageTier,
  ListingStatus,
  NotificationChannel,
  NotificationType,
  PaymentMethod,
  Prisma,
  RoomStatus,
  TransactionStatus,
  TransactionType,
  UserRole,
  VerificationStatus,
  VoucherStatus,
  WalletStatus,
} from '@prisma/client';
import { UpgradeListingDto } from './dto/upgrade-listing.dto';
import { paginate } from '../common/interfaces/paginated-result.interface';
import { randomUUID } from 'node:crypto';
import { rethrowPrismaError } from '../common/prisma-error.util';
import { describeSearch } from './search/search-interpretation';
import { applyDuplicateFinding, DuplicateDetectionService } from './duplicate/duplicate-detection.service';
import {
  assertOwnerStatusChange,
  decideModerationOutcome,
  hasModeratedContentChange,
  ModerationOutcome,
  UNAVAILABLE_MODERATION_RESULT,
} from './listing-moderation.policy';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateListingDto,
  ListingQueryDto,
  RequestVerificationDto,
  UpdateListingDto,
  MAX_LISTING_DURATION_DAYS,
} from './dto/listing.dto';
import { QueryParserService } from './search/query-parser.service';
import { ParsedSearchQuery } from './search/search.types';
import {
  PRICE_TARGET_TOLERANCE,
  RELEVANCE_THRESHOLD,
  RELEVANCE_WEIGHTS,
} from './search/search-constants';
import { EntitlementService } from '../accounts/billing/entitlement.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { AiModerationService, ModerationResult } from '../ai/services/ai-moderation.service';
import * as jwt from 'jsonwebtoken';

const OCCUPIED_ROOM_MESSAGE =
  'Phòng này đang có người thuê. Hãy ghi nhận khách trả phòng ở mục Dãy trọ trước khi đăng tin cho phòng.';

const listingInclude = {
  images: { orderBy: { sortOrder: 'asc' as const } },
  room: { include: { amenities: true, property: true } },
  packagePurchases: {
    // Gói hết hạn được chuyển sang EXPIRED bởi runListingLifecycle, nên chỉ cần lọc theo trạng thái.
    // (Không so sánh với new Date() ở đây: hằng này chỉ được tính một lần khi nạp module.)
    where: { status: 'ACTIVE' as const },
    include: { listingPackage: true },
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
  poster: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      phoneNumber: { select: { number: true } },
    },
  },
  _count: { select: { favorites: true, leads: true } },
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LISTING_DURATION_DAYS = 30;
/** Khoảng cách tối thiểu giữa hai lần chạy vòng đời do lượt tìm kiếm kích hoạt. */
const LIFECYCLE_MIN_INTERVAL_MS = 60_000;
/** Đơn giá một lượt đẩy tin Spotlight 60 phút khi hết lượt miễn phí. */
const BOOST_STANDARD_PRICE = 100000;
const BOOST_DURATION_MINUTES = 60;

/**
 * Thời hạn dùng khi tự động đăng lại: bằng thời hạn gốc của tin (expiredAt - publishedAt),
 * giới hạn trong [1, MAX_LISTING_DURATION_DAYS]; thiếu dữ liệu thì dùng mặc định 30 ngày.
 */
export function resolveRepostDurationDays(
  publishedAt: Date | null,
  expiredAt: Date | null,
): number {
  if (!publishedAt || !expiredAt) return DEFAULT_LISTING_DURATION_DAYS;
  const days = Math.round((expiredAt.getTime() - publishedAt.getTime()) / DAY_MS);
  if (!Number.isFinite(days) || days < 1) return DEFAULT_LISTING_DURATION_DAYS;
  return Math.min(days, MAX_LISTING_DURATION_DAYS);
}

/** Hành động ghi vào nhật ký kiểm duyệt cho từng kết cục của lần kiểm duyệt tự động. */
const MODERATION_AUDIT_ACTION: Record<ModerationOutcome, string> = {
  REJECTED: 'AUTO_REJECT_AI',
  PENDING: 'AUTO_PENDING_REVIEW',
  PUBLISHED: 'AUTO_PUBLISH_AI',
};

/** Thông tin phụ thu được trong lúc tìm kiếm, dùng để diễn giải lại cho người dùng. */
interface SearchTrace {
  parsed?: ParsedSearchQuery;
  matchedByTitle?: boolean;
}

@Injectable()
export class ListingsService {
  private readonly logger = new Logger(ListingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queryParser: QueryParserService,
    private readonly entitlementService: EntitlementService,
    private readonly realtimeGateway?: RealtimeGateway,
    private readonly aiModerationService?: AiModerationService,
    private readonly duplicateDetection?: DuplicateDetectionService,
  ) { }

  /**
   * Tìm kiếm tin công khai. Khi người dùng gõ câu tự do, kết quả kèm `interpretation`: các điều kiện hệ
   * thống đã tách từ câu đó và thực sự áp dụng, để giao diện hiển thị lại cho người dùng.
   */
  async findAll(query: ListingQueryDto) {
    const trace: SearchTrace = {};
    const result = await this.runSearch(query, trace);
    const interpretation = describeSearch(trace.parsed, query, trace.matchedByTitle);
    return interpretation ? { ...result, interpretation } : result;
  }

  private async runSearch(query: ListingQueryDto, trace: SearchTrace) {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    )
      throw new BadRequestException('Khoảng giá không hợp lệ: Giá tối thiểu không được lớn hơn giá tối đa');

    // Sweep expired listings to ensure only active, paid listings appear on public search
    await this.syncExpiredListings();

    // ══════════════════════════════════════════════
    //  STEP 1: Parse keyword → structured query
    // ══════════════════════════════════════════════
    let parsed: ParsedSearchQuery | undefined;

    if (query.search?.trim()) {
      parsed = this.queryParser.parse(query.search);
      trace.parsed = parsed;
      this.logger.debug(`Search parsed: ${JSON.stringify(parsed)}`);
    }

    // Ưu tiên tiêu đề khớp nguyên cụm từ. Tin đăng thực tế đôi khi ghi khu vực/
    // giá trong tiêu đề nhưng metadata (Property/Room) chưa đồng bộ; nếu vẫn áp
    // hard-filter các trường đã parse thì tin đúng tiêu đề bị loại oan.
    let exactTitleListingIds: string[] | undefined;
    if (parsed?.normalizedQuery && parsed.normalizedQuery.length >= 8) {
      exactTitleListingIds = await this.searchExactTitles(parsed.normalizedQuery);
      if (exactTitleListingIds.length === 0) exactTitleListingIds = undefined;
    }
    const canUseExactTitleFallback = !!exactTitleListingIds &&
      !query.province && !query.district && !query.roomType && !query.rentalType &&
      query.minPrice === undefined && query.maxPrice === undefined &&
      query.minArea === undefined && !query.amenityIds?.length &&
      query.isVerified === undefined && !query.vipTier;

    // ══════════════════════════════════════════════
    //  STEP 2: Merge parsed fields with UI filters
    //  Rule: Explicit UI filter takes priority
    // ══════════════════════════════════════════════
    const effectiveProvince = query.province || parsed?.province;
    const effectiveDistrict = query.district || parsed?.district;
    const effectiveRoomType = query.roomType || parsed?.roomType;
    const effectiveRentalType = query.rentalType || parsed?.rentalType;

    // Price: UI filters take priority, then parsed price
    let effectiveMinPrice = query.minPrice;
    let effectiveMaxPrice = query.maxPrice;

    if (parsed) {
      if (parsed.minPrice !== undefined && effectiveMinPrice === undefined) {
        effectiveMinPrice = parsed.minPrice;
      }
      if (parsed.maxPrice !== undefined && effectiveMaxPrice === undefined) {
        effectiveMaxPrice = parsed.maxPrice;
      }
      // Target price → range with tolerance (only if no explicit min/max from UI or parser)
      if (
        parsed.targetPrice !== undefined &&
        effectiveMinPrice === undefined &&
        effectiveMaxPrice === undefined
      ) {
        effectiveMinPrice = Math.round(parsed.targetPrice * (1 - PRICE_TARGET_TOLERANCE));
        effectiveMaxPrice = Math.round(parsed.targetPrice * (1 + PRICE_TARGET_TOLERANCE));
      }
    }

    // Area: UI minArea takes priority, then parsed area
    let effectiveMinArea = query.minArea;
    let effectiveMaxArea: number | undefined;

    if (parsed) {
      if (parsed.minArea !== undefined && effectiveMinArea === undefined) {
        effectiveMinArea = parsed.minArea;
      }
      if (parsed.maxArea !== undefined) {
        effectiveMaxArea = parsed.maxArea;
      }
    }

    // ══════════════════════════════════════════════
    //  STEP 3: Text search + Relevance ranking
    //  - If remainingText exists → text search as filter + rank
    //  - If no remainingText but structured filters exist →
    //    still rank by original query for title/description boost
    // ══════════════════════════════════════════════
    let searchListingIds: string[] | undefined;
    let relevanceRankingIds: string[] | undefined;
    const hasStructuredFilters = parsed && (
      parsed.roomType || parsed.district || parsed.province ||
      parsed.minPrice !== undefined || parsed.maxPrice !== undefined ||
      parsed.targetPrice !== undefined ||
      parsed.minArea !== undefined || parsed.maxArea !== undefined ||
      (parsed.amenities && parsed.amenities.length > 0)
    );

    if (parsed?.remainingText) {
      // Text search on remaining terms → filter + rank
      searchListingIds = await this.textSearch(parsed.remainingText);

      // No text match + no structured filters = no results
      if (searchListingIds.length === 0 && !hasStructuredFilters) {
        return paginate([], 0, query.page, query.limit);
      }

      // Text search returned nothing but we have structured filters →
      // clear the IDs so structured filters can work independently
      if (searchListingIds.length === 0 && hasStructuredFilters) {
        searchListingIds = undefined;
      }
    } else if (query.search?.trim() && !hasStructuredFilters) {
      // Parser stripped everything (short keywords, stop words only, etc.)
      // Fallback: use normalizedQuery for text search so partial keywords still work
      // e.g., "x" → search LIKE '%x%' across title/description/address
      const fallbackText = parsed?.normalizedQuery || query.search.trim();
      searchListingIds = await this.textSearch(fallbackText);
      if (searchListingIds.length === 0) {
        return paginate([], 0, query.page, query.limit);
      }
    }

    // Run relevance ranking on normalizedQuery for result ordering
    // (even when structured filters consumed everything, rank by title/desc match)
    // Uses normalizedQuery because it includes spell corrections (e.g. "khep kinh" → "khep kin")
    // and DB uses immutable_unaccent for comparison
    if (parsed && hasStructuredFilters && !searchListingIds && parsed.normalizedQuery) {
      relevanceRankingIds = await this.textSearch(parsed.normalizedQuery);
      if (relevanceRankingIds.length === 0) relevanceRankingIds = undefined;
    }

    // ══════════════════════════════════════════════
    //  STEP 4: Build Prisma WHERE — Hard Filters
    // ══════════════════════════════════════════════

    // Amenity hard filter: merge parsed amenities (by name) with UI amenityIds (by UUID)
    const amenityConditions: Prisma.ListingWhereInput[] = [];

    // UI amenity IDs (already UUID)
    if (query.amenityIds?.length) {
      for (const id of query.amenityIds) {
        amenityConditions.push({ room: { amenities: { some: { id } } } });
      }
    }

    // Parsed amenity names → AND condition (each amenity must exist)
    if (parsed?.amenities?.length) {
      for (const amenityName of parsed.amenities) {
        amenityConditions.push({
          room: {
            amenities: {
              some: {
                name: { equals: amenityName, mode: 'insensitive' },
              },
            },
          },
        });
      }
    }

    const where: Prisma.ListingWhereInput = {
      status: ListingStatus.PUBLISHED,
      ...(query.isVerified !== undefined && { isVerified: query.isVerified }),
      ...(query.vipTier && { vipTier: query.vipTier }),
      // Text search IDs filter (if text search was performed)
      ...(searchListingIds && { id: { in: searchListingIds } }),
      // Price hard filter
      rentalPrice: {
        ...(effectiveMinPrice !== undefined && { gte: effectiveMinPrice }),
        ...(effectiveMaxPrice !== undefined && { lte: effectiveMaxPrice }),
      },
      room: {
        // Area hard filter
        area: {
          ...(effectiveMinArea !== undefined && { gte: effectiveMinArea }),
          ...(effectiveMaxArea !== undefined && { lte: effectiveMaxArea }),
        },
        // Room type hard filter — SLEEPBOX group includes DORMITORY
        ...(effectiveRoomType === 'SLEEPBOX'
          ? { roomType: { in: ['SLEEPBOX', 'DORMITORY'] as any } }
          : effectiveRoomType
            ? { roomType: effectiveRoomType }
            : {}),
        // Rental type hard filter
        rentalType: effectiveRentalType,
        property: {
          // Province hard filter
          province: effectiveProvince
            ? { contains: effectiveProvince, mode: 'insensitive' }
            : undefined,
          // District hard filter
          district: effectiveDistrict
            ? { contains: effectiveDistrict, mode: 'insensitive' }
            : undefined,
        },
      },
      // Amenity AND conditions
      ...(amenityConditions.length > 0 && { AND: amenityConditions }),
    };

    // ══════════════════════════════════════════════
    //  STEP 5: Sort + Paginate
    // ══════════════════════════════════════════════

    // Use relevance order when text-searching without explicit sort
    const useRelevanceSort = (searchListingIds || relevanceRankingIds) && !query.sortBy;

    // When relevance sorting is active, we need to fetch all matching IDs first,
    // sort them by relevance, then paginate — to ensure title matches rank at top
    if (useRelevanceSort && (searchListingIds || relevanceRankingIds)) {
      const rankingIds = searchListingIds || relevanceRankingIds!;

      // Get all IDs matching the WHERE filter
      const allMatchingIds = await this.prisma.listing.findMany({
        where,
        select: { id: true },
      });
      // Nếu metadata parse không đồng bộ với nội dung tiêu đề, vẫn trả về tin
      // khớp nguyên tiêu đề thay vì hiển thị trạng thái "không tìm thấy".
      if (allMatchingIds.length === 0 && canUseExactTitleFallback) trace.matchedByTitle = true;
      const matchingIds = allMatchingIds.length > 0 || !canUseExactTitleFallback
        ? allMatchingIds
        : await this.prisma.listing.findMany({
          where: {
            status: ListingStatus.PUBLISHED,
            id: { in: exactTitleListingIds },
            ...(effectiveMinPrice !== undefined || effectiveMaxPrice !== undefined
              ? {
                rentalPrice: {
                  ...(effectiveMinPrice !== undefined && { gte: effectiveMinPrice }),
                  ...(effectiveMaxPrice !== undefined && { lte: effectiveMaxPrice }),
                },
              }
              : {}),
          },
          select: { id: true },
        });
      const matchingIdSet = new Set(matchingIds.map((l) => l.id));

      // Intersect: ranked IDs that also pass hard filters (ranked first)
      // + unranked IDs that pass hard filters (after ranked ones)
      const rankedInFilter: string[] = [];
      const rankedInFilterSet = new Set<string>();
      for (const id of rankingIds) {
        if (matchingIdSet.has(id)) {
          rankedInFilter.push(id);
          rankedInFilterSet.add(id);
        }
      }
      const unrankedIds = matchingIds
        .filter((l) => !rankedInFilterSet.has(l.id))
        .map((l) => l.id);
      const sortedIds = [...rankedInFilter, ...unrankedIds];

      const total = sortedIds.length;

      // Manual pagination
      const pageIds = sortedIds.slice(query.skip, query.skip + query.limit);

      if (pageIds.length === 0) {
        return paginate([], total, query.page, query.limit);
      }

      // Fetch full listing data for this page
      const items = await this.prisma.listing.findMany({
        where: { id: { in: pageIds } },
        include: listingInclude,
      });

      // Re-sort items to match pageIds order
      const idOrder = new Map(pageIds.map((id, idx) => [id, idx]));
      items.sort((a, b) => (idOrder.get(a.id) ?? 999) - (idOrder.get(b.id) ?? 999));

      // Target price ranking boost
      if (parsed?.targetPrice) {
        this.applyTargetPriceRanking(items, parsed.targetPrice);
      }

      return paginate(items, total, query.page, query.limit);
    }

    // Default path: no relevance sort needed
    const orderBy = this.buildOrderBy(query.sortBy);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy,
        include: listingInclude,
      }),
      this.prisma.listing.count({ where }),
    ]);

    // Explicit sort (ví dụ frontend gửi `newest`) bỏ qua nhánh relevance;
    // vẫn cần fallback tiêu đề chính xác trong trường hợp metadata lệch.
    if (total === 0 && canUseExactTitleFallback && exactTitleListingIds?.length) {
      trace.matchedByTitle = true;
      const exactItems = await this.prisma.listing.findMany({
        where: {
          status: ListingStatus.PUBLISHED,
          id: { in: exactTitleListingIds },
          ...(effectiveMinPrice !== undefined || effectiveMaxPrice !== undefined
            ? {
              rentalPrice: {
                ...(effectiveMinPrice !== undefined && { gte: effectiveMinPrice }),
                ...(effectiveMaxPrice !== undefined && { lte: effectiveMaxPrice }),
              },
            }
            : {}),
        },
        skip: query.skip,
        take: query.limit,
        orderBy,
        include: listingInclude,
      });
      return paginate(exactItems, exactItems.length, query.page, query.limit);
    }

    // Target price ranking boost: sort listings closer to target price higher
    if (parsed?.targetPrice && !query.sortBy) {
      this.applyTargetPriceRanking(items, parsed.targetPrice);
    }

    return paginate(items, total, query.page, query.limit);
  }

  // ══════════════════════════════════════════════════
  //  TEXT SEARCH — Raw SQL with unaccent + relevance
  // ══════════════════════════════════════════════════

  /**
   * Text search using raw SQL with immutable_unaccent.
   * Uses 2-phase approach: exact phrase → tokenized AND.
   * Returns listing IDs ordered by relevance score.
   */
  private async searchExactTitles(searchText: string): Promise<string[]> {
    const escaped = searchText.replace(/[%_\\]/g, '\\$&');
    const rows = await this.prisma.$queryRawUnsafe<{ id: string }[]>(
      `SELECT l.id FROM "Listing" l
       WHERE l.status = 'PUBLISHED'
         AND immutable_unaccent(LOWER(l.title)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'`,
      escaped,
    );
    return rows.map((row) => row.id);
  }

  private async textSearch(searchText: string): Promise<string[]> {
    const escaped = searchText.replace(/[%_\\]/g, '\\$&');

    // ── Phase 1: Full phrase match ──
    const phraseResults = await this.prisma.$queryRawUnsafe<
      { id: string; relevance: number }[]
    >(
      `SELECT l.id, (
        (CASE WHEN immutable_unaccent(LOWER(l.title)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%' THEN ${RELEVANCE_WEIGHTS.TITLE_TOKEN} ELSE 0 END)
        + (CASE WHEN immutable_unaccent(LOWER(p.district)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%' THEN ${RELEVANCE_WEIGHTS.DISTRICT} ELSE 0 END)
        + (CASE WHEN immutable_unaccent(LOWER(p.ward)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%' THEN ${RELEVANCE_WEIGHTS.WARD} ELSE 0 END)
        + (CASE WHEN immutable_unaccent(LOWER(p.name)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%' THEN ${RELEVANCE_WEIGHTS.PROPERTY_NAME} ELSE 0 END)
        + (CASE WHEN immutable_unaccent(LOWER(p.address)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%' THEN ${RELEVANCE_WEIGHTS.ADDRESS} ELSE 0 END)
        + (CASE WHEN EXISTS (
            SELECT 1 FROM "_AmenityToRoom" ar JOIN "Amenity" a ON ar."A" = a.id
            WHERE ar."B" = r.id AND immutable_unaccent(LOWER(a.name)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          ) THEN ${RELEVANCE_WEIGHTS.AMENITY} ELSE 0 END)
        + (CASE WHEN immutable_unaccent(LOWER(l.description)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%' THEN ${RELEVANCE_WEIGHTS.DESCRIPTION} ELSE 0 END)
        + (CASE
            WHEN l."priorityLevel" = 3 THEN ${RELEVANCE_WEIGHTS.VIP_DIAMOND_BOOST}
            WHEN l."priorityLevel" = 2 THEN ${RELEVANCE_WEIGHTS.VIP_GOLD_BOOST}
            WHEN l."priorityLevel" = 1 THEN ${RELEVANCE_WEIGHTS.VIP_SILVER_BOOST}
            ELSE 0 END)
        + (CASE WHEN l."isVerified" = true THEN ${RELEVANCE_WEIGHTS.VERIFIED_BOOST} ELSE 0 END)
      ) as relevance
      FROM "Listing" l
      JOIN "Room" r ON l."roomId" = r.id
      JOIN "Property" p ON r."propertyId" = p.id
      WHERE l.status = 'PUBLISHED'
        AND (
          immutable_unaccent(LOWER(l.title)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          OR immutable_unaccent(LOWER(l.description)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          OR immutable_unaccent(LOWER(p.district)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          OR immutable_unaccent(LOWER(p.ward)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          OR immutable_unaccent(LOWER(p.name)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          OR immutable_unaccent(LOWER(p.address)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          OR EXISTS (
            SELECT 1 FROM "_AmenityToRoom" ar JOIN "Amenity" a ON ar."A" = a.id
            WHERE ar."B" = r.id AND immutable_unaccent(LOWER(a.name)) LIKE '%' || immutable_unaccent(LOWER($1)) || '%'
          )
        )
      ORDER BY relevance DESC`,
      escaped,
    );

    if (phraseResults.length > 0) {
      // Apply relevance threshold
      return phraseResults
        .filter((r) => r.relevance >= RELEVANCE_THRESHOLD)
        .map((r) => r.id);
    }

    // ── Phase 2: Tokenized AND fallback ──
    const tokens = searchText
      .split(/\s+/)
      .filter((t) => t.length >= 3 || /^\d+$/.test(t));

    if (tokens.length >= 2) {
      const escapedTokens = tokens.map((t) => t.replace(/[%_\\]/g, '\\$&'));

      const tokenConditions = escapedTokens
        .map((_, i) => {
          const p = `$${i + 1}`;
          return `(
            immutable_unaccent(LOWER(l.title)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
            OR immutable_unaccent(LOWER(p.district)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
            OR immutable_unaccent(LOWER(p.ward)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
            OR immutable_unaccent(LOWER(p.name)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
            OR immutable_unaccent(LOWER(p.address)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
            OR immutable_unaccent(LOWER(l.description)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
            OR EXISTS (
              SELECT 1 FROM "_AmenityToRoom" ar
              JOIN "Amenity" a ON ar."A" = a.id
              WHERE ar."B" = r.id
              AND immutable_unaccent(LOWER(a.name)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
            )
          )`;
        })
        .join('\n          AND ');

      const relevanceTerms = escapedTokens
        .map((_, i) => {
          const p = `$${i + 1}`;
          return `(
            (CASE WHEN immutable_unaccent(LOWER(l.title)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%' THEN ${RELEVANCE_WEIGHTS.TITLE_TOKEN} ELSE 0 END)
            + (CASE WHEN immutable_unaccent(LOWER(p.district)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%' THEN ${RELEVANCE_WEIGHTS.DISTRICT} ELSE 0 END)
            + (CASE WHEN EXISTS (
                SELECT 1 FROM "_AmenityToRoom" ar2 JOIN "Amenity" a2 ON ar2."A" = a2.id
                WHERE ar2."B" = r.id AND immutable_unaccent(LOWER(a2.name)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%'
              ) THEN ${RELEVANCE_WEIGHTS.AMENITY} ELSE 0 END)
            + (CASE WHEN immutable_unaccent(LOWER(l.description)) LIKE '%' || immutable_unaccent(LOWER(${p})) || '%' THEN ${RELEVANCE_WEIGHTS.DESCRIPTION} ELSE 0 END)
          )`;
        })
        .join(' + ');

      const sql = `
        SELECT l.id, (
          (${relevanceTerms})
          + (CASE
              WHEN l."priorityLevel" = 3 THEN ${RELEVANCE_WEIGHTS.VIP_DIAMOND_BOOST}
              WHEN l."priorityLevel" = 2 THEN ${RELEVANCE_WEIGHTS.VIP_GOLD_BOOST}
              WHEN l."priorityLevel" = 1 THEN ${RELEVANCE_WEIGHTS.VIP_SILVER_BOOST}
              ELSE 0 END)
          + (CASE WHEN l."isVerified" = true THEN ${RELEVANCE_WEIGHTS.VERIFIED_BOOST} ELSE 0 END)
        ) as relevance
        FROM "Listing" l
        JOIN "Room" r ON l."roomId" = r.id
        JOIN "Property" p ON r."propertyId" = p.id
        WHERE l.status = 'PUBLISHED'
          AND ${tokenConditions}
        ORDER BY relevance DESC
      `;

      const tokenResults = await this.prisma.$queryRawUnsafe<
        { id: string; relevance: number }[]
      >(sql, ...escapedTokens);

      // Apply relevance threshold
      return tokenResults
        .filter((r) => r.relevance >= RELEVANCE_THRESHOLD)
        .map((r) => r.id);
    }

    // Single short token with no phrase match → empty
    return [];
  }

  /**
   * Lấy các tin đang hiển thị theo đúng thứ tự mã được yêu cầu (dùng cho mục gợi ý và tin tương tự).
   * Tin vừa bị ẩn hoặc hết hạn giữa hai bước thì tự rơi khỏi kết quả.
   */
  async findPublishedByIds(ids: string[]) {
    if (ids.length === 0) return [];
    const rows = await this.prisma.listing.findMany({
      where: { id: { in: ids }, status: ListingStatus.PUBLISHED },
      include: listingInclude,
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids.map((id) => byId.get(id)).filter((row): row is NonNullable<typeof row> => Boolean(row));
  }

  // ══════════════════════════════════════════════════
  //  TARGET PRICE RANKING
  // ══════════════════════════════════════════════════

  /**
   * Re-sort items by proximity to target price.
   * Listings closer to the target price rank higher.
   * Only applied when no explicit sort is set.
   */
  private applyTargetPriceRanking(items: any[], targetPrice: number): void {
    items.sort((a, b) => {
      const priceA = Number(a.rentalPrice);
      const priceB = Number(b.rentalPrice);
      const diffA = Math.abs(priceA - targetPrice) / targetPrice;
      const diffB = Math.abs(priceB - targetPrice) / targetPrice;
      return diffA - diffB;
    });
  }

  // ══════════════════════════════════════════════════
  //  EXISTING METHODS (unchanged)
  // ══════════════════════════════════════════════════

  async findOne(id: string, req?: any) {
    const listing = await this.prisma.listing.findFirst({
      where: { id },
      include: listingInclude,
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');

    // Chỉ cho phép xem công khai tin đang PUBLISHED
    if (listing.status === ListingStatus.PUBLISHED) {
      return listing;
    }

    // Chỉ cho phép Quản trị viên (ADMIN) xem trước các bài đăng chưa công khai (PENDING, HIDDEN, REJECTED, v.v.)
    let userRole: string | undefined;

    const authHeader = req?.headers?.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      // Chỉ tin vai trò trong token khi chữ ký hợp lệ; token sai hoặc tự chế được coi là khách
      const accessSecret = process.env.JWT_ACCESS_SECRET;
      if (accessSecret) {
        try {
          const decoded: any = jwt.verify(token, accessSecret);
          userRole = decoded?.role;
        } catch {
          // token không hợp lệ hoặc hết hạn
        }
      }
    }

    const isAdmin = userRole === UserRole.ADMIN || userRole === 'ADMIN';

    if (isAdmin) {
      return listing;
    }

    throw new NotFoundException('Tin đăng này hiện không tồn tại, đã bị tạm ẩn hoặc đang chờ kiểm duyệt');
  }

  /**
   * Tăng lượt xem thực tế khi người dùng click hợp lệ từ trang chủ / tìm kiếm
   */
  async incrementView(id: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: { id: true, posterId: true, status: true, viewCount: true },
    });
    if (!listing || listing.status !== ListingStatus.PUBLISHED) {
      return { success: false };
    }

    try {
      const updated = await this.prisma.listing.update({
        where: { id },
        data: { viewCount: { increment: 1 } },
        select: { id: true, viewCount: true, posterId: true },
      });

      this.realtimeGateway?.notifyListingView(listing.posterId, {
        listingId: id,
        viewCount: updated.viewCount,
      });

      return {
        success: true,
        listingId: id,
        viewCount: updated.viewCount,
      };
    } catch (err: any) {
      this.logger.warn(`Failed to track view for listing ${id}: ${err.message}`);
      return { success: false };
    }
  }

  /**
   * Lấy chi tiết tin đăng cho chủ tin hoặc admin (không giới hạn status)
   */
  async findOneForOwner(id: string, userId: string, role: UserRole) {
    const listing = await this.prisma.listing.findFirst({
      where: { id },
      include: listingInclude,
    });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.posterId !== userId && role !== UserRole.ADMIN) {
      throw new ForbiddenException('You do not own this listing');
    }
    return listing;
  }

  async findMine(userId: string, query: ListingQueryDto) {
    const where: Prisma.ListingWhereInput = {
      posterId: userId,
      ...(query.status && { status: query.status }),
      ...(query.vipTier && { vipTier: query.vipTier }),
      ...(query.isVerified !== undefined && { isVerified: query.isVerified }),
      ...(query.search && {
        title: { contains: query.search, mode: 'insensitive' },
      }),
    };
    const effectiveLimit = query.limit || 500;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        skip: query.skip,
        take: effectiveLimit,
        orderBy: [
          { createdAt: 'desc' },
        ],
        include: listingInclude,
      }),
      this.prisma.listing.count({ where }),
    ]);
    return paginate(items, total, query.page, effectiveLimit);
  }

  async findAdminAll(query: ListingQueryDto) {
    const isVerifiedBool =
      query.isVerified === undefined || query.isVerified === null || (query.isVerified as any) === ''
        ? undefined
        : query.isVerified === true || String(query.isVerified) === 'true';

    const andConditions: Prisma.ListingWhereInput[] = [];

    if (isVerifiedBool !== undefined) {
      andConditions.push({ isVerified: isVerifiedBool });
    }

    if ((query.verificationStatus as any) === 'ALL_DOSSIERS') {
      andConditions.push({
        OR: [
          { isVerified: true },
          { verificationStatus: { in: [VerificationStatus.PENDING, VerificationStatus.VERIFIED, VerificationStatus.REJECTED] } },
          { verificationNote: { not: null } },
        ],
      });
    } else if (query.verificationStatus === 'VERIFIED') {
      andConditions.push({
        OR: [
          { isVerified: true },
          { verificationStatus: VerificationStatus.VERIFIED },
        ],
      });
    } else if (query.verificationStatus && (query.verificationStatus as any) !== 'ALL') {
      andConditions.push({ verificationStatus: query.verificationStatus as any });
    }

    if (query.vipTier) {
      andConditions.push({ vipTier: query.vipTier });
    }
    if (query.province) {
      andConditions.push({ room: { property: { province: query.province } } });
    }
    if (query.district) {
      andConditions.push({ room: { property: { district: query.district } } });
    }
    if (query.status && (query.status as any) !== 'ALL') {
      andConditions.push({ status: query.status });
    }
    if (query.search) {
      andConditions.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { id: { contains: query.search, mode: 'insensitive' } },
          { poster: { fullName: { contains: query.search, mode: 'insensitive' } } },
          { poster: { phoneNumber: { number: { contains: query.search } } } },
        ],
      });
    }

    const where: Prisma.ListingWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          ...listingInclude,
          reports: {
            select: { id: true, reason: true, status: true, description: true },
          },
        },
      }),
      this.prisma.listing.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async create(userId: string, dto: CreateListingDto) {
    const room = await this.prisma.room.findUnique({
      where: { id: dto.roomId },
      select: {
        id: true,
        area: true,
        status: true,
        property: {
          select: {
            ownerId: true,
            address: true,
            ward: true,
            district: true,
            province: true,
            latitude: true,
            longitude: true,
          },
        },
      },
    });
    if (!room) throw new NotFoundException('Không tìm thấy thông tin phòng');
    if (room.property.ownerId !== userId)
      throw new ForbiddenException('Bạn chỉ có thể đăng tin cho phòng trọ thuộc sở hữu của mình');
    if (room.status === RoomStatus.OCCUPIED) throw new BadRequestException(OCCUPIED_ROOM_MESSAGE);
    const { images, availableFrom, packageCode, durationDays, vipTier, voucherCode, coordinateLat, coordinateLng, ...data } = dto;
    this.validateCoverImages(images);

    // ── Kiểm duyệt AI trước khi đăng ───────────────────────────────────────────
    // Mặc định là "chưa kiểm được": nếu dịch vụ kiểm duyệt không chạy hoặc ném lỗi thì tin KHÔNG
    // được tự xuất bản mà vào hàng chờ quản trị viên (fail closed).
    let moderation: ModerationResult = UNAVAILABLE_MODERATION_RESULT;

    if (this.aiModerationService) {
      try {
        moderation = await this.aiModerationService.moderateListing({
          title: data.title,
          description: data.description,
          rentalPrice: Number(data.rentalPrice),
          deposit: Number(data.deposit),
          area: room.area ? Number(room.area) : undefined,
          address: room.property.address,
          district: room.property.district,
          province: room.property.province,
          images,
          videoUrl: (data as any).videoUrl || undefined,
        });
      } catch (err: any) {
        this.logger.error(`AI moderation error on listing creation: ${err.message}`);
      }
    }

    // Kiểm tra trùng lặp với các tin đang hoạt động. Tin nghi trùng không bị từ chối mà chuyển cho
    // quản trị viên xem (xem duplicate-detector.ts).
    const duplicates = this.duplicateDetection
      ? await this.duplicateDetection.check({
          posterId: userId,
          roomId: dto.roomId,
          title: data.title,
          description: data.description,
          rentalPrice: Number(data.rentalPrice),
          area: room.area ? Number(room.area) : null,
          latitude: coordinateLat ?? room.property.latitude,
          longitude: coordinateLng ?? room.property.longitude,
          province: room.property.province,
          imageUrls: images?.map((image) => image.imageUrl),
        })
      : [];
    moderation = applyDuplicateFinding(moderation, duplicates);

    // Ba kết cục sau kiểm duyệt:
    //   REJECTED  - phát hiện vi phạm, từ chối tự động;
    //   PENDING   - AI chưa kiểm đủ (lỗi, hết thời gian, ngắt mạch), chờ quản trị viên duyệt;
    //   PUBLISHED - AI kiểm đủ và đạt, xuất bản ngay.
    const outcome = decideModerationOutcome(moderation);
    const isAiViolating = outcome === 'REJECTED';
    const isPublished = outcome === 'PUBLISHED';

    const initialStatus: ListingStatus = ListingStatus[outcome];
    const initialRejectionReason = isAiViolating
      ? moderation.rejectionReason ||
        (moderation.summary
          ? `Hệ thống AI từ chối: ${moderation.summary}`
          : 'Nội dung, hình ảnh hoặc video vi phạm tiêu chuẩn cộng đồng Trọ Mate')
      : null;

    const effectiveDuration = durationDays && durationDays > 0 ? durationDays : 30;
    const now = new Date();
    const expiredAt = new Date(now.getTime() + effectiveDuration * 24 * 60 * 60 * 1000);

    // ── Resolve requested VIP tier (server-authoritative) ─────────────────
    const TIER_PRI: Record<ListingPackageTier, number> = {
      NORMAL: 0, VIP_SILVER: 1, VIP_GOLD: 2, VIP_DIAMOND: 3,
    };
    const rawTier = (vipTier || packageCode as any || ListingPackageTier.NORMAL) as ListingPackageTier;
    const resolvedTier: ListingPackageTier = rawTier in TIER_PRI ? rawTier : ListingPackageTier.NORMAL;
    const resolvedPriority = TIER_PRI[resolvedTier];
    // Chỉ thu phí / dùng quyền lợi VIP khi tin thực sự lên sàn. Tin bị từ chối hoặc đang chờ duyệt
    // được lưu ở hạng thường và không bị trừ tiền; chủ trọ nâng cấp VIP sau khi tin được hiển thị.
    const isVipRequested = resolvedTier !== ListingPackageTier.NORMAL;
    const isVip = isVipRequested && isPublished;
    const vipDeferred = isVipRequested && !isVip;

    // ── NORMAL listing: always free, no wallet debit ───────────────────────
    if (!isVip) {
      return this.prisma.$transaction(async (tx) => {
        // Nếu chủ nhà đã gán tọa độ GPS chính xác, cập nhật vào Property
        if (coordinateLat != null && coordinateLng != null) {
          const roomFull = await tx.room.findUnique({
            where: { id: dto.roomId },
            select: { propertyId: true },
          });
          if (roomFull?.propertyId) {
            await tx.property.update({
              where: { id: roomFull.propertyId },
              data: { latitude: coordinateLat, longitude: coordinateLng },
            });
          }
        }
        const createdListing = await (tx as any).listing.create({
          data: {
            ...data,
            posterId: userId,
            status: initialStatus,
            rejectionReason: initialRejectionReason,
            publishedAt: isPublished ? now : null,
            expiredAt,
            priorityLevel: 0,
            vipTier: ListingPackageTier.NORMAL,
            packageExpiredAt: null,
            availableFrom: new Date(availableFrom),
            images: images ? { create: images } : undefined,
          },
          include: listingInclude,
        });

        if (moderation) {
          try {
            await (tx as any).$executeRawUnsafe(
              `UPDATE "Listing" SET "aiTrustScore" = $1, "aiSummary" = $2, "aiFlags" = $3 WHERE "id" = $4`,
              moderation.trustScore ?? (isAiViolating ? 0 : 85),
              moderation.summary ?? '',
              moderation.flags ?? [],
              createdListing.id,
            );
            createdListing.aiTrustScore = moderation.trustScore;
            createdListing.aiSummary = moderation.summary;
            createdListing.aiFlags = moderation.flags;
          } catch (e: any) {
            this.logger.warn(`Failed to update AI fields for listing ${createdListing.id}: ${e.message}`);
          }
        }

        // Lưu nhật ký kiểm duyệt ban đầu (Audit Log)
        try {
          await (tx as any).listingModerationHistory.create({
            data: {
              listingId: createdListing.id,
              moderatorId: null,
              action: MODERATION_AUDIT_ACTION[outcome],
              oldStatus: null,
              newStatus: createdListing.status,
              reason: isAiViolating
                ? initialRejectionReason
                : moderation?.summary || 'Hệ thống AI tự động kiểm duyệt đạt tiêu chuẩn và xuất bản trực tiếp',
              aiTrustScore: moderation?.trustScore ?? (isAiViolating ? 0 : 85),
              aiFlags: moderation?.flags ?? [],
            },
          });
        } catch (e: any) {
          this.logger.warn(`Failed to create initial moderation history: ${e.message}`);
        }

        await this.createModerationNotification(tx, {
          userId,
          title: data.title,
          outcome,
          rejectionReason: initialRejectionReason,
          vipDeferred,
          duplicateSuspected: duplicates.length > 0,
        });

        return Object.assign(createdListing, { _moderation: { outcome, vipDeferred } });
      }).then((created) => this.announceNewListing(created, outcome));
    }

    // ── VIP listing: entitlement-authoritative ────────────────────────────
    const entitlement = await this.entitlementService.getActiveEntitlement(userId);

    // Pre-tx voucher check (early error feedback)
    let voucherPrecheck = 0;
    if (voucherCode && voucherCode !== 'FREE_VIP_QUOTA') {
      voucherPrecheck = await this.entitlementService.validateVoucher(voucherCode, userId);
    }

    // Look up the canonical ListingPackage for this tier
    const pkgRecord = await this.prisma.listingPackage.findFirst({
      where: { tier: resolvedTier, status: 'ACTIVE' },
    });
    if (!pkgRecord) throw new BadRequestException('Gói VIP không tồn tại hoặc đã bị vô hiệu hóa');

    const baseAmount = Math.round(Number(pkgRecord.dailyPrice) * effectiveDuration);

    // Compute pricing outside the transaction (shared across both branches).
    // Branch A: explicit voucherCode -> skip quota, apply discount+voucher, go paid.
    // Branch B: no voucherCode       -> try quota; if quota exhausted, go paid (discount only).
    const useVoucherPath = !!(voucherCode && voucherPrecheck > 0);

    // Pre-compute the paid-path price (branch A always; branch B when quota fails).
    const voucherAmt = useVoucherPath ? voucherPrecheck : 0;
    const paidCalc = this.entitlementService.calculatePrice(baseAmount, entitlement, voucherAmt);

    return this.prisma.$transaction(async (tx) => {
      let pricePaid = 0;
      let usedVoucherAmount = 0;
      let quotaConsumed = false;

      if (useVoucherPath) {
        // Branch A: user explicitly chose a voucher — skip quota, go paid.
        pricePaid = paidCalc.finalAmount;
      } else {
        // Branch B: no voucher — try free quota first.
        if (entitlement) {
          quotaConsumed = await this.entitlementService.tryConsumeQuotaActivation(
            entitlement.subscriptionId, resolvedTier, entitlement, tx as any,
          );
        }
        if (!quotaConsumed) {
          // Quota unavailable — paid path (membership discount only, no voucher).
          pricePaid = paidCalc.finalAmount;
        }
      }

      if (pricePaid < 0) throw new BadRequestException('Gia tinh toan khong hop le');

      // Wallet debit (only when there is a real charge)
      if (pricePaid > 0) {
        const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
        if (!wallet) throw new BadRequestException('Khong tim thay vi nguoi dung');
        if (wallet.status !== WalletStatus.ACTIVE)
          throw new BadRequestException('Vi cua ban dang bi khoa');
        if (Number(wallet.balance) < pricePaid)
          throw new BadRequestException(
            `So du vi khong du. Can ${pricePaid.toLocaleString('vi-VN')}d, hien co ${Number(wallet.balance).toLocaleString('vi-VN')}d`,
          );
        const debit = await (tx as any).wallet.updateMany({
          where: { id: wallet.id, status: WalletStatus.ACTIVE, balance: { gte: pricePaid } },
          data: { balance: { decrement: pricePaid } },
        });
        if (debit.count !== 1)
          throw new BadRequestException('So du vi khong du hoac vi bi khoa');
      }

      // Cập nhật toa do GPS vào Property nếu được cung cấp
      if (coordinateLat != null && coordinateLng != null) {
        const roomFull = await (tx as any).room.findUnique({
          where: { id: dto.roomId },
          select: { propertyId: true },
        });
        if (roomFull?.propertyId) {
          await (tx as any).property.update({
            where: { id: roomFull.propertyId },
            data: { latitude: coordinateLat, longitude: coordinateLng },
          });
        }
      }

      // Create listing (PUBLISHED if AI approved or REJECTED by AI)
      const listing = await (tx as any).listing.create({
        data: {
          ...data,
          posterId: userId,
          status: initialStatus,
          rejectionReason: initialRejectionReason,
          publishedAt: isPublished ? now : null,
          expiredAt,
          priorityLevel: resolvedPriority,
          vipTier: resolvedTier,
          packageExpiredAt: expiredAt,
          availableFrom: new Date(availableFrom),
          images: images ? { create: images } : undefined,
        },
        include: listingInclude,
      });

      if (moderation) {
        try {
          await (tx as any).$executeRawUnsafe(
            `UPDATE "Listing" SET "aiTrustScore" = $1, "aiSummary" = $2, "aiFlags" = $3 WHERE "id" = $4`,
            moderation.trustScore ?? (isAiViolating ? 0 : 85),
            moderation.summary ?? '',
            moderation.flags ?? [],
            listing.id,
          );
          listing.aiTrustScore = moderation.trustScore;
          listing.aiSummary = moderation.summary;
          listing.aiFlags = moderation.flags;
        } catch (e: any) {
          this.logger.warn(`Failed to update AI fields for listing ${listing.id}: ${e.message}`);
        }
      }

      // Create ListingPackagePurchase
      const purchase = await (tx as any).listingPackagePurchase.create({
        data: {
          listingId: listing.id,
          listingPackageId: pkgRecord.id,
          daysCount: effectiveDuration,
          pricePaid,
          startedAt: now,
          expiredAt,
          status: 'ACTIVE',
        },
      });

      // Atomically consume voucher AFTER debit (branch A only)
      if (useVoucherPath) {
        usedVoucherAmount = await this.entitlementService.consumeVoucher(
          tx as any, voucherCode!, userId, purchase.id,
        );
      }

      // Record Transaction if wallet was charged
      if (pricePaid > 0) {
        const walletRow = await this.prisma.wallet.findUnique({ where: { userId }, select: { id: true } });
        await (tx as any).transaction.create({
          data: {
            walletId: walletRow!.id,
            amount: pricePaid,
            type: TransactionType.LISTING_PACKAGE_PAYMENT,
            status: TransactionStatus.COMPLETED,
            paymentMethod: PaymentMethod.QR_PAYMENT,
            referenceCode: `VIP-${Date.now().toString().slice(-10)}`,
            completedAt: now,
            listingPackagePurchaseId: purchase.id,
          },
        });
      }

      this.logger.log(
        `VIP listing: id=${listing.id} tier=${resolvedTier} quotaUsed=${quotaConsumed} voucherUsed=${useVoucherPath} paid=${pricePaid} voucherAmt=${usedVoucherAmount}`,
      );

      const listingResult = await (tx as any).listing.findUniqueOrThrow({
        where: { id: listing.id },
        include: listingInclude,
      });

      // Lưu nhật ký kiểm duyệt ban đầu cho tin VIP
      try {
        await (tx as any).listingModerationHistory.create({
          data: {
            listingId: listing.id,
            moderatorId: null,
            action: MODERATION_AUDIT_ACTION[outcome],
            oldStatus: null,
            newStatus: listing.status,
            reason: isAiViolating
              ? initialRejectionReason
              : moderation?.summary || 'Hệ thống AI tự động kiểm duyệt đạt tiêu chuẩn và xuất bản trực tiếp',
            aiTrustScore: moderation?.trustScore ?? (isAiViolating ? 0 : 85),
            aiFlags: moderation?.flags ?? [],
          },
        });
      } catch (e: any) {
        this.logger.warn(`Failed to create initial VIP moderation history: ${e.message}`);
      }

      await this.createModerationNotification(tx, {
        userId,
        title: data.title,
        outcome,
        rejectionReason: initialRejectionReason,
        vipDeferred: false,
        duplicateSuspected: duplicates.length > 0,
      });

      return Object.assign(listingResult, {
        _pricing: {
          baseAmount,
          discountPercent: paidCalc.discountPercent,
          discountAmount: (useVoucherPath || !quotaConsumed) ? paidCalc.discountAmount : 0,
          voucherAmount: usedVoucherAmount,
          finalAmount: pricePaid,
          quotaConsumed,
        },
        _moderation: { outcome, vipDeferred: false },
      });
    }).then((created) => this.announceNewListing(created, outcome));
  }

  /** Thông báo trong ứng dụng cho chủ trọ về kết quả kiểm duyệt tin vừa đăng. */
  private async createModerationNotification(
    tx: Prisma.TransactionClient,
    params: {
      userId: string;
      title: string;
      outcome: ModerationOutcome;
      rejectionReason: string | null;
      vipDeferred: boolean;
      /** Tin vào hàng chờ vì nghi trùng với tin khác, không phải vì AI chưa kiểm được. */
      duplicateSuspected?: boolean;
    },
  ): Promise<void> {
    const vipNote = params.vipDeferred
      ? ' Gói VIP bạn chọn chưa được kích hoạt và chưa bị trừ tiền; bạn có thể nâng cấp sau khi tin được hiển thị.'
      : '';
    const messages: Record<ModerationOutcome, { title: string; content: string }> = {
      REJECTED: {
        title: 'Tin đăng bị từ chối tự động bởi AI ⚠️',
        content: `Tin đăng "${params.title}" của bạn đã bị từ chối tự động do: ${params.rejectionReason}. Vui lòng chỉnh sửa nội dung/hình ảnh để gửi duyệt lại.${vipNote}`,
      },
      PENDING: {
        title: 'Tin đăng đang chờ quản trị viên duyệt ⏳',
        content: params.duplicateSuspected
          ? `Tin đăng "${params.title}" có nội dung rất giống một tin đang hoạt động nên đã được chuyển cho quản trị viên xem lại. Nếu đây là một phòng khác, tin sẽ hiển thị sau khi được duyệt; nếu là tin đăng lại, bạn nên dùng tính năng làm mới tin cũ.${vipNote}`
          : `Tin đăng "${params.title}" chưa được hệ thống AI kiểm duyệt đầy đủ nên đã được chuyển cho quản trị viên duyệt thủ công. Tin sẽ hiển thị ngay sau khi được duyệt.${vipNote}`,
      },
      PUBLISHED: {
        title: 'Tin đăng đã được xuất bản thành công! 🎉',
        content: `Tin đăng "${params.title}" của bạn đã vượt qua kiểm duyệt AI an toàn và đang hiển thị công khai trên hệ thống.`,
      },
    };
    try {
      await tx.notification.create({
        data: {
          userId: params.userId,
          type: NotificationType.LISTING,
          channel: NotificationChannel.IN_APP,
          ...messages[params.outcome],
        },
      });
    } catch (notifErr: any) {
      this.logger.warn(`Failed to send moderation notification: ${notifErr.message}`);
    }
  }

  /** Báo realtime sau khi tin được tạo; tin chờ duyệt xuất hiện ngay trong hàng chờ của quản trị viên. */
  private announceNewListing<T extends { id: string; title: string; status: ListingStatus; posterId: string }>(
    created: T,
    outcome: ModerationOutcome,
  ): T {
    if (outcome === 'PENDING') {
      try {
        this.realtimeGateway?.notifyListingUpdated(created.posterId, {
          id: created.id,
          listingId: created.id,
          title: created.title,
          status: created.status,
          previousStatus: null,
          posterId: created.posterId,
        });
      } catch (e: any) {
        this.logger.warn(`Failed to broadcast pending listing: ${e.message}`);
      }
    }
    return created;
  }

  async update(
    id: string,
    userId: string,
    role: UserRole,
    dto: UpdateListingDto,
  ) {
    await this.assertOwner(id, userId, role);
    const isAdmin = role === UserRole.ADMIN;
    // Các trường xác thực / kiểm duyệt (isVerified, verificationStatus, lý do từ chối) được tách khỏi
    // `data` cho MỌI vai trò, nên không bao giờ đi thẳng từ request vào câu lệnh cập nhật.
    // Chỉ khối dành cho quản trị viên bên dưới mới gán lại chúng.
    const {
      images,
      availableFrom,
      roomId,
      durationDays,
      packageCode,
      vipTier,
      coordinateLat,
      coordinateLng,
      isVerified: _isVerified,
      verificationStatus: _verificationStatus,
      verificationRejectionReason: _verificationRejectionReason,
      rejectionReason: _rejectionReason,
      ...data
    } = dto;
    if (roomId) throw new BadRequestException('roomId cannot be changed');

    this.validateCoverImages(images);

    // Lấy thông tin bài đăng hiện tại để xác định trạng thái cũ, poster và nội dung đang lưu
    const currentListing = await this.prisma.listing.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        posterId: true,
        title: true,
        description: true,
        rentalPrice: true,
        deposit: true,
        videoUrl: true,
        rejectionReason: true,
        roomId: true,
        images: { select: { imageUrl: true } },
        room: {
          select: { area: true, status: true, property: { select: { province: true, latitude: true, longitude: true } } },
        },
      },
    });
    if (!currentListing) throw new NotFoundException('Không tìm thấy tin đăng');

    // Phòng đang có người thuê thì chủ trọ không đăng lại tin của phòng đó cho tới khi ghi nhận trả phòng
    if (
      !isAdmin &&
      data.status === ListingStatus.PUBLISHED &&
      currentListing.status !== ListingStatus.PUBLISHED &&
      currentListing.room?.status === RoomStatus.OCCUPIED
    ) {
      throw new BadRequestException(OCCUPIED_ROOM_MESSAGE);
    }

    if (!isAdmin && data.status) {
      assertOwnerStatusChange(data.status, {
        currentStatus: currentListing.status,
        hiddenByModeration: await this.isHiddenByModeration(currentListing),
      });
    }

    if (role === UserRole.ADMIN) {
      if (dto.isVerified !== undefined) {
        (data as any).isVerified = dto.isVerified;
        (data as any).verifiedAt = dto.isVerified ? new Date() : null;
        (data as any).verificationStatus = dto.isVerified ? VerificationStatus.VERIFIED : VerificationStatus.NONE;
        if (dto.isVerified) {
          (data as any).verificationRejectionReason = null;
        }
      }
      if (dto.verificationStatus !== undefined) {
        (data as any).verificationStatus = dto.verificationStatus;
        if (dto.verificationStatus === VerificationStatus.VERIFIED) {
          (data as any).isVerified = true;
          (data as any).verifiedAt = new Date();
          (data as any).verificationRejectionReason = null;
        } else if (dto.verificationStatus === VerificationStatus.REJECTED) {
          (data as any).isVerified = false;
          (data as any).verifiedAt = null;
          (data as any).verificationRejectionReason = dto.verificationRejectionReason || 'Hồ sơ chưa đáp ứng tiêu chuẩn xác thực';
        } else if (dto.verificationStatus === VerificationStatus.NONE) {
          (data as any).isVerified = false;
          (data as any).verifiedAt = null;
          (data as any).verificationRejectionReason = null;
        }
      }
      if (dto.verificationRejectionReason !== undefined) {
        (data as any).verificationRejectionReason = dto.verificationRejectionReason;
      }
      if (dto.rejectionReason !== undefined) {
        (data as any).rejectionReason = dto.rejectionReason;
      }
    }

    // Xử lý chuyển đổi trạng thái (Admin duyệt/từ chối hoặc Chủ trọ đăng lại)
    const isPublishing = data.status === ListingStatus.PUBLISHED;
    const now = new Date();
    let statusTransitionData: any = {};
    if (isPublishing) {
      const effectiveDuration = durationDays && durationDays > 0 ? durationDays : 30;
      const expiredAt = new Date(now.getTime() + effectiveDuration * 24 * 60 * 60 * 1000);
      statusTransitionData = {
        status: ListingStatus.PUBLISHED,
        publishedAt: now,
        expiredAt,
        rejectionReason: null, // Xóa lý do từ chối nếu có trước đó
        // Đăng lại hoặc được duyệt là một lần xác nhận phòng còn trống: chu kỳ hỏi tính lại từ đây
        availabilityConfirmedAt: now,
        availabilityAskedAt: null,
      };
      // Nếu là chủ trọ tự đăng lại tin đã ẩn hoặc hết hạn -> reset VIP về NORMAL
      if (role !== UserRole.ADMIN) {
        statusTransitionData.vipTier = 'NORMAL';
        statusTransitionData.priorityLevel = 0;
        statusTransitionData.packageExpiredAt = null;
      }
    } else if (data.status === ListingStatus.REJECTED) {
      statusTransitionData = {
        status: ListingStatus.REJECTED,
        publishedAt: null,
        rejectionReason: dto.rejectionReason || (data as any).rejectionReason || 'Tin đăng chưa đáp ứng tiêu chuẩn kiểm duyệt',
      };
    } else if (data.status === ListingStatus.PENDING) {
      statusTransitionData = {
        status: ListingStatus.PENDING,
        publishedAt: null,
        rejectionReason: null,
      };
    } else if (data.status === ListingStatus.HIDDEN) {
      // Tin bị ẩn bằng tay (chủ trọ hoặc quản trị viên) thì không còn là "ẩn do chưa trả lời câu hỏi còn phòng"
      statusTransitionData = { availabilityAskedAt: null };
    }

    // Kiểm duyệt lại khi chủ trọ thay đổi nội dung của tin đang hiển thị hoặc sắp hiển thị, và khi
    // chủ trọ gửi lại tin đang bị từ chối. Luôn chấm trên nội dung ĐẦY ĐỦ sau chỉnh sửa (giá trị
    // đang lưu + phần vừa sửa), không chỉ trên các trường được gửi lên.
    if (!isAdmin) {
      const contentChanged = hasModeratedContentChange(dto as Record<string, unknown>);
      const resultingStatus = data.status ?? currentListing.status;
      const needsModeration =
        currentListing.status === ListingStatus.REJECTED ||
        (contentChanged && resultingStatus === ListingStatus.PUBLISHED);

      if (needsModeration) {
        let recheckModeration = await this.moderateUpdatedContent(
          currentListing,
          data,
          images,
        );
        if (this.duplicateDetection) {
          const property = currentListing.room?.property;
          const duplicates = await this.duplicateDetection.check({
            id: currentListing.id,
            posterId: currentListing.posterId,
            roomId: currentListing.roomId,
            title: data.title ?? currentListing.title,
            description: data.description ?? currentListing.description ?? '',
            rentalPrice: Number(data.rentalPrice ?? currentListing.rentalPrice),
            area: currentListing.room?.area ?? null,
            latitude: coordinateLat ?? property?.latitude,
            longitude: coordinateLng ?? property?.longitude,
            province: property?.province,
            imageUrls: (images ?? currentListing.images).map((image) => image.imageUrl),
          });
          recheckModeration = applyDuplicateFinding(recheckModeration, duplicates);
        }

        const recheckOutcome = decideModerationOutcome(recheckModeration);
        if (recheckOutcome === 'REJECTED') {
          statusTransitionData = {
            status: ListingStatus.REJECTED,
            publishedAt: null,
            rejectionReason:
              recheckModeration.rejectionReason ||
              recheckModeration.summary ||
              'Nội dung, hình ảnh hoặc video chỉnh sửa vẫn vi phạm tiêu chuẩn cộng đồng do AI phát hiện.',
          };
        } else if (recheckOutcome === 'PENDING') {
          // AI chưa kiểm đủ nội dung mới: gỡ khỏi sàn và chờ quản trị viên duyệt
          statusTransitionData = {
            status: ListingStatus.PENDING,
            publishedAt: null,
            rejectionReason: null,
          };
        } else if (currentListing.status === ListingStatus.REJECTED) {
          statusTransitionData.status = ListingStatus.PUBLISHED;
          statusTransitionData.publishedAt = new Date();
          statusTransitionData.rejectionReason = null;
        }

        (data as any).aiTrustScore = recheckModeration.trustScore;
        (data as any).aiSummary = recheckModeration.summary;
        (data as any).aiFlags = recheckModeration.flags;
      }
    }

    if (data.videoUrl === '') (data as any).videoUrl = null;
    if (data.videoThumbnail === '') (data as any).videoThumbnail = null;

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        // Cập nhật tọa độ GPS vào Property nếu user đã chỉnh sửa vị trí
        if (coordinateLat != null && coordinateLng != null) {
          const listing = await tx.listing.findUnique({
            where: { id },
            select: { room: { select: { propertyId: true } } },
          });
          if (listing?.room?.propertyId) {
            await tx.property.update({
              where: { id: listing.room.propertyId },
              data: { latitude: coordinateLat, longitude: coordinateLng },
            });
          }
        }
        if (images) {
          await tx.listingImage.deleteMany({ where: { listingId: id } });
          await tx.listingImage.createMany({
            data: images.map((image) => ({ ...image, listingId: id })),
          });
        }
        return tx.listing.update({
          where: { id },
          data: {
            ...data,
            ...statusTransitionData,
            availableFrom: availableFrom ? new Date(availableFrom) : undefined,
          } as Prisma.ListingUncheckedUpdateInput,
          include: listingInclude,
        });
      });

      try {
        this.realtimeGateway?.notifyListingUpdated(updated.posterId, {
          id: updated.id,
          listingId: updated.id,
          title: updated.title,
          status: updated.status,
          previousStatus: currentListing?.status,
          posterId: updated.posterId,
          isVerified: updated.isVerified,
          verificationStatus: updated.verificationStatus,
          verificationRejectionReason: updated.verificationRejectionReason,
          rejectionReason: updated.rejectionReason,
        });
      } catch (e: any) {
        this.logger.warn(`Failed to broadcast listing update socket: ${e.message}`);
      }

      // ── Ghi nhận lịch sử kiểm duyệt (Audit Log) nếu có thay đổi trạng thái hoặc thao tác của Admin ──
      const isStatusChanged = updated.status !== currentListing?.status;
      const isVerificationChanged =
        dto.verificationStatus !== undefined || dto.isVerified !== undefined;
      const isAdminModerationAction =
        role === UserRole.ADMIN &&
        (dto.status !== undefined ||
          dto.rejectionReason !== undefined ||
          dto.verificationStatus !== undefined ||
          dto.verificationRejectionReason !== undefined);

      if (isStatusChanged || isVerificationChanged || isAdminModerationAction) {
        let action = 'MODERATE';
        let reason =
          dto.rejectionReason ||
          updated.rejectionReason ||
          dto.verificationRejectionReason ||
          updated.verificationRejectionReason ||
          undefined;

        if (updated.status === ListingStatus.REJECTED || dto.status === ListingStatus.REJECTED) {
          action = 'REJECT';
          reason = reason || 'Từ chối bài đăng do vi phạm quy chuẩn';
        } else if (updated.status === ListingStatus.PUBLISHED || dto.status === ListingStatus.PUBLISHED) {
          action = role === UserRole.ADMIN ? 'APPROVE' : 'AUTO_PUBLISH_AI';
          reason = reason || (role === UserRole.ADMIN ? 'Quản trị viên xuất bản bài đăng' : 'Hệ thống AI tự động kiểm duyệt đạt tiêu chuẩn và xuất bản trực tiếp');
        } else if (updated.status === ListingStatus.HIDDEN || dto.status === ListingStatus.HIDDEN) {
          action = 'HIDE';
          reason = reason || 'Tạm ẩn bài đăng';
        } else if (updated.status === ListingStatus.PENDING || dto.status === ListingStatus.PENDING) {
          action = role === UserRole.ADMIN ? 'RESET_PENDING' : 'AUTO_PENDING_REVIEW';
          reason =
            reason ||
            (role === UserRole.ADMIN
              ? 'Chuyển về chờ duyệt'
              : (updated as any).aiSummary || 'AI chưa kiểm duyệt đầy đủ nội dung chỉnh sửa, chờ quản trị viên duyệt');
        } else if (isVerificationChanged) {
          if (updated.verificationStatus === VerificationStatus.VERIFIED || updated.isVerified) {
            action = 'VERIFY_APPROVE';
            reason = 'Cấp tích xanh xác thực phòng trọ';
          } else if (updated.verificationStatus === VerificationStatus.REJECTED) {
            action = 'VERIFY_REJECT';
            reason = updated.verificationRejectionReason || 'Từ chối hồ sơ xác thực';
          }
        }

        try {
          await (this.prisma as any).listingModerationHistory.create({
            data: {
              listingId: id,
              moderatorId: role === UserRole.ADMIN ? userId : null,
              action,
              oldStatus: currentListing?.status,
              newStatus: updated.status,
              reason: reason || 'Kiểm duyệt bài đăng',
              aiTrustScore: (updated as any).aiTrustScore ?? null,
              aiFlags: (updated as any).aiFlags ?? [],
            },
          });
        } catch (logErr: any) {
          this.logger.warn(`Failed to record moderation history: ${logErr.message}`);
        }
      }

      return updated;
    } catch (error) {
      rethrowPrismaError(error, 'Listing');
    }
  }

  async remove(id: string, userId: string, role: UserRole) {
    await this.assertOwner(id, userId, role);

    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: { id: true, status: true, title: true },
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');

    // Quy định kiểm duyệt: Chỉ cho phép xóa các tin bị từ chối hoặc chưa được đăng lên sàn (REJECTED, PENDING, DRAFT)
    if (role === UserRole.ADMIN) {
      const allowedAdminStatuses: ListingStatus[] = [
        ListingStatus.REJECTED,
        ListingStatus.PENDING,
        ListingStatus.DRAFT,
      ];
      if (!allowedAdminStatuses.includes(listing.status)) {
        throw new BadRequestException(
          'Chỉ cho phép xóa các tin bị từ chối hoặc chưa được đăng lên sàn (Chờ duyệt, Bản nháp). Tin đang hiển thị hoặc đã từng xuất bản không thể xóa.',
        );
      }
    } else {
      const deletableStatuses: ListingStatus[] = [
        ListingStatus.HIDDEN,
        ListingStatus.EXPIRED,
        ListingStatus.REJECTED,
        ListingStatus.DRAFT,
      ];
      if (!deletableStatuses.includes(listing.status)) {
        throw new BadRequestException(
          'Chỉ có thể xóa tin đã hạ, hết hạn hoặc bị từ chối. Vui lòng hạ tin trước khi xóa.',
        );
      }
    }

    try {
      await this.prisma.listing.delete({ where: { id } });
      return { id, message: 'Xóa tin đăng thành công' };
    } catch (error) {
      rethrowPrismaError(error, 'Listing');
    }
  }

  /**
   * Lấy toàn bộ lịch sử kiểm duyệt (Audit log) của tin đăng dành cho Admin
   */
  async getModerationHistory(listingId: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        title: true,
        status: true,
        aiTrustScore: true,
        aiSummary: true,
        aiFlags: true,
        rejectionReason: true,
        createdAt: true,
        publishedAt: true,
      },
    });
    if (!listing) {
      throw new NotFoundException('Tin đăng không tồn tại');
    }

    let histories = await (this.prisma as any).listingModerationHistory.findMany({
      where: { listingId },
      include: {
        moderator: {
          select: { id: true, fullName: true, email: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Tự động tạo bản ghi lịch sử ban đầu nếu tin chưa có lịch sử (tin tạo từ trước hoặc tin mẫu)
    if (histories.length === 0) {
      let initAction = 'SUBMIT_PENDING';
      let initReason = listing.aiSummary || 'Tạo tin đăng và hoàn thành kiểm duyệt AI ban đầu';

      if (listing.status === ListingStatus.REJECTED) {
        initAction = 'REJECT';
        initReason = listing.rejectionReason || 'Tin đăng bị từ chối do vi phạm quy chuẩn';
      } else if (listing.status === ListingStatus.PUBLISHED) {
        initAction = 'APPROVE';
        initReason = 'Bài đăng đã được duyệt và đang hiển thị';
      } else if (listing.status === ListingStatus.HIDDEN) {
        initAction = 'HIDE';
        initReason = 'Bài đăng đã tạm ẩn';
      }

      try {
        const createdInitial = await (this.prisma as any).listingModerationHistory.create({
          data: {
            listingId,
            moderatorId: null,
            action: initAction,
            oldStatus: null,
            newStatus: listing.status,
            reason: initReason,
            aiTrustScore: listing.aiTrustScore ?? null,
            aiFlags: listing.aiFlags ?? [],
            createdAt: listing.createdAt,
          },
          include: {
            moderator: {
              select: { id: true, fullName: true, email: true, role: true },
            },
          },
        });
        histories = [createdInitial];
      } catch (err: any) {
        this.logger.warn(`Failed to backfill moderation history for ${listingId}: ${err.message}`);
      }
    }

    return {
      listing,
      histories,
    };
  }

  // ══════════════════════════════════════════════════
  //  VIP UPGRADE — Wallet-based tier upgrade
  // ══════════════════════════════════════════════════

  /** Map tier → numeric priority level */
  private static readonly TIER_PRIORITY: Record<ListingPackageTier, number> = {
    [ListingPackageTier.NORMAL]: 0,
    [ListingPackageTier.VIP_SILVER]: 1,
    [ListingPackageTier.VIP_GOLD]: 2,
    [ListingPackageTier.VIP_DIAMOND]: 3,
  };

  /** All tiers ordered from low to high */
  private static readonly TIER_ORDER: ListingPackageTier[] = [
    ListingPackageTier.NORMAL,
    ListingPackageTier.VIP_SILVER,
    ListingPackageTier.VIP_GOLD,
    ListingPackageTier.VIP_DIAMOND,
  ];

  /**
   * Nâng cấp VIP cho tin đăng — trừ tiền ví trực tiếp
   */
  async upgradeListing(listingId: string, userId: string, dto: UpgradeListingDto) {
    // 1. Validate listing ownership & status
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        posterId: true,
        status: true,
        vipTier: true,
        priorityLevel: true,
        title: true,
        packageExpiredAt: true,
        expiredAt: true,
      },
    });
    if (!listing) throw new NotFoundException('Tin đăng không tồn tại');
    if (listing.posterId !== userId) throw new ForbiddenException('Bạn không sở hữu tin đăng này');
    if (listing.status !== ListingStatus.PUBLISHED) {
      throw new BadRequestException('Chỉ có thể nâng cấp VIP hoặc gia hạn cho tin đang hiển thị (PUBLISHED)');
    }

    // 2. Validate target tier is equal or higher than current (allows same tier renewal)
    const currentPriority = ListingsService.TIER_PRIORITY[listing.vipTier];
    const targetPriority = ListingsService.TIER_PRIORITY[dto.targetTier];

    if (dto.targetTier === ListingPackageTier.NORMAL) {
      throw new BadRequestException('Không thể nâng cấp lên hạng NORMAL');
    }
    if (targetPriority < currentPriority) {
      throw new BadRequestException(
        `Hạng VIP mới (${dto.targetTier}) không được thấp hơn hạng hiện tại (${listing.vipTier})`,
      );
    }

    // 3. Find the ListingPackage for the target tier
    const listingPackage = await this.prisma.listingPackage.findFirst({
      where: { tier: dto.targetTier, status: 'ACTIVE' },
    });
    if (!listingPackage) {
      throw new NotFoundException(`Không tìm thấy gói VIP cho hạng ${dto.targetTier}`);
    }

    // 4. Server-authoritative price calculation with LISTING_DISCOUNT + voucher
    const dailyPrice = Number(listingPackage.dailyPrice);
    const baseAmount = Math.round(dailyPrice * dto.durationDays);

    const entitlement = await this.entitlementService.getActiveEntitlement(userId);

    // Pre-tx voucher validation or free quota check
    let voucherPrecheck = 0;
    let isFreeQuota = false;
    if (dto.voucherCode === 'FREE_VIP_QUOTA') {
      if (!entitlement || entitlement.freeActivationsRemaining <= 0) {
        throw new BadRequestException('Bạn đã sử dụng hết số lượt kích hoạt VIP miễn phí trong gói hội viên.');
      }
      const requestedPriority = ListingsService.TIER_PRIORITY[dto.targetTier];
      const allowedPriority = entitlement.allowedTier ? ListingsService.TIER_PRIORITY[entitlement.allowedTier] : -1;
      if (requestedPriority > allowedPriority) {
        throw new BadRequestException(`Gói hội viên của bạn chỉ hỗ trợ kích hoạt tối đa hạng ${entitlement.allowedTier}`);
      }
      isFreeQuota = true;
    } else if (dto.voucherCode) {
      voucherPrecheck = await this.entitlementService.validateVoucher(dto.voucherCode, userId);
    }

    const calc = isFreeQuota
      ? { baseAmount, discountPercent: 100, discountAmount: baseAmount, voucherAmount: 0, finalAmount: 0 }
      : this.entitlementService.calculatePrice(baseAmount, entitlement, voucherPrecheck);
    const totalPrice = calc.finalAmount;

    // 5. Verify wallet balance
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Ví người dùng không tồn tại');
    if (wallet.status !== WalletStatus.ACTIVE) {
      throw new BadRequestException('Ví của bạn đang bị khóa, không thể thực hiện giao dịch');
    }
    if (Number(wallet.balance) < totalPrice) {
      throw new BadRequestException(
        `Số dư ví không đủ. Cần ${totalPrice.toLocaleString('vi-VN')} đ, hiện có ${Number(wallet.balance).toLocaleString('vi-VN')} đ`,
      );
    }

    // 6. Execute everything in a single transaction
    const now = new Date();
    // Nếu gia hạn cùng gói hoặc gói cũ còn hạn, cộng dồn tiếp số ngày vào mốc hết hạn
    const basePackageExpiredAt = listing.packageExpiredAt && new Date(listing.packageExpiredAt) > now
      ? new Date(listing.packageExpiredAt)
      : now;
    const packageExpiredAt = new Date(basePackageExpiredAt.getTime() + dto.durationDays * 24 * 60 * 60 * 1000);

    const baseListingExpiredAt = listing.expiredAt && new Date(listing.expiredAt) > now
      ? new Date(listing.expiredAt)
      : now;
    const listingExpiredAt = new Date(baseListingExpiredAt.getTime() + dto.durationDays * 24 * 60 * 60 * 1000);

    // Generate unique reference code & order code
    const timestampSuffix = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    const orderCodeNum = Number(`${timestampSuffix}${randomSuffix}`);
    const referenceCode = `VIP-${orderCodeNum}`;

    const result = await this.prisma.$transaction(async (tx) => {
      // 6a. Deduct wallet balance (atomic conditional)
      if (totalPrice > 0) {
        const debit = await tx.wallet.updateMany({
          where: { id: wallet.id, status: WalletStatus.ACTIVE, balance: { gte: totalPrice } },
          data: { balance: { decrement: totalPrice } },
        });
        if (debit.count !== 1)
          throw new BadRequestException('Số dư ví không đủ hoặc ví bị khóa');
      }

      // 6b. Create ListingPackagePurchase
      const purchase = await tx.listingPackagePurchase.create({
        data: {
          listingId,
          listingPackageId: listingPackage.id,
          daysCount: dto.durationDays,
          pricePaid: totalPrice,
          startedAt: now,
          expiredAt: packageExpiredAt,
          status: 'ACTIVE',
        },
      });

      // 6c. Create Transaction record
      const transaction = await tx.transaction.create({
        data: {
          walletId: wallet.id,
          amount: totalPrice,
          type: TransactionType.LISTING_PACKAGE_PAYMENT,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.QR_PAYMENT,
          referenceCode,
          orderCode: BigInt(orderCodeNum),
          completedAt: now,
          listingPackagePurchaseId: purchase.id,
        },
      });

      // 6d. Update Listing tier & priority
      const updatedListing = await tx.listing.update({
        where: { id: listingId },
        data: {
          vipTier: dto.targetTier,
          priorityLevel: targetPriority,
          packageExpiredAt,
          expiredAt: listingExpiredAt,
        },
        include: listingInclude,
      });

      // 6e. Consume voucher or free quota atomically after debit succeeded
      if (isFreeQuota && entitlement) {
        const quotaConsumed = await this.entitlementService.tryConsumeQuotaActivation(
          entitlement.subscriptionId, dto.targetTier, entitlement, tx as any,
        );
        if (!quotaConsumed) {
          throw new BadRequestException('Không thể sử dụng lượt VIP miễn phí (đã hết lượt hoặc không hợp lệ).');
        }
      } else if (dto.voucherCode && voucherPrecheck > 0) {
        await this.entitlementService.consumeVoucher(
          tx as any, dto.voucherCode, userId, purchase.id,
        );
      }

      return { listing: updatedListing, transaction, purchase };
    });

    // Get updated wallet balance
    const updatedWallet = await this.prisma.wallet.findUnique({ where: { id: wallet.id } });

    this.logger.log(
      `✅ VIP Upgrade: Listing "${listing.title}" → ${dto.targetTier} (${dto.durationDays} days, -${totalPrice} VNĐ)`,
    );

    return {
      listing: result.listing,
      transaction: {
        id: result.transaction.id,
        referenceCode: result.transaction.referenceCode,
        amount: Number(result.transaction.amount),
        orderCode: orderCodeNum.toString(),
      },
      purchase: {
        id: result.purchase.id,
        daysCount: result.purchase.daysCount,
        pricePaid: Number(result.purchase.pricePaid),
        startedAt: result.purchase.startedAt,
        expiredAt: result.purchase.expiredAt,
      },
      pricing: {
        baseAmount: calc.baseAmount,
        discountPercent: calc.discountPercent,
        discountAmount: calc.discountAmount,
        voucherAmount: calc.voucherAmount,
        finalAmount: calc.finalAmount,
      },
      wallet: {
        newBalance: Number(updatedWallet?.balance || 0),
      },
    };
  }

  /**
   * Lấy danh sách hạng VIP có thể nâng cấp cho listing
   * Nếu đã VIP_DIAMOND → trả mảng rỗng
   */
  async getUpgradeOptions(listingId: string, userId: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, posterId: true, vipTier: true },
    });
    if (!listing) throw new NotFoundException('Tin đăng không tồn tại');
    if (listing.posterId !== userId) throw new ForbiddenException('Bạn không sở hữu tin đăng này');

    const currentPriority = ListingsService.TIER_PRIORITY[listing.vipTier];

    // Filter tiers higher than or equal to current (allows same-tier renewal)
    const availableTiers = ListingsService.TIER_ORDER.filter(
      (tier) => ListingsService.TIER_PRIORITY[tier] >= currentPriority && tier !== 'NORMAL',
    );

    if (availableTiers.length === 0) {
      return { currentTier: listing.vipTier, options: [] };
    }

    // Get pricing from DB
    const packages = await this.prisma.listingPackage.findMany({
      where: { tier: { in: availableTiers }, status: 'ACTIVE' },
      orderBy: { priorityLevel: 'asc' },
    });

    const options = availableTiers.map((tier) => {
      const pkg = packages.find((p) => p.tier === tier);
      return {
        tier,
        priorityLevel: ListingsService.TIER_PRIORITY[tier],
        name: pkg?.name || tier,
        dailyPrice: pkg ? Number(pkg.dailyPrice) : 0,
        description: pkg?.description || '',
        packageId: pkg?.id || null,
      };
    });

    return { currentTier: listing.vipTier, options };
  }

  async requestVerification(id: string, userId: string, dto: RequestVerificationDto) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: { poster: true },
    });
    if (!listing) {
      throw new NotFoundException('Tin đăng không tồn tại');
    }
    if (listing.posterId !== userId) {
      throw new ForbiddenException('Bạn không có quyền gửi hồ sơ xác minh cho tin đăng này');
    }
    if (listing.isVerified || listing.verificationStatus === VerificationStatus.VERIFIED) {
      throw new BadRequestException('Tin đăng này đã được cấp tích xanh xác thực chính chủ');
    }

    const updated = await this.prisma.listing.update({
      where: { id },
      data: {
        verificationStatus: VerificationStatus.PENDING,
        verificationNote: dto.note.trim(),
        verificationSubmittedAt: new Date(),
        verificationRejectionReason: null,
      },
      include: listingInclude,
    });

    try {
      this.realtimeGateway?.notifyVerificationRequested({
        listingId: id,
        listingTitle: listing.title,
        posterId: listing.posterId,
        posterName: listing.poster?.fullName,
        note: dto.note.trim(),
        submittedAt: new Date().toISOString(),
      });
    } catch (e: any) {
      this.logger.warn(`Failed to broadcast verification request socket: ${e.message}`);
    }

    return updated;
  }

  private validateCoverImages(images?: { isCover?: boolean; imageUrl?: string }[]) {
    if (!images) return;
    if (images.filter((image) => image.isCover).length > 1)
      throw new BadRequestException('Chỉ được phép chọn duy nhất 1 ảnh làm ảnh đại diện');
    for (const image of images) {
      if (image.imageUrl && image.imageUrl.startsWith('blob:')) {
        throw new BadRequestException(
          'Hình ảnh chưa được tải lên hệ thống hoàn tất. Vui lòng chờ ảnh tải xong và thử lại.',
        );
      }
    }
  }

  /**
   * Tin đang HIDDEN do kiểm duyệt (quản trị viên ẩn hoặc khiếu nại được chấp thuận) chứ không phải
   * do chủ trọ tự ẩn. Hai dấu hiệu: tin ẩn có kèm lý do (chủ trọ tự ẩn không ghi lý do), hoặc lần
   * ẩn gần nhất trong lịch sử kiểm duyệt do một quản trị viên thực hiện.
   */
  private async isHiddenByModeration(listing: {
    id: string;
    status: ListingStatus;
    rejectionReason: string | null;
  }): Promise<boolean> {
    if (listing.status !== ListingStatus.HIDDEN) return false;
    if (listing.rejectionReason) return true;
    const lastHide = await (this.prisma as any).listingModerationHistory.findFirst({
      where: { listingId: listing.id, newStatus: ListingStatus.HIDDEN },
      orderBy: { createdAt: 'desc' },
      select: { moderatorId: true },
    });
    return Boolean(lastHide?.moderatorId);
  }

  /**
   * Chạy kiểm duyệt trên nội dung đầy đủ của tin sau khi áp dụng phần chỉnh sửa. Nếu dịch vụ kiểm
   * duyệt không chạy được thì trả về kết quả "chưa kiểm được": tin vào hàng chờ quản trị viên
   * (fail closed) thay vì lên sàn khi chưa kiểm, và phần chỉnh sửa của chủ trọ vẫn được lưu.
   */
  private async moderateUpdatedContent(
    current: {
      title: string;
      description: string | null;
      rentalPrice: Prisma.Decimal | number;
      deposit: Prisma.Decimal | number | null;
      videoUrl: string | null;
      images: { imageUrl: string }[];
    },
    patch: Partial<UpdateListingDto>,
    patchImages: { imageUrl: string }[] | undefined,
  ): Promise<ModerationResult> {
    if (!this.aiModerationService) return UNAVAILABLE_MODERATION_RESULT;
    const videoUrl =
      patch.videoUrl !== undefined ? patch.videoUrl : (current.videoUrl ?? undefined);
    try {
      return await this.aiModerationService.moderateListing({
        title: patch.title ?? current.title,
        description: patch.description ?? current.description ?? '',
        rentalPrice: Number(patch.rentalPrice ?? current.rentalPrice),
        deposit: Number(patch.deposit ?? current.deposit ?? 0),
        images: patchImages ?? current.images,
        videoUrl: videoUrl || undefined,
      });
    } catch (err: any) {
      this.logger.error(`AI moderation failed while updating a listing: ${err?.message}`);
      return UNAVAILABLE_MODERATION_RESULT;
    }
  }

  private async assertOwner(id: string, userId: string, role: UserRole) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: { posterId: true },
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');
    if (listing.posterId !== userId && role !== UserRole.ADMIN)
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa tin đăng này');
  }

  private buildOrderBy(
    sortBy?: string,
  ): Prisma.ListingOrderByWithRelationInput[] {
    switch (sortBy) {
      case 'price_asc':
        return [
          { priorityLevel: 'desc' },
          { rentalPrice: 'asc' },
          { isVerified: 'desc' },
          { lastRepostedAt: { sort: 'desc', nulls: 'last' } },
          { publishedAt: 'desc' },
        ];
      case 'price_desc':
        return [
          { priorityLevel: 'desc' },
          { rentalPrice: 'desc' },
          { isVerified: 'desc' },
          { lastRepostedAt: { sort: 'desc', nulls: 'last' } },
          { publishedAt: 'desc' },
        ];
      case 'area_asc':
        return [
          { priorityLevel: 'desc' },
          { room: { area: 'asc' } },
          { isVerified: 'desc' },
          { lastRepostedAt: { sort: 'desc', nulls: 'last' } },
          { publishedAt: 'desc' },
        ];
      case 'area_desc':
        return [
          { priorityLevel: 'desc' },
          { room: { area: 'desc' } },
          { isVerified: 'desc' },
          { lastRepostedAt: { sort: 'desc', nulls: 'last' } },
          { publishedAt: 'desc' },
        ];
      case 'newest':
      default:
        return [
          { priorityLevel: 'desc' },
          { isVerified: 'desc' },
          { lastRepostedAt: { sort: 'desc', nulls: 'last' } },
          { publishedAt: 'desc' },
        ];
    }
  }

  /**
   * Lazily sweep expired listings: transition expired listings to EXPIRED status.
   * Ensures that expired listings (both normal and VIP) are automatically hidden from public search.
   */
  private async syncExpiredListings(): Promise<void> {
    // Tìm kiếm công khai chỉ kích hoạt vòng đời tối đa một lần mỗi LIFECYCLE_MIN_INTERVAL_MS,
    // để không chạy câu lệnh cập nhật ở mọi lượt tìm kiếm. Tác vụ định kỳ mới là nguồn chính.
    if (Date.now() - this.lastLifecycleRunAt < LIFECYCLE_MIN_INTERVAL_MS) return;
    try {
      await this.runListingLifecycle();
    } catch (err: any) {
      this.logger.warn(`Failed to run listing lifecycle: ${err?.message || err}`);
    }
  }

  private lastLifecycleRunAt = 0;

  /**
   * Vòng đời tin đăng theo thời gian, chạy theo đúng thứ tự sau (an toàn khi chạy lặp lại hoặc
   * chạy đồng thời vì mọi bước đều là cập nhật có điều kiện):
   *   1. Gói VIP hết hạn  -> tin trở về hạng thường (vẫn hiển thị nếu tin còn hạn), gói mua -> EXPIRED.
   *   2. Tin hết hạn có bật tự động đăng lại -> gia hạn thêm đúng thời hạn gốc.
   *   3. Tin hết hạn còn lại -> EXPIRED.
   * Bước 2 phải chạy trước bước 3, nếu không tin bật tự động đăng lại sẽ bị chuyển EXPIRED trước
   * khi kịp gia hạn.
   */
  async runListingLifecycle(
    now: Date = new Date(),
  ): Promise<{ vipDowngraded: number; reposted: number; expired: number }> {
    this.lastLifecycleRunAt = Date.now();

    // 1. Gói VIP hết hạn
    const downgraded = await this.prisma.listing.updateMany({
      where: {
        vipTier: { not: ListingPackageTier.NORMAL },
        packageExpiredAt: { lte: now },
      },
      data: {
        vipTier: ListingPackageTier.NORMAL,
        priorityLevel: 0,
        packageExpiredAt: null,
      },
    });
    await this.prisma.listingPackagePurchase.updateMany({
      where: { status: 'ACTIVE', expiredAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });

    // 2. Tự động đăng lại
    const dueForRepost = await this.prisma.listing.findMany({
      where: {
        autoRepostEnabled: true,
        status: ListingStatus.PUBLISHED,
        expiredAt: { lte: now },
      },
      select: { id: true, title: true, publishedAt: true, expiredAt: true },
    });

    let reposted = 0;
    for (const listing of dueForRepost) {
      const durationDays = resolveRepostDurationDays(listing.publishedAt, listing.expiredAt);
      const newExpiredAt = new Date(now.getTime() + durationDays * DAY_MS);
      // So khớp lại expiredAt đã đọc: nếu một tiến trình khác vừa gia hạn tin này thì bỏ qua
      const claimed = await this.prisma.listing.updateMany({
        where: {
          id: listing.id,
          status: ListingStatus.PUBLISHED,
          autoRepostEnabled: true,
          expiredAt: listing.expiredAt,
        },
        data: { publishedAt: now, expiredAt: newExpiredAt, lastRepostedAt: now },
      });
      if (claimed.count === 1) {
        reposted++;
        this.logger.log(
          `♻️ Auto-reposted: "${listing.title}" (${listing.id}) — extended ${durationDays} days until ${newExpiredAt.toISOString()}`,
        );
      }
    }

    // 3. Hết hạn
    const expired = await this.prisma.listing.updateMany({
      where: { status: ListingStatus.PUBLISHED, expiredAt: { lt: now } },
      data: { status: ListingStatus.EXPIRED },
    });

    return { vipDowngraded: downgraded.count, reposted, expired: expired.count };
  }

  /**
   * Toggle tự động đăng lại cho listing (ON/OFF).
   * Khi bật: hệ thống tự gia hạn tin khi hết hạn, dựa theo thời hạn gốc (publishedAt → expiredAt).
   */
  async updateAutoRepost(
    listingId: string,
    userId: string,
    enabled: boolean,
  ) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, posterId: true, status: true, title: true, expiredAt: true },
    });

    if (!listing) {
      throw new NotFoundException('Không tìm thấy tin đăng');
    }
    if (listing.posterId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa tin đăng này');
    }
    if (listing.status !== ListingStatus.PUBLISHED) {
      throw new BadRequestException(
        'Chỉ tin đang hiển thị mới có thể bật tự động đăng lại',
      );
    }

    // Chỉ đổi công tắc. lastRepostedAt là mốc của lần đăng lại hoặc đẩy tin thật sự: nếu bật công tắc cũng
    // ghi mốc này thì bật/tắt liên tục thành đẩy tin miễn phí, còn tắt công tắc sẽ xóa mốc của lượt đẩy đã trả tiền.
    const updated = await this.prisma.listing.update({
      where: { id: listingId },
      data: { autoRepostEnabled: enabled },
    });

    this.logger.log(
      `🔄 Auto-repost ${enabled ? 'ENABLED' : 'DISABLED'} for listing "${listing.title}" (${listingId})`,
    );

    return {
      id: updated.id,
      autoRepostEnabled: updated.autoRepostEnabled,
      lastRepostedAt: updated.lastRepostedAt,
      expiredAt: listing.expiredAt,
    };
  }

  /**
   * Lấy thông tin lượt đẩy tin (Spotlight 60 phút) của người dùng:
   * Số lượt miễn phí trong ngày, số lượt đã dùng, số lượt còn lại, số dư ví.
   */
  async getBoostQuota(userId: string, db: Prisma.TransactionClient = this.prisma) {
    // 1. Kiểm tra gói hội viên đang hoạt động của người dùng
    const activeSub = await db.subscription.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
        endAt: { gt: new Date() },
      },
      include: {
        membershipPackage: {
          include: { benefits: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const isMember = Boolean(activeSub?.membershipPackage);
    let freeBoostsLimit = 0; // Tài khoản thường (không phải hội viên): 0 lượt miễn phí
    const quotaPeriod: 'package' = 'package';

    if (activeSub?.membershipPackage) {
      const pkgName = activeSub.membershipPackage.name.toLowerCase();
      if (pkgName.includes('kim cương') || pkgName.includes('diamond')) {
        freeBoostsLimit = 5; // Hội viên Kim Cương: 5 lượt đẩy tin Spotlight (theo gói)
      } else if (pkgName.includes('vàng') || pkgName.includes('gold') || pkgName.includes('pro')) {
        freeBoostsLimit = 2; // Hội viên VIP Pro / Vàng: 2 lượt đẩy tin Spotlight (theo gói)
      } else if (pkgName.includes('bạc') || pkgName.includes('silver')) {
        freeBoostsLimit = 1; // Hội viên Bạc / Cơ bản: 1 lượt đẩy tin Spotlight (theo gói)
      } else {
        freeBoostsLimit = 1;
      }
    }

    // 2. Đếm số lượt miễn phí đã dùng trong chu kỳ gói hội viên hiện tại
    const subStart = activeSub?.startAt || activeSub?.createdAt || new Date(0);
    const freeBoostsUsed = await db.listingBoostHistory.count({
      where: {
        userId,
        isFree: true,
        createdAt: { gte: subStart },
      },
    });

    const freeBoostsRemaining = Math.max(0, freeBoostsLimit - freeBoostsUsed);

    // 3. Lấy số dư ví hiện tại
    const wallet = await db.wallet.findUnique({
      where: { userId },
      select: { balance: true, status: true },
    });

    const STANDARD_PRICE = BOOST_STANDARD_PRICE;

    return {
      freeBoostsLimit,
      freeBoostsUsedToday: freeBoostsUsed, // Giữ tương thích ngược
      freeBoostsUsed,
      freeBoostsRemaining,
      walletBalance: Number(wallet?.balance || 0),
      standardPrice: STANDARD_PRICE,
      durationMinutes: BOOST_DURATION_MINUTES,
      quotaPeriod,
      isMember,
    };
  }

  /**
   * Kích hoạt Cơ chế 1: "Spotlight Boost 60 Phút" (Listing Boost / Refresh)
   * - Cập nhật publishedAt = now & lastRepostedAt = now (nhảy lên đầu nhóm cùng cấp)
   * - Cập nhật spotlightExpiresAt = now + 60 phút (viền phát sáng nổi bật + badge đếm ngược)
   * - Ưu tiên trừ lượt miễn phí trong chu kỳ, nếu hết trừ 5.000 VNĐ vào số dư ví
   */
  async boostListing(listingId: string, userId: string, voucherCode?: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        title: true,
        posterId: true,
        status: true,
        spotlightExpiresAt: true,
        boostCount: true,
        publishedAt: true,
      },
    });

    if (!listing) {
      throw new NotFoundException('Không tìm thấy tin đăng yêu cầu');
    }

    if (listing.posterId !== userId) {
      throw new ForbiddenException('Bạn không có quyền thực hiện đẩy tin đăng này');
    }

    if (listing.status !== ListingStatus.PUBLISHED) {
      throw new BadRequestException('Chỉ có thể đẩy những bài đăng đang trong trạng thái hiển thị (PUBLISHED)');
    }

    const now = new Date();

    // Toàn bộ việc xét lượt miễn phí, tính giá, trừ ví, dùng voucher và ghi lịch sử nằm trong MỘT
    // transaction. Khóa dòng ví của người dùng ngay từ đầu để các yêu cầu đẩy tin đồng thời của cùng
    // một người được xử lý lần lượt: không thể dùng trùng một lượt miễn phí hay trừ ví quá số dư.
    const result = await this.prisma.$transaction(async (tx) => {
      const lockedWallets = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE
      `;
      const walletId = lockedWallets[0]?.id;

      const quota = await this.getBoostQuota(userId, tx);
      const isFree = quota.freeBoostsRemaining > 0;
      let finalPrice = 0;
      let voucherIdToConsume: string | null = null;

      if (!isFree) {
        let discount = 0;
        if (voucherCode) {
          const voucher = await tx.membershipVoucher.findFirst({
            where: {
              id: voucherCode,
              userId,
              status: VoucherStatus.ACTIVE,
              expiresAt: { gt: now },
            },
          });
          if (voucher) {
            discount = Math.min(BOOST_STANDARD_PRICE, Number(voucher.amount));
            voucherIdToConsume = voucher.id;
          }
        }
        finalPrice = Math.max(0, BOOST_STANDARD_PRICE - discount);
      }

      // A. Trừ ví có điều kiện (ví đang hoạt động và còn đủ số dư) khi có tính phí
      if (finalPrice > 0) {
        if (!walletId) throw new BadRequestException('Không tìm thấy ví người dùng');
        const debit = await tx.wallet.updateMany({
          where: {
            id: walletId,
            status: WalletStatus.ACTIVE,
            balance: { gte: finalPrice },
          },
          data: { balance: { decrement: finalPrice } },
        });
        if (debit.count !== 1) {
          throw new BadRequestException(
            `Số dư ví Trọ Mate không đủ hoặc ví đang bị khóa (cần ${finalPrice.toLocaleString('vi-VN')} đ). Vui lòng nạp thêm tiền vào ví để tiếp tục đẩy tin.`,
          );
        }

        await tx.transaction.create({
          data: {
            walletId,
            amount: finalPrice,
            type: TransactionType.LISTING_PACKAGE_PAYMENT,
            status: TransactionStatus.COMPLETED,
            paymentMethod: PaymentMethod.QR_PAYMENT,
            referenceCode: `BOOST-${randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`,
            completedAt: now,
          },
        });
      }

      // B. Voucher chỉ bị dùng khi thật sự được áp vào một lượt đẩy tin có tính phí
      if (voucherIdToConsume) {
        const consumed = await tx.membershipVoucher.updateMany({
          where: { id: voucherIdToConsume, userId, status: VoucherStatus.ACTIVE },
          data: { status: VoucherStatus.USED, usedAt: now },
        });
        if (consumed.count !== 1) {
          throw new BadRequestException('Voucher vừa được sử dụng ở giao dịch khác. Vui lòng thử lại.');
        }
      }

      // C. Cập nhật bài đăng: đưa lên đầu (lastRepostedAt) + Spotlight, chỉ khi tin vẫn đang hiển thị.
      //    Không ghi đè publishedAt: mốc này dùng để tính thời hạn gốc khi tự động đăng lại.
      const current = await tx.listing.findUnique({
        where: { id: listingId },
        select: { spotlightExpiresAt: true },
      });
      const spotlightBase =
        current?.spotlightExpiresAt && current.spotlightExpiresAt.getTime() > now.getTime()
          ? current.spotlightExpiresAt.getTime()
          : now.getTime();
      const spotlightExpiresAt = new Date(spotlightBase + BOOST_DURATION_MINUTES * 60 * 1000);

      const boosted = await tx.listing.updateMany({
        where: { id: listingId, posterId: userId, status: ListingStatus.PUBLISHED },
        data: {
          lastRepostedAt: now,
          spotlightExpiresAt,
          boostCount: { increment: 1 },
        },
      });
      if (boosted.count !== 1) {
        throw new BadRequestException('Chỉ có thể đẩy những bài đăng đang trong trạng thái hiển thị (PUBLISHED)');
      }

      // D. Ghi nhận lịch sử đẩy tin
      await tx.listingBoostHistory.create({
        data: {
          listingId,
          userId,
          durationMinutes: BOOST_DURATION_MINUTES,
          cost: finalPrice,
          isFree,
        },
      });

      // E. Gửi thông báo In-App
      await tx.notification.create({
        data: {
          userId,
          type: NotificationType.LISTING,
          channel: NotificationChannel.IN_APP,
          title: 'Đẩy tin Spotlight thành công ⚡',
          content: `Tin đăng "${listing.title}" đã kích hoạt Spotlight 60 phút thành công và được đưa lên đầu trang tìm kiếm.`,
        },
      });

      const updatedListing = await tx.listing.findUniqueOrThrow({ where: { id: listingId } });
      return { updatedListing, isFree, finalPrice, spotlightExpiresAt };
    });

    const { isFree, finalPrice } = result;
    const newSpotlightExpiresAt = result.spotlightExpiresAt;

    const remainingSeconds = Math.max(
      0,
      Math.floor((newSpotlightExpiresAt.getTime() - Date.now()) / 1000),
    );

    this.logger.log(
      `⚡ Listing boosted: id=${listingId} user=${userId} isFree=${isFree} cost=${finalPrice} expiresAt=${newSpotlightExpiresAt.toISOString()}`,
    );

    // Phát sự kiện realtime thông báo Bảng xếp hạng Đẩy tin thay đổi
    try {
      this.realtimeGateway?.notifyLeaderboardUpdated({
        listingId,
        userId,
        boostedAt: now.toISOString(),
      });
    } catch (err: any) {
      this.logger.warn(`Could not emit boost leaderboard update: ${err.message}`);
    }

    return {
      success: true,
      message: isFree
        ? 'Đã sử dụng lượt đẩy tin miễn phí thành công! Tin của bạn đang được nổi bật Spotlight trong 60 phút.'
        : `Đẩy tin Spotlight thành công! Chi phí: ${finalPrice.toLocaleString('vi-VN')} đ (đã trừ từ ví Trọ Mate).`,
      listingId,
      spotlightExpiresAt: newSpotlightExpiresAt.toISOString(),
      remainingSeconds,
      boostCount: result.updatedListing.boostCount,
      isFree,
      cost: finalPrice,
    };
  }

  /**
   * Lấy Bảng xếp hạng các tin đang được Đẩy tin Spotlight realtime
   * Sắp xếp theo thứ tự ưu tiên hiển thị: Top 1, Top 2, Top 3...
   */
  async getBoostLeaderboard(currentUserId?: string) {
    const now = new Date();
    const boostedListings = await this.prisma.listing.findMany({
      where: {
        status: ListingStatus.PUBLISHED,
        spotlightExpiresAt: { gt: now },
      },
      include: {
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        room: {
          select: {
            area: true,
            property: {
              select: {
                district: true,
                province: true,
                address: true,
              },
            },
          },
        },
        poster: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: [
        { priorityLevel: 'desc' },
        { lastRepostedAt: { sort: 'desc', nulls: 'last' } },
        { publishedAt: 'desc' },
      ],
      take: 50,
    });

    const items = boostedListings.map((listing, index) => {
      const remainingSeconds = Math.max(
        0,
        Math.floor((new Date(listing.spotlightExpiresAt!).getTime() - Date.now()) / 1000),
      );
      return {
        rank: index + 1,
        id: listing.id,
        title: listing.title,
        slug: (listing as any).slug || listing.id,
        rentalPrice: Number(listing.rentalPrice || 0),
        area: Number(listing.room?.area || 0),
        district: listing.room?.property?.district || '',
        province: listing.room?.property?.province || '',
        address: listing.room?.property?.address || '',
        thumbnail: listing.images[0]?.imageUrl || null,
        posterId: listing.posterId,
        posterName: listing.poster?.fullName || 'Chủ trọ',
        posterAvatar: listing.poster?.avatarUrl || null,
        vipTier: listing.vipTier,
        priorityLevel: listing.priorityLevel,
        spotlightExpiresAt: listing.spotlightExpiresAt?.toISOString(),
        remainingSeconds,
        lastRepostedAt: (listing.lastRepostedAt || listing.publishedAt || listing.createdAt).toISOString(),
        boostCount: listing.boostCount,
        isMine: currentUserId ? listing.posterId === currentUserId : false,
      };
    });

    return {
      total: items.length,
      top1ListingId: items.length > 0 ? items[0].id : null,
      updatedAt: now.toISOString(),
      items,
    };
  }
}

