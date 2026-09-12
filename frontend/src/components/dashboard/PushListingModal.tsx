"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

interface PushListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  onPushSuccess?: () => void;
}

const STANDARD_PUSH_FEE = 10000;

export const PushListingModal: React.FC<PushListingModalProps> = ({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  onPushSuccess,
}) => {
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>({
    code: "VOUCHER_PUSH_10K",
    title: "Giảm 10.000 đ / Lượt Đẩy Tin",
    description: "Đưa tin đăng lên đầu trang tìm kiếm tức thì",
    discountAmount: 10000,
    remainingCount: 15,
    expiresAt: "30 ngày",
    type: "PUSH",
  });
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  const discount = appliedVoucher ? (appliedVoucher.discountAmount || STANDARD_PUSH_FEE) : 0;
  const finalPrice = Math.max(0, STANDARD_PUSH_FEE - discount);

  const handleConfirm = () => {
    toast.success(`Đã đẩy tin "${listingTitle}" lên đầu trang tìm kiếm thành công!`);
    onPushSuccess?.();
    onClose();
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Đẩy tin đăng lên đầu trang"
        description={listingTitle}
      >
        <div className="space-y-4">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Phí đẩy tin chuẩn:</span>
              <span className="font-bold text-slate-900 line-through">
                {formatCurrency(STANDARD_PUSH_FEE)}
              </span>
            </div>
            {appliedVoucher && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Voucher áp dụng ({appliedVoucher.code}):</span>
                <span>- {formatCurrency(discount)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
              <span className="font-bold text-slate-900">Chi phí thực tế:</span>
              <span className="text-base font-bold text-emerald-600">
                {finalPrice === 0 ? "0 đ (Miễn phí)" : formatCurrency(finalPrice)}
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
              Xác nhận thực hiện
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
