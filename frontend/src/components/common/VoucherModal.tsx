"use client";

import React, { useMemo } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Ticket, Check, Sparkles, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useGetMyVouchersQuery, MembershipVoucher } from "@/store/api/billingApi";
import { useAuth } from "@/context/AuthContext";
import { formatCurrency } from "@/lib/utils";

// Legacy VoucherItem kept for compatibility with existing callers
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

/** @deprecated Use MembershipVoucher directly — kept for backwards-compat only */
export const AVAILABLE_VOUCHERS: VoucherItem[] = [];

interface VoucherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectVoucher: (voucher: VoucherItem) => void;
  selectedVoucherCode?: string;
  filterType?: "LISTING" | "PUSH" | "VIP" | "ALL";
}

/** Convert a real MembershipVoucher to the legacy VoucherItem shape expected by callers. */
function toVoucherItem(v: MembershipVoucher): VoucherItem {
  return {
    code: v.id,
    title: `Voucher giảm ${formatCurrency(v.amount)}`,
    description: `Dùng một lần cho dịch vụ đăng tin / VIP`,
    discountAmount: v.amount,
    expiresAt: new Date(v.expiresAt).toLocaleDateString("vi-VN"),
    type: "ALL",
  };
}

type VoucherGroup = {
  amount: number;
  vouchers: MembershipVoucher[];
  representative: MembershipVoucher;
};

export function VoucherModal({
  isOpen,
  onClose,
  onSelectVoucher,
  selectedVoucherCode,
}: VoucherModalProps) {
  const { isAuthenticated } = useAuth();
  const { data: apiVouchers = [], isLoading, error } = useGetMyVouchersQuery(undefined, {
    skip: !isAuthenticated || !isOpen,
  });
  const voucherGroups = useMemo<VoucherGroup[]>(() => {
    const groups = new Map<number, MembershipVoucher[]>();
    apiVouchers.forEach((voucher) => {
      const group = groups.get(voucher.amount) || [];
      group.push(voucher);
      groups.set(voucher.amount, group);
    });
    return [...groups.entries()]
      .map(([amount, vouchers]) => ({
        amount,
        vouchers: [...vouchers].sort(
          (a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime(),
        ),
        representative: [...vouchers].sort(
          (a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime(),
        )[0],
      }))
      .sort((a, b) => a.representative.expiresAt.localeCompare(b.representative.expiresAt));
  }, [apiVouchers]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <div className="flex items-center gap-2 text-slate-900">
          <Ticket className="w-5 h-5 text-[#e03c31]" />
          <span>Voucher thành viên của bạn</span>
        </div>
      }
      description="Mỗi voucher chỉ dùng được 1 lần, áp dụng cho dịch vụ đăng tin / VIP"
    >
      <div className="space-y-4">
        {/* Voucher list from API */}
        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>
              {isLoading
                ? "Đang tải voucher…"
                : apiVouchers.length > 0
                ? `Voucher có thể dùng (${apiVouchers.length} voucher):`
                : "Bạn chưa có voucher nào."}
            </span>
          </div>

          {isLoading && (
            <div className="flex items-center justify-center py-8 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
              <span className="text-sm">Đang tải…</span>
            </div>
          )}

          {!isLoading && error && (
            <p className="text-xs text-rose-500 text-center py-4">
              Không thể tải voucher. Vui lòng thử lại.
            </p>
          )}

          {!isLoading && !error && apiVouchers.length === 0 && (
            <div className="text-center py-6 space-y-2">
              <Ticket className="w-10 h-10 text-slate-200 mx-auto" />
              <p className="text-xs text-slate-400">
                Mua gói hội viên VIP Pro hoặc Kim Cương để nhận voucher dịch vụ.
              </p>
            </div>
          )}

          {!isLoading &&
            voucherGroups.map((group) => {
              const voucher = group.representative;
              const vItem = toVoucherItem(voucher);
              const isSelected = group.vouchers.some((item) => item.id === selectedVoucherCode);
              return (
                <div
                  key={voucher.amount}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isSelected
                      ? "bg-red-50/70 border-[#e03c31] ring-1 ring-red-200"
                      : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-2xs"
                  }`}
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-xs text-[#e03c31] bg-red-100/70 px-2 py-0.5 rounded border border-red-200">
                        {formatCurrency(voucher.amount)}
                      </span>
                      <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 rounded">
                        {group.vouchers.length} voucher
                      </span>
                    </div>
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900">{vItem.title}</h4>
                    <p className="text-[11px] text-slate-500">{vItem.description}</p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      HSD gần nhất: {new Date(voucher.expiresAt).toLocaleDateString("vi-VN")}
                    </p>
                    {group.vouchers.length > 1 && (
                      <p className="text-[10px] text-slate-400">
                        Các hạn còn lại: {group.vouchers.slice(1).map((item) => new Date(item.expiresAt).toLocaleDateString("vi-VN")).join(", ")}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant={isSelected ? "primary" : "outline"}
                    size="sm"
                    onClick={() => {
                      onSelectVoucher(vItem);
                      toast.success(`Đã chọn voucher ${formatCurrency(voucher.amount)}`);
                      onClose();
                    }}
                    className={`shrink-0 text-xs font-bold px-3 py-1.5 ${
                      isSelected
                        ? "bg-[#e03c31]"
                        : "border-slate-300 text-slate-700 hover:border-[#e03c31] hover:text-[#e03c31]"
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
