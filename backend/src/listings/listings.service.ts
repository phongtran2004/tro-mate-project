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
  PaymentMethod,
  Prisma,
  TransactionStatus,
  TransactionType,
  UserRole,
  WalletStatus,
} from '@prisma/client';
import { UpgradeListingDto } from './dto/upgrade-listing.dto';
import { paginate } from '../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../common/prisma-error.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateListingDto,
  ListingQueryDto,
  UpdateListingDto,
} from './dto/listing.dto';
import { QueryParserService } from './search/query-parser.service';
import { ParsedSearchQuery } from './search/search.types';
import {
  PRICE_TARGET_TOLERANCE,
  RELEVANCE_THRESHOLD,
  RELEVANCE_WEIGHTS,
} from './search/search-constants';

const listingInclude = {
  images: { orderBy: { sortOrder: 'asc' as const } },
  room: { include: { amenities: true, property: true } },
  packagePurchases: {
    where: { status: 'ACTIVE' as const, expiredAt: { gt: new Date() } },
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

@Injectable()
export class ListingsService {
  private readonly logger = new Logger(ListingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queryParser: QueryParserService,
  ) { }

  async findAll(query: ListingQueryDto) {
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
      this.logger.debug(`Search parsed: ${JSON.stringify(parsed)}`);
    }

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
      const matchingIdSet = new Set(allMatchingIds.map((l) => l.id));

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
      const unrankedIds = allMatchingIds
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

  async findOne(id: string) {
    const listing = await this.prisma.listing.findFirst({
      where: { id },
      include: listingInclude,
    });
    if (!listing) throw new NotFoundException('Listing not found');

    // Chỉ cho phép xem công khai tin đang PUBLISHED
    if (listing.status !== ListingStatus.PUBLISHED) {
      throw new NotFoundException('Tin đăng hiện không khả dụng');
    }

    return listing;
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
      ...(query.isVerified !== undefined && { isVerified: query.isVerified }),
      ...(query.search && {
        title: { contains: query.search, mode: 'insensitive' },
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: listingInclude,
      }),
      this.prisma.listing.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async create(userId: string, dto: CreateListingDto) {
    const room = await this.prisma.room.findUnique({
      where: { id: dto.roomId },
      select: { property: { select: { ownerId: true } } },
    });
    if (!room) throw new NotFoundException('Không tìm thấy thông tin phòng');
    if (room.property.ownerId !== userId)
      throw new ForbiddenException('Bạn chỉ có thể đăng tin cho phòng trọ thuộc sở hữu của mình');
    const { images, availableFrom, packageCode, durationDays, ...data } = dto;
    this.validateCoverImages(images);

    const effectiveDuration = durationDays && durationDays > 0 ? durationDays : 30;
    const now = new Date();
    const expiredAt = new Date(now.getTime() + effectiveDuration * 24 * 60 * 60 * 1000);

    let resolvedTier: ListingPackageTier = dto.vipTier || ListingPackageTier.NORMAL;
    let resolvedPriority = 0;
    let pkgExpiredAt: Date | null = null;

    if (packageCode && packageCode !== 'NORMAL') {
      if (packageCode === 'VIP_DIAMOND' || packageCode === 'Gói VIP Kim Cương') {
        resolvedTier = ListingPackageTier.VIP_DIAMOND;
        resolvedPriority = 3;
        pkgExpiredAt = expiredAt;
      } else if (packageCode === 'VIP_GOLD' || packageCode === 'Gói VIP Vàng') {
        resolvedTier = ListingPackageTier.VIP_GOLD;
        resolvedPriority = 2;
        pkgExpiredAt = expiredAt;
      } else if (packageCode === 'VIP_SILVER' || packageCode === 'Gói VIP Bạc') {
        resolvedTier = ListingPackageTier.VIP_SILVER;
        resolvedPriority = 1;
        pkgExpiredAt = expiredAt;
      }
    } else if (resolvedTier !== ListingPackageTier.NORMAL) {
      if (resolvedTier === ListingPackageTier.VIP_DIAMOND) resolvedPriority = 3;
      else if (resolvedTier === ListingPackageTier.VIP_GOLD) resolvedPriority = 2;
      else if (resolvedTier === ListingPackageTier.VIP_SILVER) resolvedPriority = 1;
      pkgExpiredAt = expiredAt;
    }

    return this.prisma.$transaction(async (tx) => {
      const listing = await tx.listing.create({
        data: {
          ...data,
          posterId: userId,
          status: ListingStatus.PUBLISHED,
          publishedAt: now,
          expiredAt,
          priorityLevel: resolvedPriority,
          vipTier: resolvedTier,
          packageExpiredAt: pkgExpiredAt,
          availableFrom: new Date(availableFrom),
          images: images ? { create: images } : undefined,
        },
        include: listingInclude,
      });

      if (packageCode && packageCode !== 'NORMAL') {
        const pkg = await tx.listingPackage.findFirst({
          where: {
            OR: [
              { code: packageCode },
              { tier: packageCode as any },
            ],
          },
        });

        if (pkg) {
          await tx.listingPackagePurchase.create({
            data: {
              listingId: listing.id,
              listingPackageId: pkg.id,
              daysCount: effectiveDuration,
              pricePaid: Number(pkg.dailyPrice) * effectiveDuration,
              startedAt: now,
              expiredAt,
              status: 'ACTIVE',
            },
          });
        }
      }

      return tx.listing.findUniqueOrThrow({
        where: { id: listing.id },
        include: listingInclude,
      });
    });
  }

  async update(
    id: string,
    userId: string,
    role: UserRole,
    dto: UpdateListingDto,
  ) {
    await this.assertOwner(id, userId, role);
    const { images, availableFrom, roomId, durationDays, packageCode, vipTier, ...data } = dto;
    if (roomId) throw new BadRequestException('roomId cannot be changed');
    const userStatuses: ListingStatus[] = [
      ListingStatus.DRAFT,
      ListingStatus.PENDING,
      ListingStatus.HIDDEN,
      ListingStatus.PUBLISHED, // Cho phép user Đăng lại (HIDDEN → PUBLISHED)
    ];
    if (
      role !== UserRole.ADMIN &&
      data.status &&
      !userStatuses.includes(data.status)
    ) {
      throw new ForbiddenException(
        'Only administrators can reject or expire listings',
      );
    }
    this.validateCoverImages(images);

    // Khi đăng lại (HIDDEN/EXPIRED → PUBLISHED): reset thời hạn
    const isRepublishing = data.status === ListingStatus.PUBLISHED;
    const now = new Date();
    let republishData: any = {};
    if (isRepublishing) {
      const effectiveDuration = durationDays && durationDays > 0 ? durationDays : 30;
      const expiredAt = new Date(now.getTime() + effectiveDuration * 24 * 60 * 60 * 1000);
      republishData = {
        publishedAt: now,
        expiredAt,
        // Reset VIP về NORMAL khi đăng lại (nâng cấp VIP sẽ qua endpoint riêng)
        vipTier: 'NORMAL',
        priorityLevel: 0,
        packageExpiredAt: null,
      };
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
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
            ...republishData,
            availableFrom: availableFrom ? new Date(availableFrom) : undefined,
          },
          include: listingInclude,
        });
      });
    } catch (error) {
      rethrowPrismaError(error, 'Listing');
    }
  }

  async remove(id: string, userId: string, role: UserRole) {
    await this.assertOwner(id, userId, role);

    // Chỉ cho phép xóa tin đã hạ hoặc hết hạn (admin bypass)
    if (role !== UserRole.ADMIN) {
      const listing = await this.prisma.listing.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');
      const deletableStatuses: ListingStatus[] = [ListingStatus.HIDDEN, ListingStatus.EXPIRED];
      if (!deletableStatuses.includes(listing.status)) {
        throw new BadRequestException(
          'Chỉ có thể xóa tin đã hạ hoặc đã hết hạn. Vui lòng hạ tin trước khi xóa.',
        );
      }
    }

    try {
      await this.prisma.listing.delete({ where: { id } });
      return { id };
    } catch (error) {
      rethrowPrismaError(error, 'Listing');
    }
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
      select: { id: true, posterId: true, status: true, vipTier: true, priorityLevel: true, title: true },
    });
    if (!listing) throw new NotFoundException('Tin đăng không tồn tại');
    if (listing.posterId !== userId) throw new ForbiddenException('Bạn không sở hữu tin đăng này');
    if (listing.status !== ListingStatus.PUBLISHED) {
      throw new BadRequestException('Chỉ có thể nâng cấp VIP cho tin đang hiển thị (PUBLISHED)');
    }

    // 2. Validate target tier is higher than current
    const currentPriority = ListingsService.TIER_PRIORITY[listing.vipTier];
    const targetPriority = ListingsService.TIER_PRIORITY[dto.targetTier];

    if (dto.targetTier === ListingPackageTier.NORMAL) {
      throw new BadRequestException('Không thể nâng cấp lên hạng NORMAL');
    }
    if (targetPriority <= currentPriority) {
      throw new BadRequestException(
        `Hạng VIP mới (${dto.targetTier}) phải cao hơn hạng hiện tại (${listing.vipTier})`,
      );
    }

    // 3. Find the ListingPackage for the target tier
    const listingPackage = await this.prisma.listingPackage.findFirst({
      where: { tier: dto.targetTier, status: 'ACTIVE' },
    });
    if (!listingPackage) {
      throw new NotFoundException(`Không tìm thấy gói VIP cho hạng ${dto.targetTier}`);
    }

    // 4. Calculate total price
    const dailyPrice = Number(listingPackage.dailyPrice);
    const totalPrice = dailyPrice * dto.durationDays;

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
    const packageExpiredAt = new Date(now.getTime() + dto.durationDays * 24 * 60 * 60 * 1000);

    // Generate unique reference code & order code
    const timestampSuffix = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    const orderCodeNum = Number(`${timestampSuffix}${randomSuffix}`);
    const referenceCode = `VIP-${orderCodeNum}`;

    const result = await this.prisma.$transaction(async (tx) => {
      // 6a. Deduct wallet balance
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: { decrement: totalPrice } },
      });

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
        },
        include: listingInclude,
      });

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

    // Filter tiers higher than current
    const availableTiers = ListingsService.TIER_ORDER.filter(
      (tier) => ListingsService.TIER_PRIORITY[tier] > currentPriority,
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
          { publishedAt: 'desc' },
        ];
      case 'price_desc':
        return [
          { priorityLevel: 'desc' },
          { rentalPrice: 'desc' },
          { isVerified: 'desc' },
          { publishedAt: 'desc' },
        ];
      case 'area_asc':
        return [
          { priorityLevel: 'desc' },
          { room: { area: 'asc' } },
          { isVerified: 'desc' },
          { publishedAt: 'desc' },
        ];
      case 'area_desc':
        return [
          { priorityLevel: 'desc' },
          { room: { area: 'desc' } },
          { isVerified: 'desc' },
          { publishedAt: 'desc' },
        ];
      case 'newest':
      default:
        return [
          { priorityLevel: 'desc' },
          { isVerified: 'desc' },
          { publishedAt: 'desc' },
        ];
    }
  }

  /**
   * Lazily sweep expired listings: transition expired listings to EXPIRED status.
   * Ensures that expired listings (both normal and VIP) are automatically hidden from public search.
   */
  private async syncExpiredListings(): Promise<void> {
    try {
      await this.prisma.$executeRaw`
        UPDATE "Listing"
        SET "status" = 'EXPIRED'::"ListingStatus"
        WHERE "status" = 'PUBLISHED'
          AND (
            ("expiredAt" IS NOT NULL AND "expiredAt" < NOW())
            OR ("packageExpiredAt" IS NOT NULL AND "packageExpiredAt" < NOW())
          );
      `;
    } catch (err: any) {
      this.logger.warn(`Failed to sync expired listings: ${err?.message || err}`);
    }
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

    const updated = await this.prisma.listing.update({
      where: { id: listingId },
      data: {
        autoRepostEnabled: enabled,
        lastRepostedAt: enabled ? new Date() : null,
      },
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
   * Cron job: Tự động gia hạn các tin đã hết hạn có bật auto-repost.
   * Tính thời hạn gốc từ (expiredAt - publishedAt), gia hạn thêm đúng số ngày đó.
   */
  async processAutoReposts(): Promise<number> {
    const now = new Date();

    const listings = await this.prisma.listing.findMany({
      where: {
        autoRepostEnabled: true,
        status: ListingStatus.PUBLISHED,
        expiredAt: { lte: now },
      },
      select: {
        id: true,
        title: true,
        publishedAt: true,
        expiredAt: true,
      },
    });

    let repostedCount = 0;
    const DEFAULT_DURATION_DAYS = 30;

    for (const listing of listings) {
      // Tính thời hạn gốc (ngày) từ publishedAt → expiredAt
      let durationDays = DEFAULT_DURATION_DAYS;
      if (listing.publishedAt && listing.expiredAt) {
        const diffMs = listing.expiredAt.getTime() - listing.publishedAt.getTime();
        const diffDays = Math.round(diffMs / (24 * 60 * 60 * 1000));
        if (diffDays > 0) durationDays = diffDays;
      }

      const newExpiredAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

      await this.prisma.listing.update({
        where: { id: listing.id },
        data: {
          publishedAt: now,
          expiredAt: newExpiredAt,
          lastRepostedAt: now,
        },
      });

      repostedCount++;
      this.logger.log(
        `♻️ Auto-reposted: "${listing.title}" (${listing.id}) — extended ${durationDays} days until ${newExpiredAt.toISOString()}`,
      );
    }

    return repostedCount;
  }
}
