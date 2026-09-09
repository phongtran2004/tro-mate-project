import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders: (headers) => {
      // In future auth phase: token extraction from state or cookies
      return headers;
    },
  }),
  tagTypes: ['Health', 'User', 'Room', 'Post'],
  endpoints: (builder) => ({
    getHealth: builder.query<{ success: boolean; data: unknown }, void>({
      query: () => '/health',
      providesTags: ['Health'],
    }),
  }),
});

export const { useGetHealthQuery } = baseApi;
