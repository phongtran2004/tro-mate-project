import { baseApi } from './baseApi';

export interface ApiNotification {
  id: string;
  type: 'LISTING' | 'FINANCE';
  title: string;
  content: string;
  channel: 'IN_APP' | 'ZNS';
  isRead: boolean;
  createdAt: string;
  sendAt: string;
  referenceId?: string | null;
  /** Nhóm thông báo tự động: nhắc lịch hẹn, hỏi còn phòng, tin mới phù hợp... */
  category?: string | null;
  /** Trang mở khi bấm vào thông báo, do máy chủ chỉ định. */
  actionUrl?: string | null;
}

/** Trang mở khi bấm vào một thông báo. Chỉ nhận đường dẫn nội bộ. */
export function notificationHref(item: ApiNotification): string {
  if (item.actionUrl && item.actionUrl.startsWith('/') && !item.actionUrl.startsWith('//')) return item.actionUrl;
  if (item.type === 'FINANCE') return '/quan-ly/goi-dich-vu';
  if (item.referenceId) return `/phong-tro/${item.referenceId}`;
  return '/quan-ly';
}

export interface PaginatedNotifications {
  items: ApiNotification[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const notificationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyNotifications: builder.query<
      PaginatedNotifications,
      { page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/notifications',
        params: params || { page: 1, limit: 20 },
      }),
      transformResponse: (response: any) => response?.data || response,
      providesTags: ['User'],
    }),

    markAllNotificationsRead: builder.mutation<{ updated: number }, void>({
      query: () => ({
        url: '/notifications/read-all',
        method: 'PATCH',
      }),
      invalidatesTags: ['User'],
    }),

    markNotificationRead: builder.mutation<
      { id: string; isRead: boolean },
      string
    >({
      query: (id) => ({
        url: `/notifications/${id}/read`,
        method: 'PATCH',
      }),
      invalidatesTags: ['User'],
    }),
  }),
});

export const {
  useGetMyNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} = notificationApi;
