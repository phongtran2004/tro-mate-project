"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, ListFilter, PlusCircle, ArrowRight } from "lucide-react";
import confetti from "canvas-confetti";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { DEFAULT_TIER_CONFIG } from "@/constants/package.constants";
import { VIPTier } from "@/types/listing";

interface PostListingSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  title: string;
  tier: VIPTier;
  address: string;
  onReset: () => void;
  isEditMode?: boolean;
}

export const PostListingSuccessModal: React.FC<PostListingSuccessModalProps> = ({
  isOpen,
  onClose,
  listingId,
  title,
  tier,
  address,
  onReset,
  isEditMode = false,
}) => {
  useEffect(() => {
    if (isOpen) {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch (e) {
        // Safe fallback
      }
    }
  }, [isOpen]);

  const tierMeta = DEFAULT_TIER_CONFIG[tier] || DEFAULT_TIER_CONFIG.NORMAL;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title={
        <div className="flex items-center gap-2 text-emerald-700">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>{isEditMode ? "Cập nhật tin thành công!" : "Đăng tin thành công!"}</span>
        </div>
      }
    >
      <div className="py-2 space-y-5">
        {/* Banner thành công */}
        <div className="text-center py-4 bg-emerald-50/70 border border-emerald-200 rounded-xl">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto mb-2 shadow-xs">
            <CheckCircle2 className="w-8 h-8 stroke-[2.5]" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1">
            {isEditMode ? "Tin đăng đã được cập nhật!" : "Tin đăng của bạn đã được tạo thành công!"}
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            {isEditMode
              ? "Thông tin bài đăng đã được lưu lại. Các thay đổi sẽ được hiển thị ngay lập tức."
              : "Hệ thống đã tiếp nhận bài đăng. Tin của bạn sẽ được hiển thị đến hàng nghìn khách thuê phòng tiềm năng."}
          </p>
        </div>

        {/* Tóm tắt thông tin bài đăng */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <span className="text-slate-500">Mã tin đăng:</span>
            <span className="font-mono font-bold text-slate-800">
              #{listingId.slice(0, 8).toUpperCase()}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-500 shrink-0">Tiêu đề:</span>
            <span className="font-semibold text-slate-900 text-right line-clamp-2">
              {title}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500">Gói hiển thị:</span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${tierMeta.badgeColor}`}
            >
              {tierMeta.name}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 pt-1 border-t border-slate-200">
            <span className="text-slate-500 shrink-0">Địa chỉ:</span>
            <span className="text-slate-700 text-right">{address}</span>
          </div>
        </div>

        {/* Hành động tiếp theo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Link
            href="/quan-ly/tin-dang"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors shadow-xs"
          >
            <ListFilter className="w-4 h-4" />
            <span>Quản lý tin đăng</span>
          </Link>

          <Link
            href={`/phong-tro/${listingId}`}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] text-white text-xs font-bold transition-colors shadow-xs"
          >
            <Eye className="w-4 h-4" />
            <span>Xem tin thực tế</span>
          </Link>
        </div>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Đăng thêm tin phòng trọ khác</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
