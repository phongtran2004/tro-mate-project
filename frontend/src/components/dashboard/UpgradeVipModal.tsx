"use client";

import React, { useState, useMemo } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { formatCurrency } from "@/lib/utils";
import { VIPTier } from "@/types/listing";
import { useGetListingPackagesQuery } from "@/store/api/catalogApi";
import { useUpgradeListingVipMutation } from "@/store/api/listingApi";
import { useGetWalletMeQuery, useGetMyEntitlementQuery } from "@/store/api/billingApi";
import { DEFAULT_TIER_CONFIG, DURATION_DAY_PRESETS } from "@/constants/package.constants";
import { Crown, Gem, ShieldCheck, Check, Loader2, AlertCircle, Wallet } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

interface UpgradeVipModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  currentTier: VIPTier;
  onUpgradeSuccess?: (tier: VIPTier, days: number) => void;
}

/** Thứ tự hạng VIP từ thấp đến cao */
const TIER_ORDER: VIPTier[] = ["NORMAL", "VIP_SILVER", "VIP_GOLD", "VIP_DIAMOND"];
const TIER_PRIORITY: Record<VIPTier, number> = {
  NORMAL: 0,
  VIP_SILVER: 1,
  VIP_GOLD: 2,
  VIP_DIAMOND: 3,
};

export const UpgradeVipModal: React.FC<UpgradeVipModalProps> = ({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  currentTier,
  onUpgradeSuccess,
}) => {
  const { data: dbPackages, refetch: refetchPackages } = useGetListingPackagesQuery(undefined, {
    skip: !isOpen,
    refetchOnMountOrArgChange: true,
  });
  const { data: walletData, refetch: refetchWallet } = useGetWalletMeQuery(undefined, {
    skip: !isOpen,
    refetchOnMountOrArgChange: true,
  });
  const { data: entitlement, refetch: refetchEntitlement } = useGetMyEntitlementQuery(undefined, {
    skip: !isOpen,
    refetchOnMountOrArgChange: true,
  });
  const [upgradeVip, { isLoading: isUpgrading }] = useUpgradeListingVipMutation();
  const { refreshWallet } = useAuth();

  // Cho phép chọn các hạng cao hơn hoặc bằng hạng hiện tại (hỗ trợ nâng cấp và gia hạn cùng hạng)
  const availableTiers = useMemo(() => {
    const currentPriority = TIER_PRIORITY[currentTier];
    return TIER_ORDER.filter(
      (tier) => TIER_PRIORITY[tier] >= currentPriority && tier !== "NORMAL"
    ) as VIPTier[];
  }, [currentTier]);

  // Mặc định chọn hạng hiện tại nếu có, hoặc hạng cao nhất
  const [selectedTier, setSelectedTier] = useState<VIPTier>(
    availableTiers.includes(currentTier) && currentTier !== "NORMAL"
      ? currentTier
      : availableTiers.length > 0
      ? availableTiers[availableTiers.length - 1]
      : "VIP_DIAMOND"
  );
  const [selectedDays, setSelectedDays] = useState<number>(7);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Ensure selectedTier is valid when availableTiers change
  React.useEffect(() => {
    if (availableTiers.length > 0 && !availableTiers.includes(selectedTier)) {
      setSelectedTier(availableTiers[availableTiers.length - 1]);
    }
  }, [availableTiers, selectedTier]);

  // Refetch wallet balance, packages and entitlement every time modal opens
  React.useEffect(() => {
    if (isOpen) {
      refetchWallet();
      refetchPackages();
      refetchEntitlement();
    }
  }, [isOpen, refetchWallet, refetchPackages, refetchEntitlement]);

  // Derive daily price dynamically from DB catalog API with fallback to config constants
  const tierPricing = useMemo(() => {
    const priceMap: Record<VIPTier, number> = {
      VIP_DIAMOND: DEFAULT_TIER_CONFIG.VIP_DIAMOND.defaultDailyPrice,
      VIP_GOLD: DEFAULT_TIER_CONFIG.VIP_GOLD.defaultDailyPrice,
      VIP_SILVER: DEFAULT_TIER_CONFIG.VIP_SILVER.defaultDailyPrice,
      NORMAL: DEFAULT_TIER_CONFIG.NORMAL.defaultDailyPrice,
    };

    if (dbPackages && Array.isArray(dbPackages)) {
      dbPackages.forEach((pkg) => {
        const p = Number(pkg.dailyPrice);
        if (pkg.tier && !isNaN(p)) {
          priceMap[pkg.tier] = p;
        }
      });
    }

    return priceMap;
  }, [dbPackages]);

  const unitPrice = tierPricing[selectedTier] ?? DEFAULT_TIER_CONFIG[selectedTier].defaultDailyPrice;
  const rawSubtotal = unitPrice * selectedDays;

  // Chiết khấu đặc quyền Hội viên VIP
  const membershipDiscountPercent = entitlement?.discountPercent || 0;
  const membershipDiscountAmount = Math.round((rawSubtotal * membershipDiscountPercent) / 100);
  const afterMembershipDiscount = Math.max(0, rawSubtotal - membershipDiscountAmount);

  // Hỗ trợ giảm theo voucher sau khi đã trừ chiết khấu hội viên
  const voucherDiscountAmount = appliedVoucher
    ? (appliedVoucher.discountAmount || 0) + Math.round(afterMembershipDiscount * ((appliedVoucher.discountPercent || 0) / 100))
    : 0;

  const finalTotal = Math.max(0, afterMembershipDiscount - voucherDiscountAmount);
  const walletBalance = walletData?.balance ?? 0;
  const isInsufficientBalance = walletBalance < finalTotal;

  const handleConfirm = async () => {
    if (isUpgrading) return;

    try {
      const result = await upgradeVip({
        id: listingId,
        targetTier: selectedTier,
        durationDays: selectedDays,
        voucherCode: appliedVoucher?.code,
      }).unwrap();

      const isRenew = selectedTier === currentTier;
      toast.success(
        `Đã ${isRenew ? "gia hạn" : "nâng cấp"} "${listingTitle}" ${isRenew ? "thêm" : "lên gói"} ${DEFAULT_TIER_CONFIG[selectedTier].name} (${selectedDays} ngày) thành công! Số dư ví: ${formatCurrency(result.wallet.newBalance)}`
      );
      // Cập nhật số dư ví realtime trên toàn app (header, sidebar...)
      await refreshWallet();
      onUpgradeSuccess?.(selectedTier, selectedDays);
      onClose();
    } catch (err: any) {
      const message =
        err?.data?.message || err?.data?.data?.message || "Thao tác gói VIP thất bại. Vui lòng thử lại.";
      toast.error(message);
    }
  };

  const getTierIcon = (tier: VIPTier) => {
    switch (tier) {
      case "VIP_DIAMOND":
        return <Gem className="w-4 h-4 text-white" />;
      case "VIP_GOLD":
        return <Crown className="w-4 h-4 text-white" />;
      case "VIP_SILVER":
        return <ShieldCheck className="w-4 h-4 text-white" />;
      default:
        return null;
    }
  };

  // Nếu không còn hạng nào khả dụng
  if (availableTiers.length === 0) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Nâng cấp & Gia hạn gói hiển thị VIP"
        description={listingTitle}
      >
        <div className="py-8 text-center">
          <Gem className="w-12 h-12 mx-auto text-red-500 mb-3" />
          <p className="text-sm font-semibold text-slate-900">
            Tin đăng thường không khả dụng để nâng cấp trong modal này.
          </p>
          <Button variant="secondary" size="sm" onClick={onClose} className="mt-4">
            Đóng
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Nâng cấp & Gia hạn gói hiển thị VIP"
        description={listingTitle}
      >
        <div className="space-y-4">
          {/* Current tier indicator */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-xs">
            <span className="text-slate-500">Hạng hiện tại:</span>
            <span className={`font-bold ${DEFAULT_TIER_CONFIG[currentTier].textColor}`}>
              {DEFAULT_TIER_CONFIG[currentTier].name}
            </span>
            <span className="text-slate-400 ml-auto">→ Chọn gói muốn gia hạn hoặc nâng cấp</span>
          </div>

          {/* VIP Tiers Selection — chỉ hiện hạng cao hơn hiện tại */}
          <div className={`grid gap-2 ${availableTiers.length === 1 ? "grid-cols-1" : availableTiers.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
            {availableTiers.map((tier) => {
              const meta = DEFAULT_TIER_CONFIG[tier];
              const daily = tierPricing[tier];
              const isSelected = selectedTier === tier;

              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSelectedTier(tier)}
                  className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer relative ${
                    isSelected
                      ? `${meta.borderColor} ${meta.bgColor} ${meta.textColor} ring-2 ring-red-100 shadow-xs font-bold`
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`p-1 rounded-md ${meta.badgeColor}`}>
                      {getTierIcon(tier)}
                    </span>
                    {isSelected && (
                      <div className="w-4 h-4 rounded-full bg-[#e03c31] text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                  <p className="font-bold">{meta.name}</p>
                  <p className="text-[11px] font-semibold mt-0.5">
                    {formatCurrency(daily)}/ngày
                  </p>
                  <p className="text-[10px] text-slate-500 line-clamp-1 mt-1 font-normal">
                    {meta.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Number of Days Selection (Flexible: >= 1 day) */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">
                Chọn số ngày đăng (tối thiểu 1 ngày):
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={selectedDays}
                  onChange={(e) => setSelectedDays(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded-md text-center font-bold text-slate-900 focus:border-[#e03c31] outline-none"
                />
                <span className="text-slate-500 font-medium">ngày</span>
              </div>
            </div>

            {/* Quick preset buttons */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {DURATION_DAY_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDays(d)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    selectedDays === d
                      ? "bg-slate-900 text-white font-bold"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {d} ngày
                </button>
              ))}
            </div>
          </div>

          {/* Wallet Balance Info */}
          <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            isInsufficientBalance
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}>
            <Wallet className="w-4 h-4 flex-shrink-0" />
            <span>Số dư ví: <strong>{formatCurrency(walletBalance)}</strong></span>
            {isInsufficientBalance && (
              <span className="ml-auto flex items-center gap-1 text-red-600 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" />
                Không đủ số dư
              </span>
            )}
          </div>

          {/* Price Breakdown Calculation */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Đơn giá gói:</span>
              <span className="font-bold text-slate-900">{formatCurrency(unitPrice)} / ngày</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Thời lượng đăng:</span>
              <span className="font-bold text-slate-900">{selectedDays} ngày</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Tạm tính ({selectedDays} × {formatCurrency(unitPrice)}):</span>
              <span className="font-bold text-slate-900">{formatCurrency(rawSubtotal)}</span>
            </div>
            {membershipDiscountAmount > 0 && (
              <div className="flex justify-between items-center text-amber-800 font-bold bg-amber-50/90 px-2.5 py-1.5 rounded-lg border border-amber-200 text-xs">
                <span className="flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  Ưu đãi Hội viên {entitlement?.packageName ? `(${entitlement.packageName})` : ""} (-{membershipDiscountPercent}%):
                </span>
                <span className="text-amber-700 shrink-0">- {formatCurrency(membershipDiscountAmount)}</span>
              </div>
            )}
            {appliedVoucher && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>
                  {appliedVoucher.code === "FREE_VIP_QUOTA"
                    ? "Vé kích hoạt VIP miễn phí:"
                    : `Voucher áp dụng (${appliedVoucher.code}):`}
                </span>
                <span>- {formatCurrency(voucherDiscountAmount)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
              <span className="font-bold text-slate-900">Tổng thanh toán:</span>
              <span className="text-base font-bold text-emerald-600">
                {finalTotal === 0 ? "0 đ (Miễn phí)" : formatCurrency(finalTotal)}
              </span>
            </div>
          </div>

          {/* Voucher Box */}
          <div className="p-3 rounded-xl border border-dashed border-red-200 bg-red-50/50 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-[#e03c31]">
                {appliedVoucher
                  ? appliedVoucher.code === "FREE_VIP_QUOTA"
                    ? "Vé VIP Hội viên"
                    : appliedVoucher.code
                  : "Chọn Voucher"}
              </span>
              <span className="text-slate-500">
                {appliedVoucher ? `(${appliedVoucher.title})` : "Áp dụng voucher để miễn phí"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {appliedVoucher && (
                <button
                  type="button"
                  onClick={() => setAppliedVoucher(null)}
                  className="text-[11px] text-slate-500 hover:text-red-600 hover:underline px-1 py-1"
                >
                  Bỏ chọn
                </button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsVoucherModalOpen(true)}
                className="text-xs border-[#e03c31] text-[#e03c31] hover:bg-red-50"
              >
                {appliedVoucher ? "Đổi mã" : "Chọn voucher"}
              </Button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={isUpgrading}>
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              disabled={isUpgrading || isInsufficientBalance}
              className="bg-[#e03c31] hover:bg-[#c82b21] font-bold disabled:opacity-50"
            >
              {isUpgrading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Đang xử lý...
                </span>
              ) : finalTotal === 0 ? (
                "Xác nhận nâng cấp (Miễn phí 100%)"
              ) : (
                "Xác nhận thanh toán"
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Embedded Voucher Selector Modal */}
      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        onSelectVoucher={(v) => setAppliedVoucher(v)}
        selectedVoucherCode={appliedVoucher?.code}
        filterType="VIP"
      />
    </>
  );
};
