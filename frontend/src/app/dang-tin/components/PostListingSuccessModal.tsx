"use client";

import React, { useEffect } from "react";
import { CheckCircle2, ListFilter, PlusCircle, ShieldCheck, Clock, MapPin } from "lucide-react";
import confetti from "canvas-confetti";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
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
          particleCount: 70,
          spread: 60,
          origin: { y: 0.6 },
        });
      } catch (_e) {
        // Safe fallback
      }
    }
  }, [isOpen]);

  const tierMeta = DEFAULT_TIER_CONFIG[tier] || DEFAULT_TIER_CONFIG.NORMAL;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <div className="flex items-center gap-2 text-slate-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span className="font-bold text-base">
            {isEditMode ? "Cập nhật bài đăng thành công" : "Đăng bài thành công"}
          </span>
        </div>
      }
    >
      <div className="space-y-4 pt-1 pb-2">
        {/* Banner thông báo tiếp nhận kiểm duyệt — Nhẹ nhàng, trang nhã chuẩn Tro-Mate */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
          <div className="size-9 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0 text-emerald-700 mt-0.5">
            <ShieldCheck className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold text-emerald-950">
              {isEditMode ? "Thông tin bài đăng đã được lưu lại" : "Bài đăng đang chờ Ban Quản Trị phê duyệt"}
            </h4>
            <p className="text-[11.5px] text-emerald-800/90 mt-0.5 leading-relaxed">
              {isEditMode
                ? "Nội dung chỉnh sửa đã được tiếp nhận và cập nhật vào hệ thống."
                : "Hệ thống đã tiếp nhận bài đăng. Ban Quản Trị sẽ kiểm duyệt nội dung trước khi xuất bản công khai trên toàn sàn."}
            </p>
          </div>
        </div>

        {/* Tóm tắt thông tin bài đăng */}
        <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
            <span className="text-slate-500 font-medium">Mã tin đăng:</span>
            <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11.5px]">
              #{listingId.slice(-8).toUpperCase()}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Trạng thái:</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/90">
              <span className="size-1.5 rounded-full bg-amber-500"></span>
              <span>Chờ duyệt</span>
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-500 font-medium shrink-0">Tiêu đề:</span>
            <span className="font-semibold text-slate-900 text-right line-clamp-2 leading-snug">
              {title}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Gói hiển thị:</span>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md uppercase tracking-wider ${tierMeta.badgeColor}`}
            >
              {tierMeta.name}
            </span>
          </div>

          {address && (
            <div className="flex items-start justify-between gap-2.5 pt-2 border-t border-slate-200/80">
              <span className="text-slate-500 font-medium shrink-0 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>Địa chỉ:</span>
              </span>
              <span className="text-slate-700 text-right line-clamp-2 leading-relaxed">
                {address}
              </span>
            </div>
          )}
        </div>

        {/* Thời gian dự kiến kiểm duyệt */}
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-100/80 border border-slate-200/60 text-[11.5px] text-slate-600">
          <Clock className="size-4 text-slate-400 shrink-0" />
          <span>
            Thời gian kiểm duyệt trung bình từ <strong>5 – 15 phút</strong>. Bạn có thể theo dõi trạng thái tại trang Quản lý tin.
          </span>
        </div>

        {/* Nút hành động chuẩn component Button của Tro-Mate */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => {
              onClose();
              window.location.href = "/quan-ly/tin-dang";
            }}
            className="w-full gap-2 text-xs font-bold"
          >
            <ListFilter className="w-4 h-4" />
            <span>Đến Quản lý tin đăng</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="w-full gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            <PlusCircle className="w-4 h-4 text-emerald-600" />
            <span>Đăng tin phòng khác</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};
