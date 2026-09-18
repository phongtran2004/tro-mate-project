import { baseApi } from './baseApi';
import type { CustomerLead, LeadStatus, AppointmentStatus, InteractionLogItem } from '@/types/lead';

export interface ApiLeadItem {
  id: string;
  userId: string;
  listingId: string;
  label?: string | null;
  status?: LeadStatus;
  note?: string | null;
  firstInteractionAt: string;
  lastInteractionAt: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
    phoneNumber?: { number: string } | null;
  } | null;
  listing?: {
    id: string;
    title: string;
    rentalPrice: number;
    images?: Array<{ imageUrl: string; isCover: boolean }>;
    poster?: {
      id: string;
      fullName: string;
      phoneNumber?: { number: string } | null;
    } | null;
  } | null;
  appointments?: Array<{
    id: string;
    scheduledAt: string;
    status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
    note?: string | null;
  }>;
}

const FALLBACK_LISTING_IMG = '/images/room-fallback.svg';

/**
 * Phân loại hành động tương tác chính của khách hàng dựa trên lịch hẹn hoặc ghi chú liên hệ
 */
function resolveLeadInteraction(api: ApiLeadItem): {
  action: InteractionLogItem['action'];
  actionLabel: string;
} {
  if (api.appointments && api.appointments.length > 0) {
    return {
      action: 'BOOKED_TOUR',
      actionLabel: 'Đặt lịch hẹn xem phòng trực tiếp',
    };
  }

  const noteLower = (api.note || '').toLowerCase();
  if (noteLower.includes('zalo')) {
    return {
      action: 'CHAT_ZALO',
      actionLabel: 'Bấm Chat qua Zalo',
    };
  }

  if (noteLower.includes('sao chép') || noteLower.includes('copy')) {
    return {
      action: 'VIEWED_PHONE',
      actionLabel: 'Sao chép số điện thoại',
    };
  }

  return {
    action: 'VIEWED_PHONE',
    actionLabel: 'Bấm Hiện & Xem số điện thoại chủ nhà',
  };
}

export function transformApiLeadToCustomerLead(api: ApiLeadItem, idx: number): CustomerLead {
  const coverImage =
    api.listing?.images?.find((img) => img.isCover)?.imageUrl ||
    api.listing?.images?.[0]?.imageUrl ||
    FALLBACK_LISTING_IMG;

  const activeAppointment = api.appointments?.find(
    (a) => a.status === 'PENDING' || a.status === 'CONFIRMED'
  );
  const appointment = activeAppointment || api.appointments?.[0];
  let appointmentStatus: AppointmentStatus | undefined = undefined;
  let appointmentTime: string | undefined = undefined;
  let appointmentId: string | undefined = undefined;
  let appointmentScheduledAt: string | undefined = undefined;

  if (appointment) {
    appointmentId = appointment.id;
    appointmentScheduledAt = appointment.scheduledAt;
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

  const { action, actionLabel } = resolveLeadInteraction(api);

  const logs: InteractionLogItem[] = [
    {
      id: `log-${api.id}-1`,
      action,
      actionLabel,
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

  let status: LeadStatus = api.status || 'NEW';
  if (!api.status) {
    if (appointmentStatus === 'COMPLETED') {
      status = 'RENTED';
    } else if (appointmentStatus === 'CONFIRMED') {
      status = 'APPOINTMENT';
    } else if (appointmentStatus === 'CANCELLED') {
      status = 'REJECTED';
    } else {
      status = 'NEW';
    }
  }

  if ((status === 'NEW' || status === 'CONTACTED') && appointmentStatus === 'CONFIRMED') {
    appointmentStatus = 'PENDING_CONFIRM';
  }

  const customerName = api.user?.fullName || api.label || `Khách thuê #${idx + 1}`;
  const displayNotes = api.note
    ? (api.label && api.label !== customerName ? `[${api.label}] ${api.note}` : api.note)
    : (api.label && api.label !== customerName ? api.label : '');

  const landlord = api.listing?.poster
    ? {
        id: api.listing.poster.id,
        name: api.listing.poster.fullName,
        phoneNumber: api.listing.poster.phoneNumber?.number || '',
      }
    : undefined;

  return {
    id: api.id,
    userId: api.userId,
    customerName,
    phoneNumber: api.user?.phoneNumber?.number || `09${String(10000000 + (idx * 31337) % 90000000)}`,
    listingId: api.listingId,
    listingTitle: api.listing?.title || 'Phòng trọ cao cấp',
    listingImage: coverImage,
    listingPrice: Number(api.listing?.rentalPrice || 3500000),
    landlord,
    status,
    appointmentStatus,
    appointmentTime,
    appointmentId,
    appointmentScheduledAt,
    notes: displayNotes,
    interactionLogs: logs,
    createdAt: api.createdAt,
    updatedAt: api.updatedAt,
  };
}


export const leadApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyLeads: builder.query<
      CustomerLead[],
      { page?: number; limit?: number; scope?: 'landlord' | 'renter' } | void
    >({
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

    createLead: builder.mutation<any, { listingId: string; label?: string; note?: string; status?: LeadStatus }>({
      query: (body) => ({
        url: '/leads',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Lead'],
    }),

    updateLead: builder.mutation<any, { id: string; status?: LeadStatus; label?: string; note?: string }>({
      query: ({ id, ...body }) => ({
        url: `/leads/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Lead', 'Appointment'],
    }),

    getMyAppointments: builder.query<
      { items: any[]; total: number },
      { page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/appointments',
        params: params || { page: 1, limit: 50 },
      }),
      transformResponse: (response: any) => {
        const data = response?.data || response;
        return {
          items: data?.items || [],
          total: data?.meta?.total || data?.total || 0,
        };
      },
      providesTags: ['Appointment'],
    }),

    createAppointment: builder.mutation<
      any,
      { leadId: string; scheduledAt: string; note?: string }
    >({
      query: (body) => ({
        url: '/appointments',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Appointment', 'Lead'],
    }),

    updateAppointment: builder.mutation<
      any,
      { id: string; status?: string; scheduledAt?: string; note?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/appointments/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Appointment', 'Lead'],
    }),

    getBusySlots: builder.query<
      { busyTimes: string[] },
      { listingId: string; date: string }
    >({
      query: ({ listingId, date }) =>
        `/listings/${listingId}/busy-slots?date=${date}`,
      transformResponse: (response: any) => response?.data || response,
      providesTags: (_res, _err, { listingId }) => [
        { type: 'Appointment', id: `BUSY_${listingId}` },
      ],
    }),
  }),
});

export const {
  useGetMyLeadsQuery,
  useCreateLeadMutation,
  useUpdateLeadMutation,
  useGetMyAppointmentsQuery,
  useCreateAppointmentMutation,
  useUpdateAppointmentMutation,
  useGetBusySlotsQuery,
} = leadApi;

