import { baseApi } from './baseApi';

export interface ApiMembershipBenefit {
  id: string;
  type: string;
  value: number;
  description: string;
  allowedTier?: 'NORMAL' | 'VIP_SILVER' | 'VIP_GOLD' | 'VIP_DIAMOND' | null;
}

export interface ApiMembershipPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  durationDays: number;
  priorityLevel: number;
  status: string;
  benefits: ApiMembershipBenefit[];
}

export interface ApiListingPackage {
  id: string;
  code: string;
  name: string;
  tier: 'NORMAL' | 'VIP_SILVER' | 'VIP_GOLD' | 'VIP_DIAMOND';
  dailyPrice: number;
  priorityLevel: number;
  status: string;
}

export const catalogApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMembershipPackages: builder.query<ApiMembershipPackage[], void>({
      query: () => '/catalog/membership-packages',
      transformResponse: (response: any) => response?.data || response,
    }),
    getListingPackages: builder.query<ApiListingPackage[], void>({
      query: () => '/catalog/listing-packages',
      transformResponse: (response: any) => {
        const raw = response?.data || response;
        const list = Array.isArray(raw) ? raw : raw?.items || [];
        return list.map((item: any) => ({
          ...item,
          dailyPrice: Number(item.dailyPrice),
        }));
      },
      providesTags: ['Package'],
    }),
  }),
});

export const {
  useGetMembershipPackagesQuery,
  useGetListingPackagesQuery,
} = catalogApi;
