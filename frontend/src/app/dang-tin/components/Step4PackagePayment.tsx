"use client";

import React, { useMemo, useState } from "react";
import {
  Crown,
  CheckCircle2,
  Calendar,
  Ticket,
  Wallet,
  ArrowRight,
} from "lucide-react";
import { PostListingFormData, FormErrors } from "./types";
import {
  DEFAULT_TIER_CONFIG,
  DURATION_DAY_PRESETS,
  TierMeta,
} from "@/constants/package.constants";
import { VIPTier } from "@/types/listing";
import { useGetListingPackagesQuery } from "@/store/api/catalogApi";
import { useGetWalletMeQuery, useGetMyEntitlementQuery } from "@/store/api/billingApi";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { formatCurrency, cn } from "@/lib/utils";
import Link from "next/link";

interface Step4Props {
  formData: PostListingFormData;
  onChange: <K extends keyof PostListingFormData>(
    field: K,
    value: PostListingFormData[K]
  ) => void;
  errors: FormErrors;
  isEditMode?: boolean;
  currentTier?: VIPTier;
}

const TIER_ORDER: Record<VIPTier, number> = {
  NORMAL: 0,
  VIP_SILVER: 1,
  VIP_GOLD: 2,
  VIP_DIAMOND: 3,
};

export const Step4PackagePayment: React.FC<Step4Props> = ({
  formData,
  onChange,
  isEditMode = false,
  currentTier,
}) => {
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  const { data: apiPackages } = useGetListingPackagesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: walletData } = useGetWalletMeQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: entitlement } = useGetMyEntitlementQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const currentWalletBalance = walletData?.balance || 0;

  const tierConfigs = useMemo(() => {
    const list: (TierMeta & { dailyPrice: number })[] = [];
    const tiers: VIPTier[] = ["VIP_DIAMOND", "VIP_GOLD", "VIP_SILVER", "NORMAL"];

    tiers.forEach((tier) => {
      const baseMeta = DEFAULT_TIER_CONFIG[tier];
      const apiPack = apiPackages?.find((p) => p.tier === tier);
      const dailyPrice = apiPack ? Number(apiPack.dailyPrice) : baseMeta.defaultDailyPrice;

      list.push({
        ...baseMeta,
        dailyPrice,
      });
    });

    return list;
  }, [apiPackages]);

  const selectedTierMeta = useMemo(() => {
    return (
      tierConfigs.find((t) => t.tier === formData.selectedTier) ||
      tierConfigs[tierConfigs.length - 1]
    );
  }, [tierConfigs, formData.selectedTier]);

  const calculation = useMemo(() => {
    const dailyPrice = selectedTierMeta.dailyPrice;
    const days = formData.durationDays || 1;
    const baseTotal = dailyPrice * days;

    const membershipDiscountPercent = entitlement?.discountPercent || 0;
    const membershipDiscountAmount = formData.selectedTier !== "NORMAL"
      ? Math.round((baseTotal * membershipDiscountPercent) / 100)
      : 0;
    const afterMembershipDiscount = Math.max(0, baseTotal - membershipDiscountAmount);

    let durationDiscountPercent = 0;
    if (days >= 30) durationDiscountPercent = 10;
    else if (days >= 15) durationDiscountPercent = 5;

    const durationDiscountAmount = (afterMembershipDiscount * durationDiscountPercent) / 100;

    let voucherDiscountAmount = 0;
    if (formData.voucher) {
      if (formData.voucher.discountAmount) {
        voucherDiscountAmount = formData.voucher.discountAmount;
      } else if (formData.voucher.discountPercent) {
        voucherDiscountAmount = (afterMembershipDiscount * formData.voucher.discountPercent) / 100;
      }
    }

    const finalTotal = Math.max(
      0,
      afterMembershipDiscount - durationDiscountAmount - voucherDiscountAmount
    );

    const isWalletSufficient = currentWalletBalance >= finalTotal;
    const balanceShortage = Math.max(0, finalTotal - currentWalletBalance);

    return {
      dailyPrice,
      days,
      baseTotal,
      membershipDiscountPercent,
      membershipDiscountAmount,
      durationDiscountPercent,
      durationDiscountAmount,
      voucherDiscountAmount,
      finalTotal,
      isWalletSufficient,
      balanceShortage,
    };
  }, [selectedTierMeta, formData.durationDays, formData.voucher, currentWalletBalance, formData.selectedTier, entitlement]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-6">
      {/* 1. CHỌN GÓI TIN */}
      <div>
        <label className="block text-xs font-semibold text-slate-800 mb-3">
          Chọn gói hiển thị
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {tierConfigs
            .filter((pkg) => {
              // In edit mode, hide tiers lower than current
              if (isEditMode && currentTier) {
                return TIER_ORDER[pkg.tier] >= TIER_ORDER[currentTier];
              }
              return true;
            })
            .map((pkg) => {
            const isSelected = formData.selectedTier === pkg.tier;
            const isCurrentTier = isEditMode && currentTier === pkg.tier;

            return (
              <button
                key={pkg.tier}
                type="button"
                onClick={() => onChange("selectedTier", pkg.tier)}
                className={cn(
                  "p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer relative min-h-[120px] overflow-hidden",
                  isSelected
                    ? "border-[#e03c31] bg-red-50/50 ring-2 ring-red-200 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                )}
              >
                <div>
                  <span
                    className={cn(
                      "inline-block text-[10px] font-bold px-2 py-1 rounded whitespace-nowrap mb-1.5",
                      pkg.badgeColor
                    )}
                  >
                    {pkg.name}
                  </span>

                  {isCurrentTier && (
                    <span className="block text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-200 w-fit mb-1.5">
                      Gói hiện tại
                    </span>
                  )}

                  <div className="text-sm font-bold text-slate-900">
                    {formatCurrency(pkg.dailyPrice)}
                    <span className="text-[11px] text-slate-400 font-normal"> /ngày</span>
                  </div>

                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-tight">
                    {pkg.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Trong chế độ chỉnh sửa tin và chọn cùng gói hiện tại: Cho phép lựa chọn Giữ nguyên hạn tin hoặc Gia hạn thêm */}
      {isEditMode && currentTier && formData.selectedTier === currentTier && (
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <label className="block text-xs font-semibold text-slate-800">
            Tùy chọn gia hạn cho gói {selectedTierMeta.name}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onChange("isRenewing", false)}
              className={cn(
                "p-3 rounded-xl border text-left transition-all cursor-pointer relative",
                !formData.isRenewing
                  ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-200 shadow-xs"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs text-slate-900">Giữ nguyên hạn tin hiện tại</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">Miễn phí 0đ</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Chỉ cập nhật nội dung bài đăng, không phát sinh chi phí.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChange("isRenewing", true)}
              className={cn(
                "p-3 rounded-xl border text-left transition-all cursor-pointer relative",
                formData.isRenewing
                  ? "border-[#e03c31] bg-red-50/70 ring-2 ring-red-200 shadow-xs"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs text-slate-900">Gia hạn thêm gói này</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-[#e03c31]">Cộng dồn ngày</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Gia hạn thời gian hiển thị, áp dụng voucher giảm giá & thanh toán.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Nếu giữ nguyên hạn tin (0đ) → hiện thông báo xác nhận */}
      {isEditMode && currentTier && formData.selectedTier === currentTier && !formData.isRenewing ? (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-1">
          <p className="text-sm font-bold text-emerald-800">
            ✓ Giữ nguyên gói hiện tại
          </p>
          <p className="text-[11px] text-emerald-600">
            Không phát sinh thêm chi phí. Bấm &quot;Lưu thay đổi&quot; để cập nhật thông tin bài đăng.
          </p>
        </div>
      ) : (
        <>
          {/* 2. THỜI GIAN & KHUYẾN MÃI */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-2">
                Thời hạn hiển thị
              </label>
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {DURATION_DAY_PRESETS.slice(0, 5).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => onChange("durationDays", days)}
                    className={cn(
                      "py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer text-center relative",
                      formData.durationDays === days
                        ? "border-[#e03c31] bg-[#e03c31] text-white shadow-xs font-bold"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    {days === 30 && (
                      <span
                        className={cn(
                          "absolute -top-2 left-1/2 -translate-x-1/2 text-[9px] px-1 rounded-full font-bold shadow-2xs whitespace-nowrap",
                          formData.durationDays === days ? "bg-amber-300 text-slate-900" : "bg-red-500 text-white"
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

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-2">
                Chọn voucher giảm giá
              </label>
              {formData.voucher ? (
                <div className="flex items-center gap-2 p-2 border border-emerald-200 bg-emerald-50 rounded-lg text-xs">
                  <Ticket className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="font-bold text-emerald-700 block truncate">
                      {formData.voucher.code === "FREE_VIP_QUOTA"
                        ? "Vé VIP Hội viên (Miễn phí 100%)"
                        : formData.voucher.code}
                    </span>
                    <span className="text-emerald-600 text-[11px]">
                      {formData.voucher.code === "FREE_VIP_QUOTA"
                        ? "Miễn phí 100% gói tin"
                        : `Giảm ${
                            formData.voucher.discountPercent
                              ? `${formData.voucher.discountPercent}%`
                              : formatCurrency(formData.voucher.discountAmount || 0)
                          }`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChange("voucher", null)}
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
                  Bấm để chọn voucher giảm giá (nếu có)
                </div>
              )}
            </div>
          </div>

          {/* 3. CHI TIẾT THANH TOÁN */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <label className="block text-xs font-semibold text-slate-800">
              Thanh toán
            </label>

            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>{selectedTierMeta.name} ({formatCurrency(calculation.dailyPrice)} × {calculation.days} ngày):</span>
                <span className="font-semibold text-slate-900">{formatCurrency(calculation.baseTotal)}</span>
              </div>

              {calculation.membershipDiscountAmount > 0 && (
                <div className="flex justify-between items-center text-amber-800 font-bold bg-amber-50/90 px-2.5 py-1.5 rounded-lg border border-amber-200">
                  <span className="flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    Ưu đãi Hội viên {entitlement?.packageName ? `(${entitlement.packageName})` : ""} (-{calculation.membershipDiscountPercent}%):
                  </span>
                  <span className="text-amber-700">- {formatCurrency(calculation.membershipDiscountAmount)}</span>
                </div>
              )}

              {calculation.durationDiscountAmount > 0 && (
                <div className="flex justify-between text-blue-600 font-medium">
                  <span>Chiết khấu thời lượng (-{calculation.durationDiscountPercent}%):</span>
                  <span>-{formatCurrency(calculation.durationDiscountAmount)}</span>
                </div>
              )}

              {calculation.voucherDiscountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Giảm giá voucher:</span>
                  <span>-{formatCurrency(calculation.voucherDiscountAmount)}</span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-sm">
                <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                <span className="text-base font-bold text-[#e03c31]">
                  {calculation.finalTotal === 0 ? "0 đ (Miễn phí)" : formatCurrency(calculation.finalTotal)}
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

              {calculation.finalTotal > 0 && !calculation.isWalletSufficient && (
                <Link
                  href="/bang-gia?action=nap-tien"
                  target="_blank"
                  className="px-3 py-1.5 rounded-lg bg-[#e03c31] text-white font-semibold hover:bg-[#c82b21] transition-colors text-xs inline-flex items-center gap-1 shadow-xs"
                >
                  <span>Nạp tiền ngay</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              )}

              {calculation.finalTotal > 0 && calculation.isWalletSufficient && (
                <span className="text-emerald-700 font-medium bg-emerald-100 px-2 py-0.5 rounded text-[11px]">
                  ✓ Số dư đủ thanh toán
                </span>
              )}
            </div>
          </div>
        </>
      )}

      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        onSelectVoucher={(v: VoucherItem) => {
          onChange("voucher", v);
          setIsVoucherModalOpen(false);
        }}
        filterType="LISTING"
      />
    </div>
  );
};

