/**
 * RTK Query API Slice cho Quản Trị Hệ Thống (Trọ Mate Admin)
 */
import { baseApi } from './baseApi';
import type { RangeKey } from '@/lib/dateRange';

export interface AdminStats {
  totalUsers: number;
  landlordsCount: number;
  tenantsCount: number;
  adminsCount: number;
  lockedUsersCount: number;
  totalListings: number;
  pendingListings: number;
  publishedListings: number;
  hiddenListings: number;
  rejectedListings: number;
  expiredListings: number;
  draftListings?: number;
  totalReports: number;
  pendingReports: number;
  resolvedReports: number;
  rejectedReports: number;
  totalRevenue: number;
  totalDeposited: number;
  vipDiamondCount: number;
  vipGoldCount: number;
  vipSilverCount: number;
  normalCount: number;
  verifiedListings: number;
  pendingVerificationsCount?: number;
  rejectedVerificationsCount?: number;
  totalDossiersCount?: number;
  // Số liệu theo khoảng thời gian ?range= (các trường ở trên là toàn thời gian / hiện tại)
  range?: RangeKey;
  since?: string | null;
  newUsers?: number;
  newLandlords?: number;
  newTenants?: number;
  newAdmins?: number;
  newLockedUsers?: number;
  newListings?: number;
  reportsCreated?: number;
  reportsResolved?: number;
  /** Doanh thu dịch vụ (gói Hội viên + gói đăng tin, thành công) trong khoảng */
  revenue?: number;
  /** Tiền nạp PayOS thành công trong khoảng */
  deposited?: number;
  transactionsCount?: number;
}

export interface AdminListing {
  id: string;
  title: string;
  description: string;
  rentalPrice: number;
  deposit: number;
  status: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'HIDDEN' | 'EXPIRED';
  isVerified: boolean;
  verifiedAt: string | null;
  verificationStatus?: 'NONE' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  verificationNote?: string | null;
  verificationSubmittedAt?: string | null;
  verificationRejectionReason?: string | null;
  vipTier: 'NORMAL' | 'VIP_SILVER' | 'VIP_GOLD' | 'VIP_DIAMOND';
  priorityLevel: number;
  rejectionReason?: string | null;
  aiTrustScore?: number | null;
  aiSummary?: string | null;
  aiFlags?: string[];
  videoUrl?: string | null;
  viewCount: number;
  createdAt: string;
  publishedAt?: string | null;
  expiredAt?: string | null;
  poster: {
    id: string;
    fullName: string;
    email: string;
    phoneNumber?: { number: string } | null;
  };
  room?: {
    id: string;
    roomNumber: string;
    area: number;
    roomType: string;
    property: {
      id: string;
      name: string;
      address: string;
      ward: string;
      district: string;
      province: string;
    };
  };
  images?: { id: string; imageUrl: string; isCover: boolean }[];
  reports?: { id: string; reason: string; status: string; description: string }[];
}

export interface ListingModerationHistoryItem {
  id: string;
  listingId: string;
  moderatorId?: string | null;
  moderator?: {
    id: string;
    fullName: string;
    email: string;
    role: string;
  } | null;
  action: string;
  oldStatus?: string | null;
  newStatus?: string | null;
  reason?: string | null;
  aiTrustScore?: number | null;
  aiFlags?: string[];
  createdAt: string;
}

export interface ListingModerationHistoryResponse {
  listing: {
    id: string;
    title: string;
    status: string;
    aiTrustScore?: number | null;
    aiSummary?: string | null;
    aiFlags?: string[];
    rejectionReason?: string | null;
    createdAt: string;
    publishedAt?: string | null;
  };
  histories: ListingModerationHistoryItem[];
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  status: 'ACTIVE' | 'INACTIVE' | 'BANNED';
  phoneNumber?: { number: string } | null;
  phoneVerified: boolean;
  walletBalance: number;
  listingsCount: number;
  propertiesCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAmenity {
  id: string;
  name: string;
  iconUrl?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    rooms: number;
  };
}

export interface AdminReport {
  id: string;
  listingId: string;
  reporterId: string;
  reason: string;
  description: string;
  status: 'PENDING' | 'RESOLVED' | 'REJECTED';
  resolutionNote?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  /** Mức ưu tiên do máy chủ tính cho khiếu nại đang chờ xử lý, kèm căn cứ. */
  triage?: {
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    score: number;
    reasons: string[];
    suggestion: string;
  };
  reporter?: {
    id: string;
    fullName: string;
    email: string;
    phoneNumber?: { number: string } | null;
  };
  listing?: {
    id: string;
    title: string;
    rentalPrice: number;
    status: string;
    contactName?: string | null;
    contactPhone?: string | null;
    poster?: {
      id: string;
      fullName: string;
      email: string;
      phoneNumber?: { number: string } | null;
    };
  };
}

export interface AdminTransaction {
  id: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  paymentMethod: 'QR_PAYMENT' | 'BANK_TRANSFER';
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'MEMBERSHIP_PAYMENT' | 'LISTING_PACKAGE_PAYMENT' | 'REFUND';
  referenceCode: string;
  createdAt: string;
  completedAt?: string | null;
  userName: string;
  userPhone: string;
  userEmail: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

/** Trang giao dịch admin + tổng tiền của toàn bộ giao dịch khớp bộ lọc (không chỉ trang hiện tại). */
export interface AdminTransactionPage extends PaginatedResult<AdminTransaction> {
  totalAmount: number;
}

interface BackendResponse<T> {
  success: boolean;
  statusCode: number;
  data: T;
  timestamp: string;
}

function normalizePaginated<T>(data: any): PaginatedResult<T> {
  if (!data) {
    return { items: [], total: 0, page: 1, limit: 20, totalPages: 1, hasNext: false, hasPrev: false };
  }
  const items = Array.isArray(data) ? data : (data.items || []);
  const meta = data.meta || {};
  const total = meta.total ?? data.total ?? items.length;
  const page = meta.page ?? data.page ?? 1;
  const limit = meta.limit ?? data.limit ?? 20;
  const totalPages = meta.totalPages ?? data.totalPages ?? Math.max(1, Math.ceil(total / (limit || 1)));
  const hasNext = meta.hasNext ?? (page < totalPages);
  const hasPrev = meta.hasPrev ?? (page > 1);

  return {
    items,
    total,
    page,
    limit,
    totalPages,
    hasNext,
    hasPrev,
  };
}

export const adminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdminStats: builder.query<AdminStats, { range?: RangeKey } | void>({
      query: (args) => (args?.range ? `/users/admin/stats?range=${args.range}` : '/users/admin/stats'),
      transformResponse: (res: BackendResponse<AdminStats>) => res.data,
      providesTags: [
        'Listing',
        'Report',
        'User',
        'Wallet',
        'Package',
        'Amenity',
        { type: 'Listing', id: 'STATS' },
        { type: 'Report', id: 'STATS' },
        { type: 'User', id: 'STATS' },
      ],
    }),

    getAdminListings: builder.query<
      PaginatedResult<AdminListing>,
      { page?: number; limit?: number; status?: string; isVerified?: boolean; verificationStatus?: string; vipTier?: string; search?: string }
    >({
      query: (params) => {
        const q = new URLSearchParams();
        if (params.page) q.set('page', String(params.page));
        if (params.limit) q.set('limit', String(params.limit));
        if (params.status && params.status !== 'ALL') q.set('status', params.status);
        if (params.isVerified !== undefined) q.set('isVerified', String(params.isVerified));
        if (params.verificationStatus && params.verificationStatus !== 'ALL') q.set('verificationStatus', params.verificationStatus);
        if (params.vipTier && params.vipTier !== 'ALL') q.set('vipTier', params.vipTier);
        if (params.search) q.set('search', params.search);
        return `/listings/admin/all?${q.toString()}`;
      },
      transformResponse: (res: BackendResponse<any>) => normalizePaginated<AdminListing>(res.data),
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((i) => ({ type: 'Listing' as const, id: i.id })),
              { type: 'Listing', id: 'ADMIN_LIST' },
              'Listing',
            ]
          : [{ type: 'Listing', id: 'ADMIN_LIST' }, 'Listing'],
    }),

    updateListingModeration: builder.mutation<
      AdminListing,
      {
        id: string;
        status?: string;
        isVerified?: boolean;
        verificationStatus?: string;
        verificationRejectionReason?: string;
        rejectionReason?: string;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/listings/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: BackendResponse<AdminListing>) => res.data,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Listing', id },
        { type: 'Listing', id: 'ADMIN_LIST' },
        { type: 'Listing', id: 'LIST' },
        { type: 'Listing', id: 'STATS' },
        { type: 'Listing', id: `HISTORY_${id}` },
        'Listing',
        'Report',
      ],
    }),

    getListingModerationHistory: builder.query<ListingModerationHistoryResponse, string>({
      query: (id) => `/listings/${id}/moderation-history`,
      transformResponse: (res: BackendResponse<ListingModerationHistoryResponse>) => res.data,
      providesTags: (_res, _err, id) => [{ type: 'Listing', id: `HISTORY_${id}` }],
    }),

    deleteAdminListing: builder.mutation<{ id: string; message?: string }, string>({
      query: (id) => ({
        url: `/listings/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: BackendResponse<{ id: string; message?: string }>) => res.data,
      invalidatesTags: (_result, _error, id) => [
        { type: 'Listing', id },
        { type: 'Listing', id: 'ADMIN_LIST' },
        { type: 'Listing', id: 'LIST' },
        { type: 'Listing', id: 'STATS' },
        'Listing',
        'Report',
      ],
    }),

    getAdminReports: builder.query<
      PaginatedResult<AdminReport>,
      { page?: number; limit?: number; status?: string; reason?: string }
    >({
      query: (params) => {
        const q = new URLSearchParams();
        if (params.page) q.set('page', String(params.page));
        if (params.limit) q.set('limit', String(params.limit));
        if (params.status && params.status !== 'ALL') q.set('status', params.status);
        if (params.reason && params.reason !== 'ALL') q.set('reason', params.reason);
        return `/reports?${q.toString()}`;
      },
      transformResponse: (res: BackendResponse<any>) => normalizePaginated<AdminReport>(res.data),
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((i) => ({ type: 'Report' as const, id: i.id })),
              { type: 'Report', id: 'ADMIN_LIST' },
              'Report',
            ]
          : [{ type: 'Report', id: 'ADMIN_LIST' }, 'Report'],
    }),

    resolveAdminReport: builder.mutation<
      AdminReport,
      { id: string; status: 'RESOLVED' | 'REJECTED'; resolutionNote?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/reports/${id}/resolve`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: BackendResponse<AdminReport>) => res.data,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Report', id },
        { type: 'Report', id: 'ADMIN_LIST' },
        { type: 'Report', id: 'STATS' },
        { type: 'Listing', id: 'ADMIN_LIST' },
        { type: 'Listing', id: 'STATS' },
        'Report',
        'Listing',
      ],
    }),

    getAdminUsers: builder.query<
      PaginatedResult<AdminUser>,
      { page?: number; limit?: number; role?: string; userType?: string; status?: string; search?: string; range?: RangeKey }
    >({
      query: (params) => {
        const q = new URLSearchParams();
        if (params.page) q.set('page', String(params.page));
        if (params.limit) q.set('limit', String(params.limit));
        if (params.role && params.role !== 'ALL') q.set('role', params.role);
        if (params.userType && params.userType !== 'ALL') q.set('userType', params.userType);
        if (params.status && params.status !== 'ALL') q.set('status', params.status);
        if (params.search) q.set('search', params.search);
        if (params.range && params.range !== 'all') q.set('range', params.range);
        return `/users?${q.toString()}`;
      },
      transformResponse: (res: BackendResponse<any>) => normalizePaginated<AdminUser>(res.data),
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((i) => ({ type: 'User' as const, id: i.id })),
              { type: 'User', id: 'ADMIN_LIST' },
              'User',
            ]
          : [{ type: 'User', id: 'ADMIN_LIST' }, 'User'],
    }),

    updateAdminUserStatus: builder.mutation<
      AdminUser,
      { id: string; status: 'ACTIVE' | 'INACTIVE' | 'BANNED' }
    >({
      query: ({ id, status }) => ({
        url: `/users/${id}/status`,
        method: 'PATCH',
        body: { status },
      }),
      transformResponse: (res: BackendResponse<AdminUser>) => res.data,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'User', id },
        { type: 'User', id: 'ADMIN_LIST' },
        { type: 'User', id: 'STATS' },
        'User',
      ],
    }),

    getAdminTransactions: builder.query<
      AdminTransactionPage,
      { page?: number; limit?: number; type?: string; status?: string; search?: string; range?: RangeKey }
    >({
      query: (params) => {
        const q = new URLSearchParams();
        if (params.page) q.set('page', String(params.page));
        if (params.limit) q.set('limit', String(params.limit));
        // type có thể là loại gộp "REVENUE" (gói Hội viên + gói đăng tin)
        if (params.type && params.type !== 'ALL') q.set('type', params.type);
        if (params.status && params.status !== 'ALL') q.set('status', params.status);
        if (params.search) q.set('search', params.search);
        if (params.range && params.range !== 'all') q.set('range', params.range);
        return `/users/admin/transactions?${q.toString()}`;
      },
      transformResponse: (res: BackendResponse<any>) => ({
        ...normalizePaginated<AdminTransaction>(res.data),
        totalAmount: Number(res.data?.totalAmount ?? 0),
      }),
      providesTags: ['Wallet'],
    }),

    getAdminListingPackages: builder.query<any[], void>({
      query: () => '/catalog/listing-packages',
      transformResponse: (res: BackendResponse<any>) => Array.isArray(res.data) ? res.data : (res.data?.items || []),
      providesTags: ['Package'],
    }),

    updateAdminListingPackage: builder.mutation<
      any,
      { id: string; dailyPrice?: number; priorityLevel?: number; status?: string; description?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/catalog/listing-packages/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: BackendResponse<any>) => res.data,
      invalidatesTags: ['Package'],
    }),

    getAdminAmenities: builder.query<AdminAmenity[], { all?: boolean } | void>({
      query: (params) => {
        const q = new URLSearchParams();
        q.set('all', 'true');
        return `/catalog/amenities?${q.toString()}`;
      },
      transformResponse: (res: BackendResponse<any>) => Array.isArray(res.data) ? res.data : (res.data?.items || []),
      providesTags: ['Amenity'],
    }),

    createAdminAmenity: builder.mutation<
      AdminAmenity,
      { name: string; iconUrl?: string }
    >({
      query: (body) => ({
        url: '/catalog/amenities',
        method: 'POST',
        body,
      }),
      transformResponse: (res: BackendResponse<AdminAmenity>) => res.data,
      invalidatesTags: ['Amenity'],
    }),

    updateAdminAmenity: builder.mutation<
      AdminAmenity,
      { id: string; name?: string; iconUrl?: string; status?: 'ACTIVE' | 'INACTIVE' }
    >({
      query: ({ id, ...body }) => ({
        url: `/catalog/amenities/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: BackendResponse<AdminAmenity>) => res.data,
      invalidatesTags: ['Amenity'],
    }),
  }),
});

export const {
  useGetAdminStatsQuery,
  useGetAdminListingsQuery,
  useUpdateListingModerationMutation,
  useGetAdminReportsQuery,
  useResolveAdminReportMutation,
  useGetAdminUsersQuery,
  useUpdateAdminUserStatusMutation,
  useGetAdminTransactionsQuery,
  useGetAdminListingPackagesQuery,
  useUpdateAdminListingPackageMutation,
  useGetAdminAmenitiesQuery,
  useCreateAdminAmenityMutation,
  useUpdateAdminAmenityMutation,
  useGetListingModerationHistoryQuery,
  useDeleteAdminListingMutation,
} = adminApi;
