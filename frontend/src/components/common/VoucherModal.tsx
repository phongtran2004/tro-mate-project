"use client";

import React, { useMemo } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Ticket, Check, Sparkles, Clock, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useGetMyVouchersQuery, useGetMyEntitlementQuery, MembershipVoucher } from "@/store/api/billingApi";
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
    description: `Dùng một lần cho dịch vụ đăng tin / VIP / đẩy tin`,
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
  filterType = "ALL",
}: VoucherModalProps) {
  const { isAuthenticated } = useAuth();
  const { data: apiVouchers = [], isLoading: isVouchersLoading, error } = useGetMyVouchersQuery(undefined, {
    skip: !isAuthenticated || !isOpen,
  });
  const { data: entitlement, isLoading: isEntitlementLoading } = useGetMyEntitlementQuery(undefined, {
    skip: !isAuthenticated || !isOpen,
  });

  const isLoading = isVouchersLoading || isEntitlementLoading;

  // Vé kích hoạt VIP miễn phí từ gói hội viên (chỉ áp dụng cho Đăng tin / Nâng cấp VIP)
  const freeQuotaItem: VoucherItem | null = useMemo(() => {
    if (!entitlement || entitlement.freeActivationsRemaining <= 0) return null;
    const tier = entitlement.allowedTier;
    const label =
      tier === "VIP_DIAMOND"
        ? "VIP Kim Cương"
        : tier === "VIP_GOLD"
        ? "VIP Vàng"
        : "VIP Bạc";

    return {
      code: "FREE_VIP_QUOTA",
      title: `Vé kích hoạt ${label} miễn phí`,
      description: `Đặc quyền hội viên: Miễn phí 100% khi đăng tin hoặc nâng cấp tin lên hạng ${label} (hoặc thấp hơn)`,
      discountPercent: 100,
      remainingCount: entitlement.freeActivationsRemaining,
      expiresAt: entitlement.subscriptionEndAt
        ? new Date(entitlement.subscriptionEndAt).toLocaleDateString("vi-VN")
        : "",
      type: "VIP",
    };
  }, [entitlement]);

  // Kiểm tra tính áp dụng của vé kích hoạt VIP
  // Vé kích hoạt VIP KHÔNG áp dụng cho Đẩy tin Spotlight (filterType === 'PUSH')
  const isFreeQuotaApplicable = filterType !== "PUSH";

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

  // Số lượng voucher có thể dùng trong ngữ cảnh hiện tại
  const applicableVouchersCount =
    voucherGroups.length + (freeQuotaItem && isFreeQuotaApplicable ? 1 : 0);
  const unapplicableCount = freeQuotaItem && !isFreeQuotaApplicable ? 1 : 0;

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
      description="Chọn voucher tiền mặt hoặc vé ưu đãi phù hợp với dịch vụ đang thực hiện"
    >
      <div className="space-y-4">
        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-8 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            <span className="text-sm">Đang tải voucher…</span>
          </div>
        )}

        {/* Error State */}
        {!isLoading && error && (
          <p className="text-xs text-rose-500 text-center py-4">
            Không thể tải voucher. Vui lòng thử lại.
          </p>
        )}

        {/* Empty State */}
        {!isLoading && !error && applicableVouchersCount === 0 && unapplicableCount === 0 && (
          <div className="text-center py-6 space-y-2">
            <Ticket className="w-10 h-10 text-slate-200 mx-auto" />
            <p className="text-xs text-slate-400">
              Bạn chưa có voucher nào. Mua gói hội viên VIP để nhận voucher ưu đãi.
            </p>
          </div>
        )}

        {!isLoading && (
          <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
            {/* === PHẦN 1: VOUCHER CÓ THỂ DÙNG === */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {applicableVouchersCount > 0
                    ? `Voucher có thể dùng (${applicableVouchersCount} ưu đãi):`
                    : "Không có voucher nào khả dụng cho dịch vụ này"}
                </span>
              </div>

              {/* 1.1 Vé kích hoạt VIP (Khi hợp lệ với ngữ cảnh VIP / Đăng tin) */}
              {freeQuotaItem && isFreeQuotaApplicable && (
                <div
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    selectedVoucherCode === "FREE_VIP_QUOTA"
                      ? "bg-red-50/70 border-[#e03c31] ring-1 ring-red-200"
                      : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-2xs"
                  }`}
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-white bg-[#e03c31] px-2 py-0.5 rounded-full shadow-2xs">
                        Miễn phí 100%
                      </span>
                      <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                        Còn {freeQuotaItem.remainingCount} lượt
                      </span>
                    </div>
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900">{freeQuotaItem.title}</h4>
                    <p className="text-[11px] text-slate-500">{freeQuotaItem.description}</p>
                    {freeQuotaItem.expiresAt && (
                      <p className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        HSD cùng gói: {freeQuotaItem.expiresAt}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant={selectedVoucherCode === "FREE_VIP_QUOTA" ? "primary" : "outline"}
                    size="sm"
                    onClick={() => {
                      onSelectVoucher(freeQuotaItem);
                      toast.success(`Đã chọn ${freeQuotaItem.title}`);
                      onClose();
                    }}
                    className={`shrink-0 text-xs font-bold px-3 py-1.5 ${
                      selectedVoucherCode === "FREE_VIP_QUOTA"
                        ? "bg-[#e03c31] text-white hover:bg-[#c82b21]"
                        : "border-slate-300 text-slate-700 hover:border-[#e03c31] hover:text-[#e03c31]"
                    }`}
                  >
                    {selectedVoucherCode === "FREE_VIP_QUOTA" ? (
                      <>
                        <Check className="w-3.5 h-3.5 mr-1" /> Đã chọn
                      </>
                    ) : (
                      "Dùng ngay"
                    )}
                  </Button>
                </div>
              )}

              {/* 1.2 Voucher tiền mặt (dùng cho mọi dịch vụ) */}
              {voucherGroups.map((group) => {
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

            {/* === PHẦN 2: VOUCHER KHÔNG ÁP DỤNG (Ví dụ Vé VIP khi đang ở modal Đẩy tin) === */}
            {freeQuotaItem && !isFreeQuotaApplicable && (
              <div className="space-y-2.5 pt-3 border-t border-slate-200/80">
                <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                  <span>Voucher không áp dụng (1 ưu đãi):</span>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 flex items-center justify-between gap-3 opacity-75">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-slate-500 bg-slate-200 px-2 py-0.5 rounded-full">
                        Miễn phí 100%
                      </span>
                      <span className="text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                        Không áp dụng cho đẩy tin
                      </span>
                    </div>
                    <h4 className="font-bold text-xs sm:text-sm text-slate-700">{freeQuotaItem.title}</h4>
                    <p className="text-[11px] text-slate-400 line-clamp-1">{freeQuotaItem.description}</p>
                    <p className="text-[11px] text-amber-700 font-medium">
                      * Chỉ áp dụng khi Đăng tin mới hoặc Nâng cấp gói hiển thị VIP
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled
                    className="shrink-0 text-xs font-semibold px-2.5 py-1.5 bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed hover:bg-slate-100"
                  >
                    Voucher không áp dụng
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <Button variant="secondary" size="sm" onClick={onClose} className="text-xs">
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
