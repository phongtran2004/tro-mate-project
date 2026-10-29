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
import { TrendingUp, Clock, Wallet, Loader2, Sparkles, ArrowUpRight } from "lucide-react";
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

  // Đơn giá chuẩn dịch vụ đẩy tin Spotlight: 100.000 VNĐ / lượt
  const standardFee = quota?.standardPrice || 100000;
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
        title="Đẩy tin lên Top 1 Tìm kiếm"
        description="Làm mới thời gian đăng, đưa bài của bạn nhảy ngay lên vị trí đầu tiên trong danh mục"
      >
        <div className="space-y-4">
          {/* Spotlight Highlight Banner */}
          <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl flex items-start gap-2.5">
            <div className="p-1.5 bg-[#e03c31] text-white rounded-lg shrink-0 mt-0.5">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-xs space-y-1">
              <p className="font-bold text-slate-900 flex items-center gap-1.5">
                <span>Đẩy tin lên đầu trang</span>
                <span className="bg-red-100 text-[#e03c31] text-[10px] px-1.5 py-0.5 rounded-full font-semibold border border-red-200">
                  Hiệu lực 60 phút
                </span>
              </p>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Bài đăng sẽ được làm mới thời gian đăng ngay lập tức lên đầu danh sách và gắn huy hiệu{" "}
                <strong className="text-slate-900">Đang đẩy tin</strong>, giúp tiếp cận khách thuê trọ nhanh hơn.
              </p>
            </div>
          </div>

          {/* Target Listing Info */}
          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
            <span className="text-slate-400 block text-[11px] mb-0.5">Tin đăng áp dụng:</span>
            <p className="font-bold text-slate-800 line-clamp-1">{listingTitle}</p>
          </div>

          {/* Pricing & Quota Breakdown */}
          {isQuotaLoading ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin mr-2" /> Đang kiểm tra quyền lợi & số dư...
            </div>
          ) : (
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
              {/* Lượt miễn phí từ Gói Hội viên */}
              {quota?.isMember ? (
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/80">
                  <span className="text-slate-600 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Lượt đẩy miễn phí từ gói Hội viên:
                  </span>
                  <span
                    className={`font-bold px-2 py-0.5 rounded-full text-[11px] ${
                      isFree
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {quota?.freeBoostsRemaining || 0} / {quota?.freeBoostsLimit || 1} lượt có sẵn
                  </span>
                </div>
              ) : (
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/80">
                  <span className="text-slate-600 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Tài khoản thường (Chưa nâng cấp Hội viên):
                  </span>
                  <span className="font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full text-[11px]">
                    Tính phí riêng từng lượt
                  </span>
                </div>
              )}

              {/* Chi phí dịch vụ */}
              <div className="flex justify-between items-center text-slate-600">
                <span>Phí dịch vụ đẩy tin Spotlight (60 phút):</span>
                <span className="font-bold text-slate-800">{formatCurrency(standardFee)}</span>
              </div>

              {isFree ? (
                <div className="flex justify-between items-center text-emerald-600 font-bold">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    Quyền lợi Hội viên miễn phí:
                  </span>
                  <span>- {formatCurrency(standardFee)}</span>
                </div>
              ) : appliedVoucher ? (
                <div className="space-y-1.5 pt-1.5 border-t border-dashed border-emerald-200">
                  <div className="flex justify-between items-center text-emerald-700 font-bold">
                    <span>Áp dụng Voucher ({appliedVoucher.code}):</span>
                    <span>- {formatCurrency(discount)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-emerald-600 font-semibold">
                    <span>Số lượng voucher bị trừ:</span>
                    <span>1 voucher</span>
                  </div>
                </div>
              ) : (
                <div className="flex justify-between items-center text-slate-600 text-[11px]">
                  <span>Hình thức thanh toán:</span>
                  <span className="font-semibold text-slate-800">Trừ trực tiếp số dư ví</span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                <span className="font-bold text-slate-900 text-sm">Tổng tiền trừ ví:</span>
                <span className="text-base font-bold text-emerald-600">
                  {finalPrice === 0 ? "0 đ (Miễn phí)" : formatCurrency(finalPrice)}
                </span>
              </div>
            </div>
          )}

          {/* Voucher Box (Chỉ hiển thị khi không được miễn phí từ Hội viên) */}
          {!isFree && (
            <div className="p-3 rounded-xl border border-dashed border-red-200 bg-red-50/50 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#e03c31]">
                  {appliedVoucher ? appliedVoucher.code : "Chọn Voucher"}
                </span>
                <span className="text-slate-500">
                  {appliedVoucher ? `(${appliedVoucher.title})` : "Dùng voucher đẩy tin để trừ chi phí"}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {appliedVoucher && (
                  <button
                    type="button"
                    onClick={() => setAppliedVoucher(null)}
                    className="text-[11px] text-slate-500 hover:text-red-600 hover:underline px-1 py-1 mr-1"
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
          )}

          {/* Wallet Balance Info */}
          {!isFree && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                isBalanceSufficient
                  ? "bg-slate-50 border-slate-200"
                  : "bg-red-50 border-red-200 text-red-900"
              }`}
            >
              <div className="flex items-center gap-2">
                <Wallet className={`w-4 h-4 ${isBalanceSufficient ? "text-slate-500" : "text-[#e03c31]"}`} />
                <span>
                  Số dư ví Trọ Mate: <strong>{formatCurrency(walletBalance)}</strong>
                </span>
              </div>
              {!isBalanceSufficient && (
                <Link
                  href="/quan-ly/vi-tien"
                  className="text-xs font-bold text-[#e03c31] hover:underline flex items-center gap-0.5"
                  target="_blank"
                >
                  Nạp thêm tiền <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={isBoosting}>
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              disabled={isBoosting || !isBalanceSufficient || isQuotaLoading}
              className="bg-[#e03c31] hover:bg-[#c82b21] font-bold text-white shadow-xs px-4 disabled:opacity-50"
            >
              {isBoosting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  <span>Đang kích hoạt...</span>
                </>
              ) : isFree ? (
                "Xác nhận đẩy tin (Miễn phí 100%)"
              ) : appliedVoucher ? (
                "Xác nhận dùng Voucher & Đẩy tin"
              ) : (
                `Xác nhận thanh toán ${formatCurrency(finalPrice)}`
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
