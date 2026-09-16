import { baseApi } from './baseApi';

export interface ApiMembershipBenefit {
  id: string;
  type: string;
  value: number;
  description: string;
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
      transformResponse: (response: any) => response?.data || response,
    }),
    getPromotions: builder.query<any[], void>({
      query: () => '/catalog/promotions',
      transformResponse: (response: any) => {
        const items = response?.data || response || [];
        // Chỉ trả về promotions đang ACTIVE
        return items.filter((p: any) => p.status === 'ACTIVE');
      },
    }),
  }),
});

export const {
  useGetMembershipPackagesQuery,
  useGetListingPackagesQuery,
  useGetPromotionsQuery,
} = catalogApi;
