/**
 * RTK Query API Slice cho Favorites
 *
 * Kết nối Frontend với Backend API:
 * - GET    /favorites       → Danh sách tin đã lưu (paginated)
 * - POST   /favorites       → Lưu tin
 * - DELETE /favorites/:id   → Bỏ lưu tin (id = listingId)
 */
import { baseApi } from './baseApi';
import type { RoomListing } from '@/types/listing';
import {
  type ApiListing,
  type PaginatedResponse,
  transformApiListing,
} from './listingApi';

// Backend Favorite item includes nested listing
interface ApiFavorite {
  id: string;
  userId: string;
  listingId: string;
  createdAt: string;
  listing: ApiListing;
}

// Backend wraps all responses in { success, statusCode, data, timestamp }
interface BackendResponse<T> {
  success: boolean;
  statusCode: number;
  data: T;
  timestamp: string;
}

export const favoriteApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * GET /favorites — danh sách tin đã lưu (cần auth)
     */
    getMyFavorites: builder.query<
      PaginatedResponse<RoomListing & { favoriteId: string; savedAt: string }>,
      { page?: number; limit?: number } | void
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params && params.page) queryParams.set('page', String(params.page));
        if (params && params.limit) queryParams.set('limit', String(params.limit));
        return `/favorites?${queryParams.toString()}`;
      },
      transformResponse: (
        response: BackendResponse<PaginatedResponse<ApiFavorite>>,
      ) => ({
        items: response.data.items.map((fav) => ({
          ...transformApiListing(fav.listing),
          favoriteId: fav.id,
          savedAt: fav.createdAt,
        })),
        meta: response.data.meta,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({
                type: 'Favorite' as const,
                id,
              })),
              { type: 'Favorite', id: 'LIST' },
            ]
          : [{ type: 'Favorite', id: 'LIST' }],
    }),

    /**
     * POST /favorites — lưu tin (cần auth)
     */
    addFavorite: builder.mutation<{ id: string; listingId: string }, string>({
      query: (listingId) => ({
        url: '/favorites',
        method: 'POST',
        body: { listingId },
      }),
      transformResponse: (response: BackendResponse<{ id: string; listingId: string }>) =>
        response.data,
      invalidatesTags: (_result, _error, listingId) => [
        { type: 'Favorite', id: 'LIST' },
        { type: 'Favorite', id: listingId },
      ],
    }),

    /**
     * DELETE /favorites/:listingId — bỏ lưu tin (cần auth)
     */
    removeFavorite: builder.mutation<{ listingId: string }, string>({
      query: (listingId) => ({
        url: `/favorites/${listingId}`,
        method: 'DELETE',
      }),
      transformResponse: (response: BackendResponse<{ listingId: string }>) =>
        response.data,
      invalidatesTags: (_result, _error, listingId) => [
        { type: 'Favorite', id: 'LIST' },
        { type: 'Favorite', id: listingId },
      ],
    }),
  }),
});

export const {
  useGetMyFavoritesQuery,
  useAddFavoriteMutation,
  useRemoveFavoriteMutation,
} = favoriteApi;
