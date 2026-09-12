"use client";

import React, { useState, useMemo } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { formatCurrency } from "@/lib/utils";
import { VIPTier } from "@/types/listing";
import { useGetListingPackagesQuery } from "@/store/api/catalogApi";
import { DEFAULT_TIER_CONFIG, DURATION_DAY_PRESETS } from "@/constants/package.constants";
import { Crown, Gem, ShieldCheck, Check } from "lucide-react";
import { toast } from "sonner";

interface UpgradeVipModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  onUpgradeSuccess?: (tier: VIPTier, days: number) => void;
}

const VIP_SELECTABLE_TIERS: VIPTier[] = ["VIP_DIAMOND", "VIP_GOLD", "VIP_SILVER"];

export const UpgradeVipModal: React.FC<UpgradeVipModalProps> = ({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  onUpgradeSuccess,
}) => {
  const { data: dbPackages } = useGetListingPackagesQuery();

  const [selectedTier, setSelectedTier] = useState<VIPTier>("VIP_DIAMOND");
  const [selectedDays, setSelectedDays] = useState<number>(7);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>({
    code: "VOUCHER_VIP_400K",
    title: "Giảm 400.000 đ / Gói VIP Vàng & Kim Cương",
    description: "Áp dụng cho gói VIP từ 7 ngày trở lên",
    discountAmount: 400000,
    remainingCount: 5,
    expiresAt: "15 ngày",
    type: "VIP",
  });
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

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
        if (pkg.tier && typeof pkg.dailyPrice === "number") {
          priceMap[pkg.tier] = pkg.dailyPrice;
        }
      });
    }

    return priceMap;
  }, [dbPackages]);

  const unitPrice = tierPricing[selectedTier] ?? DEFAULT_TIER_CONFIG[selectedTier].defaultDailyPrice;
  const rawSubtotal = unitPrice * selectedDays;
  const discountAmount = appliedVoucher?.discountAmount || 0;
  const finalTotal = Math.max(0, rawSubtotal - discountAmount);

  const handleConfirm = () => {
    toast.success(
      `Đã nâng cấp "${listingTitle}" lên gói ${DEFAULT_TIER_CONFIG[selectedTier].name} (${selectedDays} ngày) thành công!`
    );
    onUpgradeSuccess?.(selectedTier, selectedDays);
    onClose();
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

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Nâng cấp gói hiển thị VIP"
        description={listingTitle}
      >
        <div className="space-y-4">
          {/* 3 VIP Tiers Selection */}
          <div className="grid grid-cols-3 gap-2">
            {VIP_SELECTABLE_TIERS.map((tier) => {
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
            {appliedVoucher && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Voucher áp dụng ({appliedVoucher.code}):</span>
                <span>- {formatCurrency(discountAmount)}</span>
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
                {appliedVoucher ? appliedVoucher.code : "Chọn Voucher"}
              </span>
              <span className="text-slate-500">
                {appliedVoucher ? `(${appliedVoucher.title})` : "Áp dụng voucher để miễn phí"}
              </span>
            </div>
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

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              className="bg-[#e03c31] hover:bg-[#c82b21] font-bold"
            >
              Xác nhận thanh toán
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
