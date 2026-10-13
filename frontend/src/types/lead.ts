export type LeadStatus = 
  | "NEW"         // Mới liên hệ
  | "CONTACTED"   // Đã liên hệ
  | "APPOINTMENT" // Đã hẹn xem phòng
  | "RENTED"      // Đã chốt thuê
  | "REJECTED";   // Không phù hợp / Đã hủy

export type AppointmentStatus = 
  | "PENDING_CONFIRM" // Chờ xác nhận
  | "CONFIRMED"       // Đã xác nhận
  | "COMPLETED"       // Đã xem phòng xong
  | "CANCELLED"       // Đã hủy lịch
  | "NO_SHOW";        // Khách không đến

export interface InteractionLogItem {
  id: string;
  action:
    | "VIEWED_PHONE"
    | "CHAT_ZALO"
    | "BOOKED_TOUR"
    | "SAVED_LISTING"
    | "SHARED_LISTING"
    | "AI_ASSISTANT_MATCH"
    | "SUBMITTED_FORM"
    | "NOTE_ADDED";
  actionLabel: string;
  timestamp: string;
  targetListingId: string;
  targetListingTitle: string;
  targetListingImage?: string;
  detail?: string;
}

export interface CustomerLead {
  id: string;
  userId?: string;
  customerName: string;
  phoneNumber: string;
  email?: string;
  listingId: string;
  listingTitle: string;
  listingImage?: string;
  listingPrice?: number;
  landlord?: {
    id?: string;
    name?: string;
    phoneNumber?: string;
  };
  status: LeadStatus;
  notes: string;
  appointmentNote?: string;
  budget?: number;
  moveInDate?: string;
  appointmentTime?: string;
  appointmentStatus?: AppointmentStatus;
  appointmentId?: string;
  appointmentScheduledAt?: string;
  interactionLogs: InteractionLogItem[];
  createdAt: string;
  updatedAt: string;
}

