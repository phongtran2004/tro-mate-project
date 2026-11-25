import {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  createApi,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react';
import { logout, setCredentials } from '../authSlice';
import { getVisitorId, VISITOR_ID_HEADER } from '../../lib/visitorId';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  prepareHeaders: (headers, { getState }) => {
    const state = getState() as { auth?: { accessToken?: string } };
    let token = state?.auth?.accessToken;
    if (!token && typeof window !== 'undefined') {
      token = localStorage.getItem('tromate_access_token') || undefined;
    }
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    // Mã thiết bị ẩn danh: để máy chủ gợi ý phòng theo hành vi cả khi chưa đăng nhập
    const visitorId = getVisitorId();
    if (visitorId) {
      headers.set(VISITOR_ID_HEADER, visitorId);
    }
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error && result.error.status === 401) {
    const url = typeof args === 'string' ? args : args.url;
    // Don't loop if the 401 is coming from refresh or login
    if (!url.includes('/auth/refresh') && !url.includes('/auth/login')) {
      const refreshToken =
        typeof window !== 'undefined'
          ? localStorage.getItem('tromate_refresh_token')
          : null;

      if (refreshToken) {
        const refreshResult = await rawBaseQuery(
          {
            url: '/auth/refresh',
            method: 'POST',
            body: { refreshToken },
          },
          api,
          extraOptions
        );

        if (refreshResult.data) {
          const responseData =
            (refreshResult.data as any)?.data || refreshResult.data;
          api.dispatch(
            setCredentials({
              accessToken: responseData.accessToken,
              refreshToken: responseData.refreshToken,
              user: responseData.user,
            })
          );
          // Retry the original query with the new token
          result = await rawBaseQuery(args, api, extraOptions);
        } else if (
          refreshResult.error &&
          (refreshResult.error.status === 401 ||
            refreshResult.error.status === 403 ||
            (refreshResult.error.data as any)?.statusCode === 401)
        ) {
          // Chỉ logout khi máy chủ xác nhận refresh token thực sự không hợp lệ hoặc đã hết hạn
          api.dispatch(logout());
        } else {
          // Lỗi mất kết nối mạng (FETCH_ERROR), máy chủ khởi động lại hoặc tạm ngắt kết nối:
          // Giữ nguyên phiên đăng nhập và token của người dùng, không tự ý logout!
          console.warn(
            '[baseApi] Máy chủ đang kết nối lại hoặc mất mạng tạm thời. Giữ nguyên phiên làm việc.',
            refreshResult.error
          );
        }
      } else {
        // Không tìm thấy refreshToken: chỉ ghi log cảnh báo, không tự ý logout đột ngột phiên làm việc
        console.warn('[baseApi] Không tìm thấy refreshToken để tự động làm mới');
      }
    }
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'ListingQuestion',
    'Health',
    'User',
    'Property',
    'Room',
    'Listing',
    'Favorite',
    'Appointment',
    'Wallet',
    'Notification',
    'Lead',
    'Report',
    'Subscription',
    'Voucher',
    'Package',
    'Amenity',
  ],
  endpoints: (builder) => ({
    getHealth: builder.query<{ success: boolean; data: unknown }, void>({
      query: () => '/health',
      providesTags: ['Health'],
    }),
  }),
});

export const { useGetHealthQuery } = baseApi;
