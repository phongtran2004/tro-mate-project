import { baseApi } from './baseApi';
import type { RangeKey } from '@/lib/dateRange';

export interface RecentViewItem {
  listingId: string;
  title: string;
  rentalPrice: number;
  area: string;
  imageUrl: string | null;
  /** Lần xem gần nhất trong khoảng thời gian đang chọn. */
  viewedAt: string;
  /** Số lượt xem phòng này trong khoảng thời gian đang chọn. */
  viewCount: number;
  status: string;
}

export interface ReplyItem {
  id: string;
  kind: 'QUESTION_ANSWERED' | 'APPOINTMENT_CONFIRMED' | 'APPOINTMENT_REJECTED';
  responderName: string;
  summary: string;
  listingId: string;
  listingTitle: string;
  at: string;
}

export interface RenterOverview {
  range: RangeKey;
  /** Bằng đúng tổng số dòng của trang /quan-ly/da-xem cùng khoảng. */
  viewedCount: number;
  /** Bằng đúng tổng số dòng của trang /quan-ly/phan-hoi cùng khoảng. */
  repliesCount: number;
  upcomingAppointments: number;
  recentViews: RecentViewItem[];
  replies: ReplyItem[];
}

export interface RenterPage<T> {
  range: RangeKey;
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface RenterListArgs {
  range: RangeKey;
  page: number;
  limit?: number;
}

const unwrap = (response: any) => response?.data || response;

export const renterApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRenterOverview: builder.query<RenterOverview, RangeKey>({
      query: (range) => ({ url: '/interactions/me/renter-overview', params: { range } }),
      transformResponse: unwrap,
      providesTags: ['User'],
    }),
    getRenterViewed: builder.query<RenterPage<RecentViewItem>, RenterListArgs>({
      query: ({ range, page, limit = 20 }) => ({ url: '/interactions/me/viewed', params: { range, page, limit } }),
      transformResponse: unwrap,
      providesTags: ['User'],
    }),
    getRenterReplies: builder.query<RenterPage<ReplyItem>, RenterListArgs>({
      query: ({ range, page, limit = 20 }) => ({ url: '/interactions/me/replies', params: { range, page, limit } }),
      transformResponse: unwrap,
      providesTags: ['User'],
    }),
  }),
});

export const { useGetRenterOverviewQuery, useGetRenterViewedQuery, useGetRenterRepliesQuery } = renterApi;
