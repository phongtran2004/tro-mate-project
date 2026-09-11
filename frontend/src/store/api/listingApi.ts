/**
 * RTK Query API Slice cho Listings
 *
 * Kết nối Frontend với Backend API:
 * - GET /listings         → Tìm kiếm + filter + phân trang
 * - GET /listings/:id     → Chi tiết listing
 * - GET /catalog/amenities → Danh sách tiện ích
 */
import { baseApi } from './baseApi';
import type { RoomListing, RoomCategory, VIPTier } from '@/types/listing';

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
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  room: ApiRoom;
  images: ApiListingImage[];
  poster: ApiPoster;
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
    case 'NHA_NGUYEN_CAN':
      return 'HOUSE';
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
    },
    area: Number(api.room.area),
    capacity: api.room.maxOccupants,
    floor: api.room.floor,

    images: imageUrls.length > 0
      ? imageUrls
      : ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80'],

    location: {
      province: property.province,
      district: property.district,
      ward: property.ward,
      street: property.address,
      fullAddress,
      coordinates: {
        lat: Number(property.latitude) || 0,
        lng: Number(property.longitude) || 0,
      },
    },

    amenities: api.room.amenities.map((a) => a.name),

    vipTier: (api.isFeatured ? 'VIP_GOLD' : 'NORMAL') as VIPTier,
    isVerified: true, // All seed data is considered verified
    isDirectOwner: true,

    status: 'ACTIVE',
    createdAt: api.createdAt,
    updatedAt: api.updatedAt,
    expiresAt: new Date(
      new Date(api.publishedAt || api.createdAt).getTime() + 30 * 24 * 60 * 60 * 1000,
    ).toISOString(),

    landlord: {
      id: api.poster.id,
      name: api.poster.fullName,
      avatar: api.poster.avatarUrl || undefined,
      phoneNumber: api.poster.phoneNumber?.number || '',
      isVerified: true,
    },

    performance: {
      views: Math.floor(Math.random() * 200 + 50), // Placeholder until view tracking is implemented
      leadsCount: api._count.leads,
      savedCount: api._count.favorites,
    },
  };
}

// ===== API Endpoints =====

export const listingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Tìm kiếm listings — public endpoint
     * GET /listings?search=...&province=...&page=1&limit=20
     */
    searchListings: builder.query<
      PaginatedResponse<RoomListing>,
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
        if (params.page) queryParams.set('page', String(params.page));
        if (params.limit) queryParams.set('limit', String(params.limit));
        // amenityIds as repeated params
        if (params.amenityIds && params.amenityIds.length > 0) {
          params.amenityIds.forEach((id) => queryParams.append('amenityIds', id));
        }

        return `/listings?${queryParams.toString()}`;
      },
      transformResponse: (response: BackendResponse<PaginatedResponse<ApiListing>>) => ({
        items: response.data.items.map(transformApiListing),
        meta: response.data.meta,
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
     * Chi tiết 1 listing — public endpoint
     * GET /listings/:id
     */
    getListingById: builder.query<RoomListing, string>({
      query: (id) => `/listings/${id}`,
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
  }),
});

export const {
  useSearchListingsQuery,
  useGetListingByIdQuery,
  useGetAmenitiesQuery,
} = listingApi;
