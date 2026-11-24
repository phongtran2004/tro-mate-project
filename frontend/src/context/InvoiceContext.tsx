"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { InvoiceItem, BankAccountConfig, RevenueSummary, InvoiceStatus } from "@/types/invoice";
import { toast } from "sonner";

const INITIAL_BANK_CONFIG: BankAccountConfig = {
  bankId: "MB",
  bankName: "Ngân hàng TMCP Quân Đội (MB Bank)",
  accountNumber: "",
  accountHolderName: "",
  autoQrEnabled: true,
};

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
          return [];
        }
      }
    }
    return [];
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
    // Chỉ tạo mã QR khi chủ trọ đã khai báo tài khoản nhận tiền của chính mình. Không dùng tài khoản
    // mặc định: một mã QR trỏ tới tài khoản khác sẽ khiến khách thuê chuyển tiền nhầm người.
    const accountNo = (bankConfig.accountNumber || "").trim();
    if (!bankConfig.bankId || !accountNo) return "";
    const bankId = bankConfig.bankId;
    const accountName = encodeURIComponent(bankConfig.accountHolderName || "");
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
    occupancyRate: 0, // chưa có nguồn dữ liệu thật về tỷ lệ lấp đầy, giao diện không hiển thị chỉ số này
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
