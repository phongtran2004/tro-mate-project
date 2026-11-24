import { baseApi } from './baseApi';
import type { RentalProperty, RoomUnit, RoomUnitStatus } from '@/types/property';

export interface ApiPropertyRoom {
  id: string;
  propertyId: string;
  roomNumber: string;
  floor: number;
  area: number;
  maxOccupants: number;
  roomType: string;
  rentalType: string;
  amenities: Array<{ id: string; name: string }>;
  listing?: {
    id: string;
    title: string;
    rentalPrice: number;
    deposit: number;
    status: string;
    vipTier?: string;
    priorityLevel?: number;
    isVerified?: boolean;
    isFeatured?: boolean;
  } | null;
  listings?: Array<{
    id: string;
    title: string;
    rentalPrice: number;
    deposit: number;
    status: string;
    vipTier?: string;
    priorityLevel?: number;
    isVerified?: boolean;
    isFeatured?: boolean;
  }>;
}

export interface ApiPropertyItem {
  id: string;
  name: string;
  description: string;
  address: string;
  ward: string;
  district: string;
  province: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  _count?: { rooms: number };
  rooms?: ApiPropertyRoom[];
}

export interface PaginatedProperties {
  items: ApiPropertyItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function transformApiPropertyToRentalProperty(api: ApiPropertyItem): RentalProperty {
  const rooms: RoomUnit[] = (api.rooms || []).map((r) => {
    const listing = r.listings?.[0] || r.listing;
    let status: RoomUnitStatus = 'VACANT';
    if (listing?.status === 'PUBLISHED') {
      status = 'VACANT';
    } else if (listing?.status === 'EXPIRED') {
      status = 'MAINTENANCE';
    }

    return {
      id: r.id,
      propertyId: api.id,
      roomNumber: `Phòng ${r.roomNumber}`,
      code: r.roomNumber,
      floor: r.floor,
      area: Number(r.area),
      // Giá thuê và tiền cọc thuộc về tin đăng. Phòng chưa có tin thì chưa có giá (0), không tự đặt một
      // con số mặc định vì con số đó sẽ hiện lên giao diện như thể chủ trọ đã nhập.
      basePrice: Number(listing?.rentalPrice || 0),
      depositRequired: Number(listing?.deposit || 0),
      status,
      amenities: r.amenities.map((a) => a.name),
      listing: listing
        ? {
            id: listing.id,
            title: listing.title,
            rentalPrice: Number(listing.rentalPrice),
            deposit: Number(listing.deposit),
            status: listing.status,
            vipTier: listing.vipTier,
          }
        : null,
    };
  });

  const maxFloor = rooms.reduce((max, r) => Math.max(max, r.floor), 1);
  const occupied = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const vacant = rooms.length - occupied;

  return {
    id: api.id,
    name: api.name,
    address: api.address,
    province: api.province,
    district: api.district,
    ward: api.ward,
    totalFloors: maxFloor,
    totalRooms: api._count?.rooms || rooms.length,
    occupiedRoomsCount: occupied,
    vacantRoomsCount: vacant,
    electricityRatePerUnit: 3500,
    waterRatePerUnit: 25000,
    defaultInternetFee: 100000,
    defaultServiceFee: 50000,
    rooms,
    createdAt: api.createdAt,
  };
}

export const propertyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyProperties: builder.query<RentalProperty[], { page?: number; limit?: number } | void>({
      query: (params) => ({
        url: '/properties/mine',
        params: params || { page: 1, limit: 100 },
      }),
      transformResponse: (response: any) => {
        const rawItems: ApiPropertyItem[] =
          response?.data?.items ||
          response?.items ||
          (Array.isArray(response?.data) ? response.data : []) ||
          (Array.isArray(response) ? response : []);
        return rawItems.map(transformApiPropertyToRentalProperty);
      },
      providesTags: ['Property'],
    }),

    createProperty: builder.mutation<RentalProperty, any>({
      query: (body) => ({
        url: '/properties',
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) =>
        transformApiPropertyToRentalProperty(response?.data || response),
      invalidatesTags: ['Property'],
    }),

    updateProperty: builder.mutation<RentalProperty, { id: string; body: any }>({
      query: ({ id, body }) => ({
        url: `/properties/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (response: any) =>
        transformApiPropertyToRentalProperty(response?.data || response),
      invalidatesTags: ['Property'],
    }),

    deleteProperty: builder.mutation<void, string>({
      query: (id) => ({
        url: `/properties/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Property'],
    }),

    createRoom: builder.mutation<any, { propertyId: string; body: any }>({
      query: ({ propertyId, body }) => ({
        url: `/properties/${propertyId}/rooms`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Property'],
    }),

    updateRoom: builder.mutation<any, { roomId: string; body: any }>({
      query: ({ roomId, body }) => ({
        url: `/properties/rooms/${roomId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Property', 'Listing'],
    }),
  }),
});

export const {
  useGetMyPropertiesQuery,
  useCreatePropertyMutation,
  useUpdatePropertyMutation,
  useDeletePropertyMutation,
  useCreateRoomMutation,
  useUpdateRoomMutation,
} = propertyApi;
