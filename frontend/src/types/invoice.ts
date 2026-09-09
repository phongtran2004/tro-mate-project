export type InvoiceStatus = "PAID" | "UNPAID" | "OVERDUE" | "CANCELLED";

export interface UtilityReading {
  previous: number;
  current: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceItem {
  id: string;
  code: string;               // VD: HD-2026-08-P102
  propertyName: string;       // Nhà trọ Trọ Mate Quận 7
  roomNumber: string;         // Phòng 102
  tenantName: string;         // Nguyễn Văn Hùng
  tenantPhone: string;        // 0912345678
  monthYear: string;          // 08/2026
  dueDate: string;            // 2026-08-05
  paidDate?: string;          // 2026-08-04
  status: InvoiceStatus;
  
  // Breakdown
  roomRent: number;           // Tiền phòng (VNĐ)
  electricity: UtilityReading;// Tiền điện
  water: UtilityReading;      // Tiền nước
  internetFee: number;        // Phí wifi
  serviceFee: number;         // Vệ sinh, rác
  otherFee?: number;          // Khác
  totalAmount: number;        // Tổng tiền cần đóng
  
  // Auto-send Zalo log
  zaloSentCount: number;
  lastZaloSentAt?: string;
  paymentRefCode: string;     // VD: TROMATE P102 HD08
}

export interface BankAccountConfig {
  bankId: string;             // MB, VCB, TCB, VPB, ACB, ICB,...
  bankName: string;           // Ngân hàng TMCP Quân Đội (MB Bank)
  accountNumber: string;      // 0336329220
  accountHolderName: string;  // TRAN PHONG
  autoQrEnabled: boolean;     // Tự động sinh VietQR Napas247
}

export interface RevenueSummary {
  totalExpectedRevenue: number; // Tổng dự kiến thu
  totalCollectedRevenue: number;// Đã thực thu
  totalPendingRevenue: number;  // Còn nợ / chờ đóng
  totalOverdueRevenue: number;  // Nợ quá hạn
  totalInvoicesCount: number;
  paidInvoicesCount: number;
  unpaidInvoicesCount: number;
  occupancyRate: number;        // Tỷ lệ lấp đầy %
}
