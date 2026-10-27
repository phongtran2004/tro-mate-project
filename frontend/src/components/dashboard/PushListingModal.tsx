"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { formatCurrency } from "@/lib/utils";
import {
  useGetBoostQuotaQuery,
  useBoostListingMutation,
} from "@/store/api/listingApi";
import { Zap, Sparkles, Clock, Wallet, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface PushListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  onPushSuccess?: () => void;
}

export const PushListingModal: React.FC<PushListingModalProps> = ({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  onPushSuccess,
}) => {
  const { data: quota, isLoading: isQuotaLoading, refetch: refetchQuota } = useGetBoostQuotaQuery(
    undefined,
    { skip: !isOpen }
  );

  const [boostListing, { isLoading: isBoosting }] = useBoostListingMutation();

  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  const standardFee = quota?.standardPrice || 5000;
  const isFree = (quota?.freeBoostsRemaining || 0) > 0;

  const discount = isFree
    ? standardFee
    : appliedVoucher
    ? Math.min(standardFee, appliedVoucher.discountAmount || 0)
    : 0;

  const finalPrice = isFree ? 0 : Math.max(0, standardFee - discount);
  const walletBalance = quota?.walletBalance || 0;
  const isBalanceSufficient = isFree || walletBalance >= finalPrice;

  const handleConfirm = async () => {
    try {
      const res = await boostListing({
        id: listingId,
        voucherCode: appliedVoucher?.code,
      }).unwrap();

      toast.success(res.message || "Đẩy tin Spotlight 60 phút thành công!");
      refetchQuota();
      onPushSuccess?.();
      onClose();
    } catch (err: any) {
      console.error("Boost error:", err);
      const errMsg =
        err?.data?.message ||
        err?.message ||
        "Có lỗi xảy ra khi đẩy tin. Vui lòng thử lại sau.";
      toast.error(Array.isArray(errMsg) ? errMsg.join(", ") : errMsg);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="⚡ Đẩy tin lên Top 1 Tìm Kiếm"
        description="Làm mới thời gian đăng, đưa bài của bạn nhảy ngay lên vị trí đầu tiên trong danh mục"
      >
        <div className="space-y-4">
          {/* Spotlight Highlight Banner */}
          <div className="p-3 bg-red-50/80 border border-red-200 rounded-xl flex items-start gap-2.5">
            <div className="p-1.5 bg-[#e03c31] text-white rounded-lg shrink-0 mt-0.5 shadow-xs">
              <Zap className="w-4 h-4 fill-white" />
            </div>
            <div className="text-xs space-y-1">
              <p className="font-bold text-slate-900 flex items-center gap-1.5">
                <span>Đẩy tin lên đầu trang</span>
                <span className="bg-red-100 text-[#e03c31] text-[10px] px-1.5 py-0.5 rounded-full font-semibold border border-red-200">
                  Hiệu lực 60 phút
                </span>
              </p>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Bài đăng sẽ được làm mới thời gian đăng ngay lập tức lên đầu danh sách và gắn huy hiệu <strong className="text-slate-900">Đang đẩy tin</strong>, giúp tiếp cận khách thuê trọ nhanh gấp 3 lần.
              </p>
            </div>
          </div>

          {/* Target Listing Info */}
          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
            <span className="text-slate-400 block text-[11px] mb-0.5">Tin đăng áp dụng:</span>
            <p className="font-bold text-slate-800 line-clamp-1">{listingTitle}</p>
          </div>

          {/* Pricing & Free Quota Breakdown */}
          {isQuotaLoading ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin mr-2" /> Đang kiểm tra lượt miễn phí...
            </div>
          ) : (
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
              {/* Lượt miễn phí */}
              <div className="flex justify-between items-center pb-2 border-b border-slate-200/80">
                <span className="text-slate-600 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {quota?.quotaPeriod === "month"
                    ? "Lượt đẩy miễn phí tháng này:"
                    : "Lượt đẩy miễn phí hôm nay:"}
                </span>
                <span className={`font-bold px-2 py-0.5 rounded-full text-[11px] ${
                  isFree
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "bg-slate-200 text-slate-600"
                }`}>
                  {quota?.freeBoostsRemaining || 0} / {quota?.freeBoostsLimit || (quota?.quotaPeriod === "month" ? 3 : 1)} lượt
                </span>
              </div>

              {/* Chi phí */}
              <div className="flex justify-between items-center text-slate-600">
                <span>Phí dịch vụ Spotlight chuẩn:</span>
                <span className="font-semibold text-slate-800 line-through">
                  {formatCurrency(standardFee)}
                </span>
              </div>

              {isFree ? (
                <div className="flex justify-between items-center text-emerald-600 font-bold">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    Ưu đãi lượt đẩy miễn phí:
                  </span>
                  <span>- {formatCurrency(standardFee)}</span>
                </div>
              ) : appliedVoucher ? (
                <div className="flex justify-between items-center text-emerald-600 font-bold">
                  <span>Voucher ({appliedVoucher.code}):</span>
                  <span>- {formatCurrency(discount)}</span>
                </div>
              ) : null}

              <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                <span className="font-bold text-slate-900 text-sm">Tổng thanh toán:</span>
                <span className="text-lg font-extrabold text-emerald-600">
                  {finalPrice === 0 ? "0 đ (Miễn phí)" : formatCurrency(finalPrice)}
                </span>
              </div>
            </div>
          )}

          {/* Voucher Box (only when not free) */}
          {!isFree && (
            <div className="p-3 rounded-xl border border-dashed border-red-200 bg-red-50/50 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#e03c31]">
                  {appliedVoucher ? appliedVoucher.code : "Chọn Voucher"}
                </span>
                <span className="text-slate-500">
                  {appliedVoucher ? `(${appliedVoucher.title})` : "Áp dụng mã giảm giá"}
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
          )}

          {/* Wallet Balance Info */}
          {!isFree && (
            <div className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              isBalanceSufficient
                ? "bg-slate-50 border-slate-200"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}>
              <div className="flex items-center gap-2">
                <Wallet className={`w-4 h-4 ${isBalanceSufficient ? "text-slate-500" : "text-amber-600"}`} />
                <span>
                  Số dư ví Trọ Mate: <strong>{formatCurrency(walletBalance)}</strong>
                </span>
              </div>
              {!isBalanceSufficient && (
                <Link
                  href="/quan-ly/vi-tien"
                  className="text-xs font-bold text-[#e03c31] hover:underline"
                  target="_blank"
                >
                  Nạp thêm tiền &rarr;
                </Link>
              )}
            </div>
          )}

          {/* Buttons */}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={isBoosting}>
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              disabled={isBoosting || !isBalanceSufficient || isQuotaLoading}
              className="bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold shadow-xs flex items-center gap-1.5"
            >
              {isBoosting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang kích hoạt...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-white" />
                  <span>{isFree ? "Dùng lượt miễn phí ngay" : "Xác nhận Đẩy tin"}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        onSelectVoucher={(v) => setAppliedVoucher(v)}
        selectedVoucherCode={appliedVoucher?.code}
        filterType="PUSH"
      />
    </>
  );
};
