"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { InvoiceItem, BankAccountConfig, RevenueSummary, InvoiceStatus } from "@/types/invoice";
import { toast } from "sonner";

const INITIAL_BANK_CONFIG: BankAccountConfig = {
  bankId: "MB",
  bankName: "Ngân hàng TMCP Quân Đội (MB Bank)",
  accountNumber: "0336329220",
  accountHolderName: "TRAN PHONG",
  autoQrEnabled: true,
};

const INITIAL_INVOICES: InvoiceItem[] = [
  {
    id: "inv-101",
    code: "HD-2026-08-P101",
    propertyName: "Trọ Xanh ĐH Tôn Đức Thắng - CS1",
    roomNumber: "P.101",
    tenantName: "Nguyễn Văn Hùng",
    tenantPhone: "0912345678",
    monthYear: "08/2026",
    dueDate: "2026-08-05",
    status: "PAID",
    paidDate: "2026-08-04",
    roomRent: 3500000,
    electricity: { previous: 120, current: 185, unitPrice: 3800, total: 247000 },
    water: { previous: 45, current: 52, unitPrice: 25000, total: 175000 },
    internetFee: 100000,
    serviceFee: 50000,
    totalAmount: 4072000,
    zaloSentCount: 1,
    lastZaloSentAt: "2026-08-01 08:30",
    paymentRefCode: "TM P101 T8",
  },
  {
    id: "inv-102",
    code: "HD-2026-08-P102",
    propertyName: "Trọ Xanh ĐH Tôn Đức Thắng - CS1",
    roomNumber: "P.102",
    tenantName: "Lê Thị Mai Anh",
    tenantPhone: "0987654321",
    monthYear: "08/2026",
    dueDate: "2026-08-05",
    status: "UNPAID",
    roomRent: 3800000,
    electricity: { previous: 210, current: 295, unitPrice: 3800, total: 323000 },
    water: { previous: 80, current: 89, unitPrice: 25000, total: 225000 },
    internetFee: 100000,
    serviceFee: 50000,
    totalAmount: 4498000,
    zaloSentCount: 2,
    lastZaloSentAt: "2026-08-03 09:15",
    paymentRefCode: "TM P102 T8",
  },
  {
    id: "inv-201",
    code: "HD-2026-08-P201",
    propertyName: "Trọ Xanh ĐH Tôn Đức Thắng - CS1",
    roomNumber: "P.201",
    tenantName: "Trần Minh Quân",
    tenantPhone: "0909123456",
    monthYear: "08/2026",
    dueDate: "2026-08-01",
    status: "OVERDUE",
    roomRent: 4200000,
    electricity: { previous: 310, current: 415, unitPrice: 3800, total: 399000 },
    water: { previous: 110, current: 122, unitPrice: 25000, total: 300000 },
    internetFee: 100000,
    serviceFee: 50000,
    totalAmount: 5049000,
    zaloSentCount: 3,
    lastZaloSentAt: "2026-08-05 17:00",
    paymentRefCode: "TM P201 T8",
  },
  {
    id: "inv-202",
    code: "HD-2026-08-P202",
    propertyName: "Căn hộ Studio Full NT Quận 7",
    roomNumber: "P.302",
    tenantName: "Phạm Hồng Nhung",
    tenantPhone: "0934567890",
    monthYear: "08/2026",
    dueDate: "2026-08-10",
    status: "PAID",
    paidDate: "2026-08-08",
    roomRent: 6500000,
    electricity: { previous: 500, current: 620, unitPrice: 3800, total: 456000 },
    water: { previous: 150, current: 165, unitPrice: 25000, total: 375000 },
    internetFee: 100000,
    serviceFee: 100000,
    totalAmount: 7531000,
    zaloSentCount: 1,
    lastZaloSentAt: "2026-08-01 08:30",
    paymentRefCode: "TM P302 T8",
  },
];

interface InvoiceContextType {
  invoices: InvoiceItem[];
  bankConfig: BankAccountConfig;
  revenueSummary: RevenueSummary;
  updateBankConfig: (config: Partial<BankAccountConfig>) => void;
  markInvoicePaid: (invoiceId: string) => void;
  sendZaloReminder: (invoiceId: string) => void;
  sendBulkZaloReminders: (invoiceIds: string[]) => void;
  createInvoice: (invoiceData: Omit<InvoiceItem, "id" | "code" | "status" | "zaloSentCount" | "paymentRefCode">) => void;
  generateVietQrUrl: (invoice: InvoiceItem) => string;
}

const InvoiceContext = createContext<InvoiceContextType | undefined>(undefined);

export function InvoiceProvider({ children }: { children: React.ReactNode }) {
  const [invoices, setInvoices] = useState<InvoiceItem[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("tromate_invoices");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          return INITIAL_INVOICES;
        }
      }
    }
    return INITIAL_INVOICES;
  });

  const [bankConfig, setBankConfig] = useState<BankAccountConfig>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("tromate_bank_config");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          return INITIAL_BANK_CONFIG;
        }
      }
    }
    return INITIAL_BANK_CONFIG;
  });

  useEffect(() => {
    localStorage.setItem("tromate_invoices", JSON.stringify(invoices));
  }, [invoices]);

  useEffect(() => {
    localStorage.setItem("tromate_bank_config", JSON.stringify(bankConfig));
  }, [bankConfig]);

  const updateBankConfig = (config: Partial<BankAccountConfig>) => {
    setBankConfig((prev) => ({ ...prev, ...config }));
    toast.success("Đã cập nhật thông tin tài khoản ngân hàng nhận tiền VietQR!");
  };

  const markInvoicePaid = (invoiceId: string) => {
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: "PAID" as InvoiceStatus,
              paidDate: new Date().toISOString().split("T")[0],
            }
          : inv
      )
    );
    toast.success("Đã gạch nợ và xác nhận hóa đơn đã thanh toán thành công!");
  };

  const sendZaloReminder = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) return;

    setInvoices((prev) =>
      prev.map((item) =>
        item.id === invoiceId
          ? {
              ...item,
              zaloSentCount: item.zaloSentCount + 1,
              lastZaloSentAt: new Date().toLocaleString("vi-VN"),
            }
          : item
      )
    );

    toast.success(
      `Đã gửi hóa đơn & mã VietQR tự động qua Zalo ZNS tới ${inv.tenantName} (${inv.tenantPhone})!`
    );
  };

  const sendBulkZaloReminders = (invoiceIds: string[]) => {
    setInvoices((prev) =>
      prev.map((item) =>
        invoiceIds.includes(item.id)
          ? {
              ...item,
              zaloSentCount: item.zaloSentCount + 1,
              lastZaloSentAt: new Date().toLocaleString("vi-VN"),
            }
          : item
      )
    );
    toast.success(`Đã tự động gửi thông báo hóa đơn Zalo tới ${invoiceIds.length} khách thuê phòng!`);
  };

  const createInvoice = (
    invoiceData: Omit<InvoiceItem, "id" | "code" | "status" | "zaloSentCount" | "paymentRefCode">
  ) => {
    const newId = `inv-${Date.now()}`;
    const code = `HD-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${invoiceData.roomNumber.replace(/[^a-zA-Z0-9]/g, "")}`;
    const newInvoice: InvoiceItem = {
      ...invoiceData,
      id: newId,
      code,
      status: "UNPAID",
      zaloSentCount: 0,
      paymentRefCode: `TM ${invoiceData.roomNumber} T${new Date().getMonth() + 1}`,
    };

    setInvoices((prev) => [newInvoice, ...prev]);
    toast.success(`Đã tạo mới hóa đơn tháng ${newInvoice.monthYear} cho ${newInvoice.roomNumber}!`);
  };

  const generateVietQrUrl = (invoice: InvoiceItem) => {
    // Chuẩn API VietQR: https://img.vietqr.io/image/{bankId}-{accountNo}-compact2.png?amount={amount}&addInfo={desc}&accountName={name}
    const bankId = bankConfig.bankId || "MB";
    const accountNo = bankConfig.accountNumber || "0336329220";
    const accountName = encodeURIComponent(bankConfig.accountHolderName || "TRAN PHONG");
    const amount = invoice.totalAmount;
    const addInfo = encodeURIComponent(invoice.paymentRefCode || `TROMATE ${invoice.roomNumber}`);

    return `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.png?amount=${amount}&addInfo=${addInfo}&accountName=${accountName}`;
  };

  // Tính toán doanh thu
  const totalExpectedRevenue = invoices.reduce((acc, cur) => acc + cur.totalAmount, 0);
  const totalCollectedRevenue = invoices
    .filter((i) => i.status === "PAID")
    .reduce((acc, cur) => acc + cur.totalAmount, 0);
  const totalPendingRevenue = invoices
    .filter((i) => i.status === "UNPAID")
    .reduce((acc, cur) => acc + cur.totalAmount, 0);
  const totalOverdueRevenue = invoices
    .filter((i) => i.status === "OVERDUE")
    .reduce((acc, cur) => acc + cur.totalAmount, 0);

  const revenueSummary: RevenueSummary = {
    totalExpectedRevenue,
    totalCollectedRevenue,
    totalPendingRevenue,
    totalOverdueRevenue,
    totalInvoicesCount: invoices.length,
    paidInvoicesCount: invoices.filter((i) => i.status === "PAID").length,
    unpaidInvoicesCount: invoices.filter((i) => i.status === "UNPAID" || i.status === "OVERDUE").length,
    occupancyRate: 92, // 92% tỷ lệ phòng đã thuê
  };

  return (
    <InvoiceContext.Provider
      value={{
        invoices,
        bankConfig,
        revenueSummary,
        updateBankConfig,
        markInvoicePaid,
        sendZaloReminder,
        sendBulkZaloReminders,
        createInvoice,
        generateVietQrUrl,
      }}
    >
      {children}
    </InvoiceContext.Provider>
  );
}

export function useInvoice() {
  const context = useContext(InvoiceContext);
  if (!context) {
    throw new Error("useInvoice must be used within an InvoiceProvider");
  }
  return context;
}
