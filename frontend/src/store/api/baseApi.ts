import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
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
      return headers;
    },
  }),
  tagTypes: [
    'Health',
    'User',
    'Property',
    'Room',
    'Listing',
    'Favorite',
    'Appointment',
    'Wallet',
    'Notification',
  ],
  endpoints: (builder) => ({
    getHealth: builder.query<{ success: boolean; data: unknown }, void>({
      query: () => '/health',
      providesTags: ['Health'],
    }),
  }),
});

export const { useGetHealthQuery } = baseApi;
