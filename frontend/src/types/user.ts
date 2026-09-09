export type UserRole = "RENTER" | "LANDLORD" | "ADMIN";

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  avatarUrl?: string;
  role: UserRole;
  taxCode?: string;
  invoiceName?: string;
  invoiceEmail?: string;
  companyName?: string;
  isPhoneVerified: boolean;
  isAccountActive: boolean;
  createdAt: string;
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
