/**
 * RTK Query API Slice cho Listings
 *
 * Kết nối Frontend với Backend API:
 * - GET /listings         → Tìm kiếm + filter + phân trang
 * - GET /listings/:id     → Chi tiết listing
 * - GET /catalog/amenities → Danh sách tiện ích
 */
import { baseApi } from './baseApi';
import type {
  RoomListing,
  RoomCategory,
  VIPTier,
  ListingStatus,
  BoostQuotaResponse,
  BoostListingResponse,
} from '@/types/listing';
import { resolveCoordinates } from '@/lib/geo';

// ===== Backend API Response Types =====

export interface ApiListingImage {
  id: string;
  imageUrl: string;
  isCover: boolean;
  sortOrder: number;
}

export interface ApiAmenity {
  id: string;
  name: string;
  iconUrl: string | null;
  status: string;
}

export interface ApiProperty {
  id: string;
  name: string;
  description: string;
  address: string;
  ward: string;
  district: string;
  province: string;
  latitude: number | null;
  longitude: number | null;
}

export interface ApiRoom {
  id: string;
  roomNumber: string;
  floor: number;
  area: number; // Decimal → number
  maxOccupants: number;
  roomType: 'STUDIO' | 'APARTMENT' | 'HOUSE' | 'SLEEPBOX' | 'DORMITORY';
  rentalType: 'PRIVATE' | 'SHARED';
  /** Tình trạng cho thuê của phòng do chủ trọ ghi nhận. */
  status?: 'VACANT' | 'OCCUPIED';
  occupiedAt?: string | null;
  amenities: ApiAmenity[];
  property: ApiProperty;
}

export interface ApiPoster {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  phoneNumber: { number: string } | null;
}

export interface ApiListing {
  id: string;
  title: string;
  description: string;
  rentalPrice: number; // Decimal → number
  deposit: number;
  availableFrom: string;
  status: string;
  vipTier?: VIPTier;
  priorityLevel?: number;
  isFeatured?: boolean;
  isVerified?: boolean;
  verifiedAt?: string | null;
  verificationStatus?: 'NONE' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  verificationNote?: string | null;
  verificationSubmittedAt?: string | null;
  verificationRejectionReason?: string | null;
  viewCount?: number;
  publishedAt: string | null;
  expiredAt?: string | null;
  createdAt: string;
  updatedAt: string;
  room: ApiRoom;
  images: ApiListingImage[];
  packagePurchases?: {
    id: string;
    status: string;
    expiredAt: string;
    daysCount?: number;
    pricePaid?: number;
    listingPackage?: {
      id: string;
      name: string;
      code: string;
      tier: VIPTier;
      dailyPrice: number;
    };
  }[];
  poster: ApiPoster;
  // Auto-repost settings
  autoRepostEnabled?: boolean;
  lastRepostedAt?: string | null;
  // Service fee pricing
  electricityPrice?: number | null;
  waterPrice?: number | null;
  internetPrice?: number | null;
  // Contact info override
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  videoUrl?: string | null;
  videoThumbnail?: string | null;
  rejectionReason?: string | null;
  // Spotlight Boost (Cơ chế 1)
  spotlightExpiresAt?: string | null;
  boostCount?: number;
  _count: {
    favorites: number;
    leads: number;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Backend wraps all responses in { success, statusCode, data, timestamp }
interface BackendResponse<T> {
  success: boolean;
  statusCode: number;
  data: T;
  timestamp: string;
}

// ===== Query Params =====

export interface ListingSearchParams {
  search?: string;
  province?: string;
  district?: string;
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  roomType?: string;
  rentalType?: string;
  amenityIds?: string[];
  sortBy?: string;
  isVerified?: boolean;
  vipTier?: VIPTier;
  page?: number;
  limit?: number;
}

// ===== Transform Functions =====

/**
 * Map backend RoomType → frontend RoomCategory
 */
function mapRoomTypeToCategory(
  roomType: ApiRoom['roomType'],
  rentalType: ApiRoom['rentalType'],
): RoomCategory {
  switch (roomType) {
    case 'STUDIO':
      return 'CAN_HO_MINI';
    case 'APARTMENT':
      return 'CAN_HO_MINI';
    case 'SLEEPBOX':
    case 'DORMITORY':
      return 'KTX_SLEEPBOX';
    case 'HOUSE':
      if (rentalType === 'SHARED') return 'O_GHEP';
      return 'PHONG_TRO';
    default:
      return 'PHONG_TRO';
  }
}

/**
 * Map frontend RoomCategory → backend RoomType cho search filter
 */
export function mapCategoryToRoomType(
  category: RoomCategory | 'ALL' | undefined,
): string | undefined {
  switch (category) {
    case 'PHONG_TRO':
      return 'HOUSE';
    case 'KTX_SLEEPBOX':
      return 'SLEEPBOX';
    case 'CAN_HO_MINI':
      return 'STUDIO';
    case 'O_GHEP':
      return undefined; // Handled by rentalType=SHARED
    case 'ALL':
    default:
      return undefined;
  }
}

/**
 * Map frontend sortBy → backend sortBy param
 */
export function mapSortBy(
  sortBy?: string,
): string | undefined {
  switch (sortBy) {
    case 'NEWEST':
      return 'newest';
    case 'PRICE_ASC':
      return 'price_asc';
    case 'PRICE_DESC':
      return 'price_desc';
    case 'AREA_ASC':
      return 'area_asc';
    case 'AREA_DESC':
      return 'area_desc';
    default:
      return undefined;
  }
}

/**
 * Map backend ListingStatus → frontend ListingStatus (1:1 với DB)
 */
export function mapApiStatusToListingStatus(apiStatus: string, _expiresAt?: string | null): ListingStatus {
  if (apiStatus === 'PUBLISHED') return 'PUBLISHED';
  if (apiStatus === 'PENDING') return 'PENDING';
  if (apiStatus === 'DRAFT') return 'DRAFT';
  if (apiStatus === 'REJECTED') return 'REJECTED';
  if (apiStatus === 'HIDDEN') return 'HIDDEN';
  if (apiStatus === 'EXPIRED') return 'EXPIRED';
  return 'PUBLISHED';
}

/**
 * Transform API listing response → frontend RoomListing type
 */
export function transformApiListing(api: ApiListing): RoomListing {
  const coverImage = api.images.find((img) => img.isCover);
  const sortedImages = [...api.images].sort((a, b) => a.sortOrder - b.sortOrder);
  const imageUrls = sortedImages.map((img) => img.imageUrl);

  // If cover image exists but isn't first, move it to front
  if (coverImage && imageUrls[0] !== coverImage.imageUrl) {
    const filtered = imageUrls.filter((url) => url !== coverImage.imageUrl);
    imageUrls.length = 0;
    imageUrls.push(coverImage.imageUrl, ...filtered);
  }

  const property = api.room.property;
  const fullAddress = [property.address, property.ward, property.district, property.province]
    .filter(Boolean)
    .join(', ');

  return {
    id: api.id,
    slug: api.id, // Dùng UUID làm slug
    title: api.title,
    description: api.description,
    category: mapRoomTypeToCategory(api.room.roomType, api.room.rentalType),
    price: {
      monthly: Number(api.rentalPrice),
      deposit: Number(api.deposit),
      electricity: api.electricityPrice != null ? Number(api.electricityPrice) : undefined,
      water: api.waterPrice != null ? Number(api.waterPrice) : undefined,
      internet: api.internetPrice != null ? Number(api.internetPrice) : undefined,
    },
    area: Number(api.room.area),
    capacity: api.room.maxOccupants,
    floor: api.room.floor,

    // Property & Room references
    propertyId: property.id,
    propertyName: property.name,
    roomId: api.room.id,
    roomNumber: api.room.roomNumber,

    images: imageUrls.length > 0
      ? imageUrls
      : ['/images/room-fallback.svg'],

    location: {
      province: property.province,
      district: property.district,
      ward: property.ward,
      street: property.address,
      fullAddress,
      coordinates: resolveCoordinates(
        property.latitude,
        property.longitude,
        property.district,
        property.province,
        api.id
      ),
      // GPS thực tế từ DB — null nếu property chưa được gán tọa độ
      rawCoordinates:
        property.latitude != null && property.longitude != null
          ? { lat: property.latitude, lng: property.longitude }
          : null,
    },

    amenities: api.room.amenities.map((a) => a.name),

    vipTier: (() => {
      if (api.vipTier) return api.vipTier as VIPTier;
      const activePurchase = api.packagePurchases?.find(
        (p) => p.status === 'ACTIVE' && (!p.expiredAt || new Date(p.expiredAt).getTime() > Date.now())
      );
      if (activePurchase?.listingPackage?.tier) return activePurchase.listingPackage.tier as VIPTier;
      if (api.priorityLevel === 3) return 'VIP_DIAMOND';
      if (api.priorityLevel === 2) return 'VIP_GOLD';
      if (api.priorityLevel === 1) return 'VIP_SILVER';
      return 'NORMAL';
    })(),
    isVerified: Boolean(api.isVerified),
    verificationStatus: (api.verificationStatus as any) || (api.isVerified ? 'VERIFIED' : 'NONE'),
    verificationNote: api.verificationNote,
    verificationSubmittedAt: api.verificationSubmittedAt,
    verificationRejectionReason: api.verificationRejectionReason,
    isDirectOwner: true,

    status: mapApiStatusToListingStatus(
      api.status,
      api.expiredAt || new Date(new Date(api.publishedAt || api.createdAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
    ),
    createdAt: api.createdAt,
    updatedAt: api.updatedAt,
    // Thời điểm tin được đăng hoặc đăng lại gần nhất. Không dùng updatedAt: trường đó đổi mỗi khi có
    // người xem tin (bộ đếm lượt xem), nên không phản ánh độ mới của tin.
    postedAt: (api as any).lastRepostedAt || api.publishedAt || api.createdAt,
    expiresAt: api.expiredAt || new Date(
      new Date(api.publishedAt || api.createdAt).getTime() + 30 * 24 * 60 * 60 * 1000,
    ).toISOString(),

    landlord: {
      id: api.poster.id,
      name: api.contactName || api.poster.fullName,
      avatar: api.poster.avatarUrl || undefined,
      phoneNumber: api.contactPhone || api.poster.phoneNumber?.number || '',
      isVerified: true,
    },

    performance: {
      views: Number(api.viewCount ?? 0),
      leadsCount: api._count?.leads || 0,
      savedCount: api._count?.favorites || 0,
    },

    // Auto-repost settings
    autoRepostEnabled: Boolean(api.autoRepostEnabled),
    availabilityAskedAt: (api as { availabilityAskedAt?: string | null }).availabilityAskedAt ?? null,
    roomStatus: api.room.status === 'OCCUPIED' ? 'OCCUPIED' : 'VACANT',
    roomOccupiedAt: api.room.occupiedAt ?? null,
    videoUrl: api.videoUrl || undefined,
    videoThumbnail: api.videoThumbnail || undefined,

    // Spotlight Boost (Cơ chế 1)
    isSpotlight: api.spotlightExpiresAt ? new Date(api.spotlightExpiresAt).getTime() > Date.now() : false,
    spotlightExpiresAt: api.spotlightExpiresAt || null,
    spotlightRemainingSeconds: api.spotlightExpiresAt
      ? Math.max(0, Math.floor((new Date(api.spotlightExpiresAt).getTime() - Date.now()) / 1000))
      : 0,
    boostCount: api.boostCount || 0,
    lastRepostedAt: (api as any).lastRepostedAt || null,
    rejectionReason: api.rejectionReason || null,
  };
}

// ===== API Endpoints =====

/** Cách máy chủ hiểu câu tìm kiếm tự do: các điều kiện đã tách và thực sự áp dụng. */
export interface SearchInterpretation {
  chips: Array<{ kind: 'LOCATION' | 'PRICE' | 'AREA' | 'ROOM_TYPE' | 'AMENITY' | 'KEYWORD'; label: string }>;
  /** Kết quả là các tin khớp nguyên văn tiêu đề, không theo các điều kiện đã tách. */
  matchedByTitle: boolean;
}

export interface HomeFeedArgs {
  page: number;
  limit: number;
  category?: RoomCategory;
  latitude?: number;
  longitude?: number;
  /** Mã các tin đã hiển thị ở mục gợi ý, cách nhau bằng dấu phẩy. */
  exclude?: string;
  /** Không gửi lên máy chủ: chỉ để tách bộ nhớ đệm giữa các tài khoản. */
  viewerKey?: string;
}

export interface HomeFeed {
  items: RoomListing[];
  total: number;
  page: number;
  limit: number;
  basis: 'BEHAVIOR' | 'LOCATION' | 'POPULAR';
  /** Tên khu vực người dùng hay xem, nếu xác định được. */
  areaLabel?: string;
  /** Số tin thuộc khu vực quan tâm, được xếp trước (gồm cả tin gần vị trí hiện tại). */
  inAreaCount: number;
  /** Trong đó, số tin được xếp trước nhờ gần vị trí hiện tại. */
  nearYouCount: number;
}

/** Số liệu trang tổng quan chủ trọ theo khoảng thời gian — GET /listings/mine/stats?range= */
export interface LandlordStats {
  range: 'today' | '7d' | '30d' | 'month' | 'all';
  start: string | null;
  generatedAt: string;
  views: number;
  /** interactions = đếm từng lượt xem có ghi thời điểm; viewCount = tổng cộng dồn (chỉ khi "Từ trước tới nay"). */
  viewsBasis: 'interactions' | 'viewCount';
  newLeads: number;
  appointments: number;
  perListingViews: Record<string, number>;
  series: {
    granularity: 'hour' | 'day' | 'week' | 'month';
    totalViews: number;
    totalLeads: number;
    points: Array<{ start: string; views: number; leads: number }>;
  };
}

export interface PriceInsight {
  comparedWith: string;
  sampleSize: number;
  /** Giá kỳ vọng (theo giá/m² × diện tích khi basis = PRICE_PER_M2, nếu không là trung vị tổng giá). */
  median: number;
  lowerQuartile: number;
  upperQuartile: number;
  differencePercent: number;
  verdict: 'BELOW' | 'TYPICAL' | 'ABOVE';
  summary: string;
  basis?: 'PRICE_PER_M2' | 'TOTAL_PRICE';
  /** Nhóm tham chiếu, ví dụ "studio ở Quận Gò Vấp". */
  groupLabel?: string;
  pricePerM2?: number;
  medianPricePerM2?: number;
  typeAdjusted?: boolean;
}

export interface DraftPriceInsightArgs {
  price: number;
  area?: number;
  province: string;
  district: string;
  roomType?: string;
}

export interface RecommendedListings {
  items: RoomListing[];
  /** BEHAVIOR: theo hành vi của chính người dùng. LOCATION: theo vị trí. POPULAR: tin nổi bật chung. */
  basis: 'BEHAVIOR' | 'LOCATION' | 'POPULAR';
}

function transformRecommendations(
  response: BackendResponse<{
    basis: RecommendedListings['basis'];
    items: Array<ApiListing & { _recommendation?: { reason?: string } }>;
  }>,
): RecommendedListings {
  return {
    basis: response.data.basis,
    items: response.data.items.map((item) => ({
      ...transformApiListing(item),
      recommendationReason: item._recommendation?.reason,
    })),
  };
}

export const listingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Tìm kiếm listings — public endpoint
     * GET /listings?search=...&province=...&page=1&limit=20
     */
    searchListings: builder.query<
      PaginatedResponse<RoomListing> & { interpretation?: SearchInterpretation },
      ListingSearchParams
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();

        if (params.search) queryParams.set('search', params.search);
        if (params.province) queryParams.set('province', params.province);
        if (params.district) queryParams.set('district', params.district);
        if (params.minPrice !== undefined) queryParams.set('minPrice', String(params.minPrice));
        if (params.maxPrice !== undefined) queryParams.set('maxPrice', String(params.maxPrice));
        if (params.minArea !== undefined) queryParams.set('minArea', String(params.minArea));
        if (params.roomType) queryParams.set('roomType', params.roomType);
        if (params.rentalType) queryParams.set('rentalType', params.rentalType);
        if (params.sortBy) queryParams.set('sortBy', params.sortBy);
        if (params.isVerified !== undefined) queryParams.set('isVerified', String(params.isVerified));
        if (params.vipTier) queryParams.set('vipTier', params.vipTier);
        if (params.page) queryParams.set('page', String(params.page));
        if (params.limit) queryParams.set('limit', String(params.limit));
        // amenityIds as repeated params
        if (params.amenityIds && params.amenityIds.length > 0) {
          params.amenityIds.forEach((id) => queryParams.append('amenityIds', id));
        }

        return `/listings?${queryParams.toString()}`;
      },
      transformResponse: (
        response: BackendResponse<PaginatedResponse<ApiListing> & { interpretation?: SearchInterpretation }>,
      ) => ({
        items: response.data.items.map(transformApiListing),
        meta: response.data.meta,
        interpretation: response.data.interpretation,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({ type: 'Listing' as const, id })),
              { type: 'Listing', id: 'SEARCH' },
            ]
          : [{ type: 'Listing', id: 'SEARCH' }],
    }),

    /**
     * Gợi ý phòng theo hành vi của người dùng (xem, lưu, tìm kiếm, liên hệ, vị trí).
     * GET /listings/recommended
     * `viewerKey` không gửi lên máy chủ: chỉ để tách bộ nhớ đệm giữa các tài khoản.
     */
    getRecommendedListings: builder.query<
      RecommendedListings,
      { limit?: number; latitude?: number; longitude?: number; viewerKey?: string }
    >({
      query: ({ limit = 5, latitude, longitude }) => {
        const params = new URLSearchParams({ limit: String(limit) });
        if (latitude !== undefined && longitude !== undefined) {
          params.set('latitude', String(latitude));
          params.set('longitude', String(longitude));
        }
        return `/listings/recommended?${params.toString()}`;
      },
      transformResponse: transformRecommendations,
      // Hành vi thay đổi liên tục: không giữ kết quả cũ quá lâu
      keepUnusedDataFor: 30,
    }),

    /**
     * Danh sách khám phá ở trang chủ, phân trang phía máy chủ.
     * GET /listings/feed
     * Các trang được nối vào cùng một mục bộ nhớ đệm; đổi tab, tài khoản, vị trí hoặc danh sách cần bỏ
     * qua thì tạo mục mới.
     */
    getHomeFeed: builder.query<HomeFeed, HomeFeedArgs>({
      query: ({ page, limit, category, latitude, longitude, exclude }) => {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (category) params.set('category', category);
        if (latitude !== undefined && longitude !== undefined) {
          params.set('latitude', String(latitude));
          params.set('longitude', String(longitude));
        }
        if (exclude) params.set('exclude', exclude);
        return `/listings/feed?${params.toString()}`;
      },
      transformResponse: (
        response: BackendResponse<Omit<HomeFeed, 'items'> & { items: ApiListing[] }>,
      ): HomeFeed => ({ ...response.data, items: response.data.items.map(transformApiListing) }),
      serializeQueryArgs: ({ queryArgs }) => {
        const { page: _page, ...rest } = queryArgs;
        return rest;
      },
      merge: (cache, incoming) => {
        if (incoming.page <= 1) return incoming;
        const known = new Set(cache.items.map((item) => item.id));
        cache.items.push(...incoming.items.filter((item) => !known.has(item.id)));
        cache.page = incoming.page;
        cache.total = incoming.total;
      },
      forceRefetch: ({ currentArg, previousArg }) => currentArg?.page !== previousArg?.page,
      keepUnusedDataFor: 30,
    }),

    /**
     * Nhận định giá của một tin so với các phòng tương tự trong khu vực (null khi chưa đủ dữ liệu).
     * GET /listings/:id/price-insight
     */
    getPriceInsight: builder.query<PriceInsight | null, string>({
      query: (id) => `/listings/${id}/price-insight`,
      transformResponse: (response: BackendResponse<{ insight: PriceInsight | null }>) => response.data.insight,
    }),

    /**
     * Nhận định cho mức giá chủ trọ đang nhập ở form đăng tin (tin chưa tồn tại).
     * GET /listings/price-insight
     */
    getDraftPriceInsight: builder.query<PriceInsight | null, DraftPriceInsightArgs>({
      query: (params) => ({ url: '/listings/price-insight', params }),
      transformResponse: (response: BackendResponse<{ insight: PriceInsight | null }>) => response.data.insight,
    }),

    /**
     * Tin tương tự một tin đang xem.
     * GET /listings/:id/similar
     */
    getSimilarListings: builder.query<RecommendedListings, { id: string; limit?: number }>({
      query: ({ id, limit = 4 }) => `/listings/${id}/similar?limit=${limit}`,
      transformResponse: transformRecommendations,
    }),

    /**
     * Chi tiết 1 listing — public endpoint
     * GET /listings/:id
     */
    getListingById: builder.query<RoomListing, string>({
      query: (id) => `/listings/${id}`,
      transformResponse: (response: BackendResponse<ApiListing>) => transformApiListing(response.data),
      providesTags: (_result, _error, id) => [{ type: 'Listing', id }],
    }),

    /**
     * Chi tiết 1 listing cho chủ tin/admin — authenticated endpoint (mọi status)
     * GET /listings/:id/owner
     */
    getListingByIdForOwner: builder.query<RoomListing, string>({
      query: (id) => `/listings/${id}/owner`,
      transformResponse: (response: BackendResponse<ApiListing>) => transformApiListing(response.data),
      providesTags: (_result, _error, id) => [{ type: 'Listing', id }],
    }),

    /**
     * Danh sách tiện ích — public endpoint
     * GET /catalog/amenities
     */
    getAmenities: builder.query<ApiAmenity[], void>({
      query: () => '/catalog/amenities',
      transformResponse: (response: BackendResponse<ApiAmenity[]>) => response.data,
    }),

    /**
     * Danh sách tin đăng của tôi — landlord endpoint
     * GET /listings/mine
     */
    getMyListings: builder.query<
      PaginatedResponse<RoomListing>,
      { page?: number; limit?: number } | void
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        queryParams.set('limit', String(params?.limit || 500));
        if (params?.page) queryParams.set('page', String(params.page));
        return `/listings/mine?${queryParams.toString()}`;
      },
      transformResponse: (response: BackendResponse<PaginatedResponse<ApiListing>>) => ({
        items: response.data.items.map(transformApiListing),
        meta: response.data.meta,
      }),
      providesTags: ['Listing'],
    }),

    /**
     * Số liệu trang tổng quan của chủ trọ theo khoảng thời gian (lượt xem, khách mới, lịch hẹn, biểu đồ)
     * GET /listings/mine/stats?range=
     */
    getMyListingStats: builder.query<LandlordStats, LandlordStats['range']>({
      query: (range) => `/listings/mine/stats?range=${range}`,
      transformResponse: (response: BackendResponse<LandlordStats>) => response.data,
      providesTags: ['Listing', 'Lead'],
    }),

    createListing: builder.mutation<ApiListing, any>({
      query: (body) => ({
        url: '/listings',
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Listing', 'Wallet', 'Voucher', 'Subscription'],
    }),

    updateListing: builder.mutation<ApiListing, { id: string; body: any }>({
      query: ({ id, body }) => ({
        url: `/listings/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Listing', id },
        'Listing',
      ],
    }),

    deleteListing: builder.mutation<void, string>({
      query: (id) => ({
        url: `/listings/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Listing', id },
        'Listing',
      ],
    }),

    /**
     * Nâng cấp VIP cho tin đăng — trừ tiền ví trực tiếp
     * POST /listings/:id/upgrade
     */
    upgradeListingVip: builder.mutation<
      {
        listing: ApiListing;
        transaction: { id: string; referenceCode: string; amount: number; orderCode: string };
        purchase: { id: string; daysCount: number; pricePaid: number; startedAt: string; expiredAt: string };
        wallet: { newBalance: number };
      },
      { id: string; targetTier: VIPTier; durationDays: number; voucherCode?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/listings/${id}/upgrade`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Listing', id },
        { type: 'Listing', id: 'SEARCH' },
        'Listing',
        'Wallet',
        'Voucher',
        'Subscription',
      ],
    }),

    /**
     * Lấy danh sách hạng VIP có thể nâng cấp
     * GET /listings/:id/upgrade-options
     */
    getUpgradeOptions: builder.query<
      {
        currentTier: VIPTier;
        options: {
          tier: VIPTier;
          priorityLevel: number;
          name: string;
          dailyPrice: number;
          description: string;
          packageId: string | null;
        }[];
      },
      string
    >({
      query: (id) => `/listings/${id}/upgrade-options`,
      transformResponse: (response: any) => response?.data || response,
      providesTags: (_result, _error, id) => [{ type: 'Listing', id }],
    }),

    /**
     * Toggle tự động đăng lại tin (ON/OFF)
     * PATCH /listings/:id/auto-repost
     */
    updateAutoRepost: builder.mutation<
      { id: string; autoRepostEnabled: boolean; lastRepostedAt: string | null },
      { id: string; enabled: boolean }
    >({
      query: ({ id, ...body }) => ({
        url: `/listings/${id}/auto-repost`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
    }),

    /**
     * Chủ trọ trả lời "phòng còn trống không?": còn trống thì tin tiếp tục (hoặc trở lại) hiển thị,
     * đã cho thuê thì tin được ẩn. POST /listings/:id/availability
     */
    answerAvailability: builder.mutation<
      { id: string; status: string; availabilityAskedAt: string | null },
      { id: string; available: boolean }
    >({
      query: ({ id, available }) => ({
        url: `/listings/${id}/availability`,
        method: 'POST',
        body: { available },
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Listing', id }, 'Listing'],
    }),

    /** Các tỉnh thành có nhiều tin đang hiển thị nhất: số tin thật và ảnh của một tin ở đó. */
    getTopAreas: builder.query<Array<{ province: string; count: number; minPrice: number; imageUrl: string | null }>, void>({
      query: () => '/discovery/top-areas',
      transformResponse: (response: any) => response?.data ?? response ?? [],
      providesTags: ['Listing'],
    }),

    /**
     * Lấy thông tin lượt đẩy tin (Spotlight 60 phút) của người dùng
     * GET /listings/boost/quota
     */
    getBoostQuota: builder.query<BoostQuotaResponse, void>({
      query: () => '/listings/boost/quota',
      transformResponse: (response: any) => response?.data || response,
      providesTags: ['Listing', 'Wallet'],
    }),

    /**
     * Kích hoạt Cơ chế 1: "Spotlight Boost 60 Phút"
     * POST /listings/:id/boost
     */
    boostListing: builder.mutation<BoostListingResponse, { id: string; voucherCode?: string }>({
      query: ({ id, voucherCode }) => ({
        url: `/listings/${id}/boost`,
        method: 'POST',
        body: { voucherCode },
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Listing', id },
        'Listing',
        'Wallet',
        'Voucher',
        'Subscription',
      ],
    }),

    /**
     * Ghi nhận 1 lượt xem khi click hợp lệ từ danh sách bên ngoài
     * POST /listings/:id/view
     */
    trackListingView: builder.mutation<{ success: boolean; viewCount?: number }, string>({
      query: (id) => ({
        url: `/listings/${id}/view`,
        method: 'POST',
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: (_result, _error, id) => [{ type: 'Listing', id }],
    }),

    /**
     * Nộp hồ sơ xin cấp tích xanh xác thực chính chủ
     * POST /listings/:id/request-verification
     */
    requestListingVerification: builder.mutation<
      any,
      { id: string; note: string }
    >({
      query: ({ id, note }) => ({
        url: `/listings/${id}/request-verification`,
        method: 'POST',
        body: { note },
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Listing', id },
        'Listing',
      ],
    }),
  }),
});

export const {
  useSearchListingsQuery,
  useGetListingByIdQuery,
  useGetRecommendedListingsQuery,
  useGetSimilarListingsQuery,
  useGetPriceInsightQuery,
  useGetDraftPriceInsightQuery,
  useGetHomeFeedQuery,
  useGetListingByIdForOwnerQuery,
  useGetAmenitiesQuery,
  useGetMyListingsQuery,
  useGetMyListingStatsQuery,
  useCreateListingMutation,
  useUpdateListingMutation,
  useDeleteListingMutation,
  useUpgradeListingVipMutation,
  useGetUpgradeOptionsQuery,
  useUpdateAutoRepostMutation,
  useAnswerAvailabilityMutation,
  useGetTopAreasQuery,
  useGetBoostQuotaQuery,
  useBoostListingMutation,
  useTrackListingViewMutation,
  useRequestListingVerificationMutation,
} = listingApi;

