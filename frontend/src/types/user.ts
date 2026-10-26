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
  hasPassword?: boolean;
  isAccountActive?: boolean;
  status?: string;
  wallet?: {
    id: string;
    balance: number;
    status: string;
  } | null;
  createdAt?: string;
  bankCode?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolder?: string | null;
  bankAutoQr?: boolean | null;
  isLandlord?: boolean;
  hasActiveListing?: boolean;
  listingCount?: number;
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
