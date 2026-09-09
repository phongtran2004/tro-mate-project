"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Ticket, Check, Sparkles, Tag, Clock } from "lucide-react";
import { toast } from "sonner";

export interface VoucherItem {
  code: string;
  title: string;
  description: string;
  discountAmount?: number;
  discountPercent?: number;
  minOrder?: number;
  remainingCount?: number;
  expiresAt: string;
  type: "LISTING" | "PUSH" | "VIP" | "ALL";
}

export const AVAILABLE_VOUCHERS: VoucherItem[] = [
  {
    code: "VOUCHER_TROMATE_35K",
    title: "Giảm 35.000 đ / Tin đăng",
    description: "Áp dụng cho mọi lần đăng tin mới hoặc gia hạn tin",
    discountAmount: 35000,
    remainingCount: 15,
    expiresAt: "30 ngày",
    type: "LISTING",
  },
  {
    code: "VOUCHER_PUSH_10K",
    title: "Giảm 10.000 đ / Lượt Đẩy Tin",
    description: "Đưa tin đăng lên đầu trang tìm kiếm tức thì",
    discountAmount: 10000,
    remainingCount: 15,
    expiresAt: "30 ngày",
    type: "PUSH",
  },
  {
    code: "VOUCHER_VIP_400K",
    title: "Giảm 400.000 đ / Gói VIP Vàng & Kim Cương",
    description: "Áp dụng khi nâng cấp gói VIP hoặc mua hội viên",
    discountAmount: 400000,
    minOrder: 1000000,
    remainingCount: 1,
    expiresAt: "15 ngày",
    type: "VIP",
  },
  {
    code: "TROMATE2026",
    title: "Giảm 20% Tổng hóa đơn nạp & đăng tin",
    description: "Ưu đãi chào đón thành viên Trọ Mate 2026",
    discountPercent: 20,
    expiresAt: "60 ngày",
    type: "ALL",
  },
];

interface VoucherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectVoucher: (voucher: VoucherItem) => void;
  selectedVoucherCode?: string;
  filterType?: "LISTING" | "PUSH" | "VIP" | "ALL";
}

export function VoucherModal({
  isOpen,
  onClose,
  onSelectVoucher,
  selectedVoucherCode,
  filterType = "ALL",
}: VoucherModalProps) {
  const [customCode, setCustomCode] = useState("");

  const filteredVouchers = AVAILABLE_VOUCHERS.filter(
    (v) => filterType === "ALL" || v.type === "ALL" || v.type === filterType
  );

  const handleApplyCustomCode = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customCode.trim().toUpperCase();
    if (!trimmed) {
      toast.error("Vui lòng nhập mã khuyến mãi!");
      return;
    }

    const matched = AVAILABLE_VOUCHERS.find((v) => v.code === trimmed);
    if (matched) {
      onSelectVoucher(matched);
      toast.success(`Đã áp dụng thành công voucher ${matched.code}!`);
      onClose();
    } else {
      // Create a temporary 10% voucher for custom valid promo
      const newVoucher: VoucherItem = {
        code: trimmed,
        title: `Mã ưu đãi đặc biệt: ${trimmed}`,
        description: "Ưu đãi giảm 10% trực tiếp trên tổng hóa đơn thanh toán",
        discountPercent: 10,
        expiresAt: "Hôm nay",
        type: "ALL",
      };
      onSelectVoucher(newVoucher);
      toast.success(`Đã áp dụng thành công mã khuyến mãi ${trimmed} (-10%)!`);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <div className="flex items-center gap-2 text-slate-900">
          <Ticket className="w-5 h-5 text-[#e03c31]" />
          <span>Chọn mã khuyến mãi & Voucher</span>
        </div>
      }
      description="Áp dụng voucher ưu đãi để giảm trực tiếp chi phí dịch vụ"
    >
      <div className="space-y-4">
        {/* Input custom voucher code */}
        <form onSubmit={handleApplyCustomCode} className="flex gap-2">
          <div className="relative flex-1">
            <Tag className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Nhập mã ưu đãi (VD: TROMATE2026)..."
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 uppercase text-xs font-bold tracking-wider rounded-lg border border-slate-300 focus:border-[#e03c31] focus:bg-white outline-none"
            />
          </div>
          <Button type="submit" variant="primary" size="sm" className="bg-[#e03c31] text-xs font-bold px-4">
            Áp dụng
          </Button>
        </form>

        {/* Available Vouchers List */}
        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Vouchers có sẵn trong ví của bạn ({filteredVouchers.length}):</span>
          </div>

          {filteredVouchers.map((voucher) => {
            const isSelected = selectedVoucherCode === voucher.code;
            return (
              <div
                key={voucher.code}
                className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  isSelected
                    ? "bg-red-50/70 border-[#e03c31] ring-1 ring-red-200"
                    : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-2xs"
                }`}
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-xs text-[#e03c31] bg-red-100/70 px-2 py-0.5 rounded border border-red-200">
                      {voucher.code}
                    </span>
                    {voucher.remainingCount && (
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded">
                        Còn {voucher.remainingCount} lượt
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">{voucher.title}</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{voucher.description}</p>
                  <p className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> HSD: {voucher.expiresAt}
                  </p>
                </div>

                <Button
                  type="button"
                  variant={isSelected ? "primary" : "outline"}
                  size="sm"
                  onClick={() => {
                    onSelectVoucher(voucher);
                    toast.success(`Đã áp dụng voucher: ${voucher.code}`);
                    onClose();
                  }}
                  className={`shrink-0 text-xs font-bold px-3 py-1.5 ${
                    isSelected ? "bg-[#e03c31]" : "border-slate-300 text-slate-700 hover:border-[#e03c31] hover:text-[#e03c31]"
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1" /> Đã chọn
                    </>
                  ) : (
                    "Dùng ngay"
                  )}
                </Button>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <Button variant="secondary" size="sm" onClick={onClose} className="text-xs">
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
