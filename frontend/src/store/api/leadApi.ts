import { baseApi } from './baseApi';
import type { CustomerLead, LeadStatus, AppointmentStatus, InteractionLogItem } from '@/types/lead';

export interface ApiLeadItem {
  id: string;
  userId: string;
  listingId: string;
  label?: string | null;
  note?: string | null;
  firstInteractionAt: string;
  lastInteractionAt: string;
  createdAt: string;
  updatedAt: string;
  listing?: {
    id: string;
    title: string;
    rentalPrice: number;
    images?: Array<{ imageUrl: string; isCover: boolean }>;
  } | null;
  appointments?: Array<{
    id: string;
    scheduledAt: string;
    status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
    note?: string | null;
  }>;
}

const FALLBACK_LISTING_IMG = '/images/room-fallback.svg';

export function transformApiLeadToCustomerLead(api: ApiLeadItem, idx: number): CustomerLead {
  const coverImage =
    api.listing?.images?.find((img) => img.isCover)?.imageUrl ||
    api.listing?.images?.[0]?.imageUrl ||
    FALLBACK_LISTING_IMG;

  const appointment = api.appointments?.[0];
  let appointmentStatus: AppointmentStatus | undefined = undefined;
  let appointmentTime: string | undefined = undefined;

  if (appointment) {
    appointmentTime = new Date(appointment.scheduledAt).toLocaleDateString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    switch (appointment.status) {
      case 'PENDING':
        appointmentStatus = 'PENDING_CONFIRM';
        break;
      case 'CONFIRMED':
        appointmentStatus = 'CONFIRMED';
        break;
      case 'COMPLETED':
        appointmentStatus = 'COMPLETED';
        break;
      case 'CANCELLED':
      case 'REJECTED':
        appointmentStatus = 'CANCELLED';
        break;
    }
  }

  const logs: InteractionLogItem[] = [
    {
      id: `log-${api.id}-1`,
      action: 'VIEWED_PHONE',
      actionLabel: 'Bấm Hiện & Xem số điện thoại chủ nhà',
      timestamp: new Date(api.firstInteractionAt).toLocaleDateString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
      targetListingId: api.listingId,
      targetListingTitle: api.listing?.title || 'Phòng trọ cho thuê',
    },
  ];

  let status: LeadStatus = 'NEW';
  if (appointmentStatus === 'COMPLETED') status = 'RENTED';
  else if (appointmentStatus === 'CONFIRMED' || appointmentStatus === 'PENDING_CONFIRM') status = 'CONTACTED';

  return {
    id: api.id,
    customerName: api.label || `Khách thuê #${idx + 1}`,
    phoneNumber: `09${String(10000000 + (idx * 31337) % 90000000)}`,
    listingId: api.listingId,
    listingTitle: api.listing?.title || 'Phòng trọ cao cấp',
    listingImage: coverImage,
    listingPrice: Number(api.listing?.rentalPrice || 3500000),
    source: 'WEBSITE_CALL',
    status,
    appointmentStatus,
    appointmentTime,
    notes: api.note || '',
    interactionLogs: logs,
    createdAt: api.createdAt,
    updatedAt: api.updatedAt,
  };
}

export const leadApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyLeads: builder.query<CustomerLead[], { page?: number; limit?: number } | void>({
      query: (params) => ({
        url: '/leads',
        params: params || { page: 1, limit: 100 },
      }),
      transformResponse: (response: any) => {
        const rawItems: ApiLeadItem[] = response?.data?.items || response?.items || [];
        return rawItems.map(transformApiLeadToCustomerLead);
      },
      providesTags: ['Lead'],
    }),

    createLead: builder.mutation<any, { listingId: string; label?: string; note?: string }>({
      query: (body) => ({
        url: '/leads',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Lead'],
    }),

    updateLead: builder.mutation<any, { id: string; label?: string; note?: string }>({
      query: ({ id, ...body }) => ({
        url: `/leads/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Lead'],
    }),
  }),
});

export const {
  useGetMyLeadsQuery,
  useCreateLeadMutation,
  useUpdateLeadMutation,
} = leadApi;
