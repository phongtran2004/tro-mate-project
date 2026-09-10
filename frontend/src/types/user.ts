export type UserRole = "USER" | "ADMIN" | "RENTER" | "LANDLORD";

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  taxCode?: string;
  invoiceName?: string;
  invoiceEmail?: string;
  companyName?: string;
  phoneVerified?: boolean;
  isPhoneVerified?: boolean;
  hasVerifiedPhone?: boolean;
  isAccountActive?: boolean;
  status?: string;
  createdAt: string;
  wallet?: {
    id: string;
    balance: number;
    status: string;
  } | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  content: string;
  category: "ALL" | "LISTING" | "FINANCE" | "PROMO";
  createdAt: string;
  isRead: boolean;
  linkUrl?: string;
}
