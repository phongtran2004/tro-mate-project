"use client";

import React, { useState, useMemo } from "react";
import { X, Loader2, ArrowRight, Ticket, Wallet, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { VIPTier } from "@/types/listing";
import { useGetListingPackagesQuery } from "@/store/api/catalogApi";
import { useGetWalletMeQuery } from "@/store/api/billingApi";
import { useUpdateListingMutation, useUpgradeListingVipMutation } from "@/store/api/listingApi";
import { DEFAULT_TIER_CONFIG, DURATION_DAY_PRESETS } from "@/constants/package.constants";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { formatCurrency, cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import Link from "next/link";

interface RelistModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  onSuccess?: () => void;
}

const TIER_ORDER: Record<VIPTier, number> = {
  NORMAL: 0,
  VIP_SILVER: 1,
  VIP_GOLD: 2,
  VIP_DIAMOND: 3,
};

export function RelistModal({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  onSuccess,
}: RelistModalProps) {
  const { data: apiPackages } = useGetListingPackagesQuery();
  const { data: walletData, refetch: refetchWallet } = useGetWalletMeQuery(undefined, {
    skip: !isOpen,
    refetchOnMountOrArgChange: true,
  });
  const [updateListingApi, { isLoading: isUpdating }] = useUpdateListingMutation();
  const [upgradeVip, { isLoading: isUpgrading }] = useUpgradeListingVipMutation();
  const { refreshWallet } = useAuth();

  const [selectedTier, setSelectedTier] = useState<VIPTier>("NORMAL");
  const [selectedDays, setSelectedDays] = useState<number>(7);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  const isSubmitting = isUpdating || isUpgrading;
  const currentWalletBalance = walletData?.balance || 0;

  // Refetch wallet when modal opens
  React.useEffect(() => {
    if (isOpen) {
      refetchWallet();
      setSelectedTier("NORMAL");
      setSelectedDays(7);
      setAppliedVoucher(null);
    }
  }, [isOpen, refetchWallet]);

  const tierConfigs = useMemo(() => {
    const tiers: VIPTier[] = ["VIP_DIAMOND", "VIP_GOLD", "VIP_SILVER", "NORMAL"];
    return tiers.map((tier) => {
      const baseMeta = DEFAULT_TIER_CONFIG[tier];
      const apiPack = apiPackages?.find((p) => p.tier === tier);
      const dailyPrice = apiPack ? Number(apiPack.dailyPrice) : baseMeta.defaultDailyPrice;
      return { ...baseMeta, dailyPrice };
    });
  }, [apiPackages]);

  const selectedTierMeta = useMemo(() => {
    return tierConfigs.find((t) => t.tier === selectedTier) || tierConfigs[tierConfigs.length - 1];
  }, [tierConfigs, selectedTier]);

  const calculation = useMemo(() => {
    const dailyPrice = selectedTierMeta.dailyPrice;
    const days = selectedDays || 1;
    const baseTotal = dailyPrice * days;

    let durationDiscountPercent = 0;
    if (days >= 30) durationDiscountPercent = 10;
    else if (days >= 15) durationDiscountPercent = 5;

    const durationDiscountAmount = (baseTotal * durationDiscountPercent) / 100;

    let voucherDiscountAmount = 0;
    if (appliedVoucher) {
      if (appliedVoucher.discountAmount) {
        voucherDiscountAmount = appliedVoucher.discountAmount;
      } else if (appliedVoucher.discountPercent) {
        voucherDiscountAmount = (baseTotal * appliedVoucher.discountPercent) / 100;
      }
    }

    const finalTotal = Math.max(0, baseTotal - durationDiscountAmount - voucherDiscountAmount);
    const isWalletSufficient = currentWalletBalance >= finalTotal;
    const balanceShortage = Math.max(0, finalTotal - currentWalletBalance);

    return {
      dailyPrice,
      days,
      baseTotal,
      durationDiscountPercent,
      durationDiscountAmount,
      voucherDiscountAmount,
      finalTotal,
      isWalletSufficient,
      balanceShortage,
    };
  }, [selectedTierMeta, selectedDays, appliedVoucher, currentWalletBalance]);

  const handleSubmit = async () => {
    try {
      // Step 1: Republish the listing (change status to PUBLISHED with durationDays)
      await updateListingApi({
        id: listingId,
        body: {
          status: "PUBLISHED",
          durationDays: selectedDays,
        },
      }).unwrap();

      // Step 2: If a VIP tier is selected, upgrade the listing
      if (selectedTier !== "NORMAL") {
        try {
          await upgradeVip({
            id: listingId,
            targetTier: selectedTier,
            durationDays: selectedDays,
          }).unwrap();
        } catch (upgradeErr: any) {
          // Listing is already published, just warn about VIP failure
          toast.warning(
            upgradeErr?.data?.message || "Tin đã được đăng lại nhưng không thể nâng cấp VIP. Vui lòng thử nâng cấp sau."
          );
          refreshWallet?.();
          onSuccess?.();
          onClose();
          return;
        }
      }

      refreshWallet?.();
      toast.success("Đăng lại tin thành công!");
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể đăng lại tin. Vui lòng thử lại.");
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-5 pb-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center">
                <RefreshCw className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Đăng lại tin</h3>
                <p className="text-[11px] text-slate-500 truncate max-w-[280px]">{listingTitle}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="px-5 py-4 overflow-y-auto space-y-5 flex-1 min-h-0">
            {/* 1. CHỌN GÓI TIN */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-2.5">
                Chọn gói hiển thị
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {tierConfigs.map((pkg) => {
                  const isSelected = selectedTier === pkg.tier;
                  return (
                    <button
                      key={pkg.tier}
                      type="button"
                      onClick={() => setSelectedTier(pkg.tier)}
                      className={cn(
                        "p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer relative min-h-[110px] overflow-hidden",
                        isSelected
                          ? "border-[#e03c31] bg-red-50/50 ring-2 ring-red-200 shadow-xs"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                      )}
                    >
                      <div>
                        <span
                          className={cn(
                            "inline-block text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap mb-1.5",
                            pkg.badgeColor
                          )}
                        >
                          {pkg.name}
                        </span>

                        <div className="text-sm font-bold text-slate-900">
                          {pkg.dailyPrice === 0 ? "Miễn phí" : formatCurrency(pkg.dailyPrice)}
                          {pkg.dailyPrice > 0 && (
                            <span className="text-[11px] text-slate-400 font-normal"> /ngày</span>
                          )}
                        </div>

                        <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-2 leading-tight">
                          {pkg.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. THỜI GIAN & VOUCHER */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  Thời hạn hiển thị
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {DURATION_DAY_PRESETS.slice(0, 5).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setSelectedDays(days)}
                      className={cn(
                        "py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer text-center relative",
                        selectedDays === days
                          ? "border-[#e03c31] bg-[#e03c31] text-white shadow-xs font-bold"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      )}
                    >
                      {days === 30 && (
                        <span
                          className={cn(
                            "absolute -top-2 left-1/2 -translate-x-1/2 text-[9px] px-1 rounded-full font-bold shadow-2xs whitespace-nowrap",
                            selectedDays === days ? "bg-amber-300 text-slate-900" : "bg-red-500 text-white"
                          )}
                        >
                          -10%
                        </span>
                      )}
                      {days}
                      <span className="text-[10px] font-normal"> ngày</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Mã giảm giá */}
              {calculation.baseTotal > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-2">
                    Mã giảm giá
                  </label>
                  {appliedVoucher ? (
                    <div className="flex items-center gap-2 p-2 border border-emerald-200 bg-emerald-50 rounded-lg text-xs">
                      <Ticket className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-emerald-700 block truncate">
                          {appliedVoucher.code}
                        </span>
                        <span className="text-emerald-600 text-[11px]">
                          Giảm{" "}
                          {appliedVoucher.discountPercent
                            ? `${appliedVoucher.discountPercent}%`
                            : formatCurrency(appliedVoucher.discountAmount || 0)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAppliedVoucher(null)}
                        className="text-rose-500 font-bold hover:text-rose-700 cursor-pointer"
                      >
                        Bỏ
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={() => setIsVoucherModalOpen(true)}
                      className="p-2 border border-dashed border-slate-200 rounded-lg text-xs text-slate-400 text-center cursor-pointer hover:bg-slate-50"
                    >
                      Bấm để chọn mã giảm giá (nếu có)
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. CHI TIẾT THANH TOÁN */}
            {calculation.baseTotal > 0 ? (
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Thanh toán
                </label>
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>{selectedTierMeta.name} ({formatCurrency(calculation.dailyPrice)} × {calculation.days} ngày):</span>
                    <span className="font-semibold text-slate-900">{formatCurrency(calculation.baseTotal)}</span>
                  </div>
                  {calculation.voucherDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Giảm giá voucher:</span>
                      <span>-{formatCurrency(calculation.voucherDiscountAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-sm">
                    <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                    <span className="text-base font-bold text-[#e03c31]">
                      {formatCurrency(calculation.finalTotal)}
                    </span>
                  </div>
                </div>

                {/* Số dư ví */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Số dư ví Trọ Mate:</span>
                    <span className="font-bold text-slate-800">
                      {formatCurrency(currentWalletBalance)}
                    </span>
                  </div>
                  {!calculation.isWalletSufficient ? (
                    <Link
                      href="/nap-tien"
                      target="_blank"
                      className="px-3 py-1.5 rounded-lg bg-[#e03c31] text-white font-semibold hover:bg-[#c82b21] transition-colors text-xs inline-flex items-center gap-1 shadow-xs"
                    >
                      <span>Nạp tiền</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  ) : (
                    <span className="text-emerald-700 font-medium bg-emerald-100 px-2 py-0.5 rounded text-[11px]">
                      ✓ Số dư đủ
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                <p className="text-xs font-semibold text-emerald-800">
                  ✓ Đăng lại miễn phí với gói Tin Thường
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleSubmit}
              isLoading={isSubmitting}
              disabled={isSubmitting || (calculation.finalTotal > 0 && !calculation.isWalletSufficient)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Đăng lại tin
            </Button>
          </div>
        </div>
      </div>

      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        onSelectVoucher={(v: VoucherItem) => {
          setAppliedVoucher(v);
          setIsVoucherModalOpen(false);
        }}
      />
    </>
  );
}
