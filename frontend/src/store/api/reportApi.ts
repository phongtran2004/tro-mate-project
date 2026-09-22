/**
 * RTK Query API Slice cho Reports (Báo cáo tin đăng vi phạm)
 *
 * Kết nối Frontend với Backend API:
 * - POST /reports       → Tạo báo cáo vi phạm tin đăng
 * - GET  /reports       → Danh sách báo cáo đã gửi (paginated)
 */
import { baseApi } from './baseApi';
import type { PaginatedResponse } from './listingApi';

export type ReportReason =
  | 'WRONG_ADDRESS'
  | 'WRONG_INFO'
  | 'FAKE_PHOTOS'
  | 'DUPLICATED'
  | 'UNREACHABLE'
  | 'FAKE_LISTING'
  | 'ALREADY_RENTED'
  | 'MAP_ERROR'
  | 'OTHER';

export type ReportStatus = 'PENDING' | 'RESOLVED' | 'REJECTED';

export interface CreateReportDto {
  listingId: string;
  reason: ReportReason;
  description?: string;
}

export interface ApiReport {
  id: string;
  listingId: string;
  reporterId: string;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  listing?: {
    id: string;
    title: string;
  };
}

interface BackendResponse<T> {
  success: boolean;
  statusCode: number;
  data: T;
  timestamp: string;
}

export const reportApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * POST /reports — Tạo báo cáo vi phạm tin đăng (cần auth)
     */
    createReport: builder.mutation<ApiReport, CreateReportDto>({
      query: (body) => ({
        url: '/reports',
        method: 'POST',
        body,
      }),
      transformResponse: (response: BackendResponse<ApiReport>) => response.data,
      invalidatesTags: [{ type: 'Report', id: 'LIST' }],
    }),

    /**
     * GET /reports — Lấy danh sách báo cáo của người dùng (cần auth)
     */
    getMyReports: builder.query<
      PaginatedResponse<ApiReport>,
      { page?: number; limit?: number; status?: ReportStatus } | void
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params?.page) queryParams.set('page', String(params.page));
        if (params?.limit) queryParams.set('limit', String(params.limit));
        if (params?.status) queryParams.set('status', params.status);
        return `/reports?${queryParams.toString()}`;
      },
      transformResponse: (response: BackendResponse<PaginatedResponse<ApiReport>>) =>
        response.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({
                type: 'Report' as const,
                id,
              })),
              { type: 'Report', id: 'LIST' },
            ]
          : [{ type: 'Report', id: 'LIST' }],
    }),
  }),
});

export const { useCreateReportMutation, useGetMyReportsQuery } = reportApi;
