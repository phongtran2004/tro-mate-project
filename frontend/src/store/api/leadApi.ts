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
 * Phân tích và tạo danh sách tương tác chi tiết cho lead (cuộc gọi, zalo, hẹn xem)
 */
function buildLeadInteractionLogs(api: ApiLeadItem): InteractionLogItem[] {
  const logs: InteractionLogItem[] = [];
  const noteLower = (api.note || '').toLowerCase();
  const formattedTime = new Date(api.lastInteractionAt || api.firstInteractionAt || api.createdAt).toLocaleDateString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const targetListingTitle = api.listing?.title || 'Phòng trọ cho thuê';

  // 1. Zalo action
  if (noteLower.includes('zalo')) {
    logs.push({
      id: `log-${api.id}-zalo`,
      action: 'CHAT_ZALO',
      actionLabel: 'Bấm Chat qua Zalo',
      timestamp: formattedTime,
      targetListingId: api.listingId,
      targetListingTitle,
    });
  }

  // 2. Call / Phone action
  if (
    noteLower.includes('gọi') ||
    noteLower.includes('xem số') ||
    noteLower.includes('hiện số') ||
    noteLower.includes('sao chép') ||
    noteLower.includes('copy') ||
    (!noteLower.includes('zalo') && (!api.appointments || api.appointments.length === 0))
  ) {
    const hasCopy = noteLower.includes('sao chép') || noteLower.includes('copy');
    const hasCall = noteLower.includes('gọi ngay') || noteLower.includes('bấm gọi');

    let actionLabel = '';
    if (hasCall) {
      actionLabel = 'Khách đã bấm Gọi ngay';
    } else if (hasCopy) {
      actionLabel = 'Khách đã sao chép số điện thoại';
    }

    logs.push({
      id: `log-${api.id}-phone`,
      action: 'VIEWED_PHONE',
      actionLabel,
      timestamp: formattedTime,
      targetListingId: api.listingId,
      targetListingTitle,
    });
  }

  // 3. Appointment action
  if (api.appointments && api.appointments.length > 0) {
    logs.push({
      id: `log-${api.id}-appt`,
      action: 'BOOKED_TOUR',
      actionLabel: 'Đặt lịch hẹn xem phòng trực tiếp',
      timestamp: formattedTime,
      targetListingId: api.listingId,
      targetListingTitle,
    });
  }

  if (logs.length === 0) {
    logs.push({
      id: `log-${api.id}-default`,
      action: 'VIEWED_PHONE',
      actionLabel: 'Liên hệ qua số điện thoại',
      timestamp: formattedTime,
      targetListingId: api.listingId,
      targetListingTitle,
    });
  }

  return logs;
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

  const logs = buildLeadInteractionLogs(api);

  let status: LeadStatus = api.status || 'NEW';
  if (!api.status) {
    if (appointmentStatus === 'CONFIRMED' || appointmentStatus === 'COMPLETED') {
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

  const apptNote = appointment?.note?.trim() || undefined;
  const isSystemAction = (text?: string | null) => {
    if (!text) return true;
    const lower = text.toLowerCase();
    return (
      lower.includes("sao chép") ||
      lower.includes("gọi ngay") ||
      lower.includes("bấm gọi") ||
      lower.includes("xem số") ||
      lower.includes("hiện số") ||
      lower.includes("chat zalo") ||
      lower.includes("mở chat")
    );
  };

  const cleanNote = apptNote || (!isSystemAction(api.note) ? api.note : undefined);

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
    appointmentNote: apptNote,
    notes: cleanNote || '',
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

    // Người thuê không đặt trạng thái khi liên hệ: trạng thái là sổ theo dõi của chủ trọ
    createLead: builder.mutation<any, { listingId: string; label?: string; note?: string }>({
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

    /** Đặt lịch xem phòng trong một bước (trợ lý AI dùng sau khi người dùng xác nhận). */
    quickBookViewing: builder.mutation<
      any,
      { listingId: string; scheduledAt: string; note?: string }
    >({
      query: (body) => ({
        url: '/appointments/quick',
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
  useQuickBookViewingMutation,
  useGetBusySlotsQuery,
} = leadApi;

