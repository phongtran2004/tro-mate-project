export interface MembershipPackage {
  id: string;
  name: string; // Hội viên Cơ bản, Hội viên Tiêu chuẩn, Hội viên Cao cấp
  tagline: string;
  monthlyPrice: number;
  discountPercent: number;
  originalPrice: number;
  isPopular?: boolean;
  features: string[];
  vouchers: {
    normalListingVouchers: number; // e.g. 15 voucher giảm 35.000đ
    pushListingVouchers: number;   // e.g. 15 voucher giảm 10.000đ
    vipListingVouchers?: number;   // e.g. 1 voucher giảm 400.000đ
  };
  benefits: string[];
}

export interface UserWallet {
  mainBalance: number;       // Tài khoản tin đăng
  promoBalance: number;      // Tài khoản khuyến mãi
  virtualAccountNumber: string; // Số tài khoản định danh BDSVN...
}

export interface TransactionHistory {
  id: string;
  type: "DEPOSIT" | "PAY_LISTING" | "PAY_VIP" | "PUSH_LISTING" | "BUY_PACKAGE";
  amount: number;
  description: string;
  createdAt: string;
  status: "SUCCESS" | "PENDING" | "FAILED";
}
