"use client";

import React, { useEffect } from "react";
import {
  CheckCircle2,
  ListFilter,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  MapPin,
  XCircle,
  AlertTriangle,
  Clock,
  Edit3,
  ExternalLink,
} from "lucide-react";
import confetti from "canvas-confetti";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ListingStatusBadge, VipBadge } from "@/components/common/Badge";
import { VIPTier, ListingStatus } from "@/types/listing";

interface PostListingSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  title: string;
  tier: VIPTier;
  address: string;
  status?: string;
  rejectionReason?: string | null;
  aiTrustScore?: number | null;
  /** Gói VIP đã chọn chưa được kích hoạt và chưa bị trừ tiền (tin bị từ chối hoặc đang chờ duyệt). */
  vipDeferred?: boolean;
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
  status = "PUBLISHED",
  rejectionReason = null,
  vipDeferred = false,
  onReset,
  isEditMode = false,
}) => {
  const isRejected = status === "REJECTED";
  // AI chưa kiểm duyệt đầy đủ nên tin chờ quản trị viên duyệt, chưa hiển thị công khai
  const isPending = status === "PENDING";
  const isLive = !isRejected && !isPending;

  useEffect(() => {
    if (isOpen && isLive) {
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
  }, [isOpen, isLive]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        isRejected ? (
          <div className="flex items-center gap-2 text-rose-600">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span className="font-bold text-base">
              {isEditMode ? "Cập nhật bài đăng bị từ chối" : "Bài đăng bị từ chối"}
            </span>
          </div>
        ) : isPending ? (
          <div className="flex items-center gap-2 text-amber-700">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="font-bold text-base">
              {isEditMode ? "Bài đăng đã lưu, đang chờ duyệt" : "Bài đăng đang chờ duyệt"}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-slate-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-bold text-base">
              {isEditMode ? "Cập nhật bài đăng thành công" : "Đăng bài & Xuất bản thành công"}
            </span>
          </div>
        )
      }
    >
      <div className="space-y-4 pt-1 pb-2">
        {/* Banner thông báo trạng thái kiểm duyệt — Đồng bộ với chuẩn hệ thống */}
        {isRejected ? (
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200">
            <div className="size-8 rounded-lg bg-rose-100 flex items-center justify-center shrink-0 text-rose-600 mt-0.5">
              <AlertTriangle className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-rose-900">
                Tin đăng chưa đủ điều kiện kiểm duyệt
              </h4>
              <p className="text-[12px] text-rose-800 mt-1 leading-relaxed">
                <strong>Lý do:</strong> {rejectionReason || "Nội dung bài đăng chứa từ ngữ hoặc thông tin không phù hợp với quy chế đăng tin của sàn."}
              </p>
              <p className="text-[11px] text-rose-600 mt-1">
                Bài đăng đã được lưu vào hệ thống ở trạng thái từ chối. Bạn vui lòng chỉnh sửa lại nội dung để được xét duyệt lại.
              </p>
            </div>
          </div>
        ) : isPending ? (
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200">
            <div className="size-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0 text-amber-700 mt-0.5">
              <Clock className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-amber-950">
                Tin đăng đã được lưu và đang chờ quản trị viên duyệt
              </h4>
              <p className="text-[11.5px] text-amber-900/90 mt-0.5 leading-relaxed">
                Hệ thống AI hiện chưa kiểm duyệt đầy đủ được nội dung, hình ảnh hoặc video của tin này,
                nên tin được chuyển cho quản trị viên duyệt thủ công. Tin sẽ hiển thị công khai ngay sau
                khi được duyệt và bạn sẽ nhận được thông báo.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
            <div className="size-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0 text-emerald-700 mt-0.5">
              <ShieldCheck className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-emerald-950">
                {isEditMode
                  ? "Thông tin bài đăng đã được cập nhật trực tiếp"
                  : "Bài đăng đã được AI duyệt & xuất bản thành công!"}
              </h4>
              <p className="text-[11.5px] text-emerald-800/90 mt-0.5 leading-relaxed">
                {isEditMode
                  ? "Nội dung chỉnh sửa đã vượt qua kiểm duyệt AI an toàn và cập nhật hiển thị công khai trên hệ thống."
                  : "Hệ thống AI đã tự động kiểm duyệt nội dung đạt tiêu chuẩn. Tin đăng của bạn hiện đã được xuất bản công khai trên toàn sàn Trọ Mate."}
              </p>
            </div>
          </div>
        )}

        {/* Tóm tắt thông tin bài đăng dùng các component chuẩn hệ thống */}
        <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
            <span className="text-slate-500 font-medium">Mã tin đăng:</span>
            <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11.5px]">
              #{listingId.slice(-8).toUpperCase()}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Trạng thái:</span>
            <ListingStatusBadge status={(isRejected ? "REJECTED" : (status || "PUBLISHED")) as ListingStatus} />
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-500 font-medium shrink-0">Tiêu đề:</span>
            <span className="font-semibold text-slate-900 text-right line-clamp-2 leading-snug">
              {title}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Gói hiển thị:</span>
            <VipBadge tier={vipDeferred ? "NORMAL" : tier} />
          </div>

          {vipDeferred && (
            <p className="text-[11px] leading-relaxed text-slate-600">
              Gói VIP bạn chọn <strong>chưa được kích hoạt và chưa bị trừ tiền</strong>. Bạn có thể
              nâng cấp gói trong Quản lý tin đăng sau khi tin được hiển thị.
            </p>
          )}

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

        {/* Thông báo tin đã trực tuyến */}
        {isLive && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/60 text-[11.5px] text-emerald-900">
            <Sparkles className="size-4 text-emerald-600 shrink-0" />
            <span>
              Tin đăng của bạn hiện <strong>đang trực tuyến</strong>. Khách thuê có thể tìm kiếm, xem phòng và liên hệ ngay từ bây giờ.
            </span>
          </div>
        )}

        {/* Nút hành động */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {isRejected ? (
            <>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => {
                  onClose();
                  window.location.href = `/dang-tin?edit=${listingId}`;
                }}
                className="w-full gap-2 text-xs font-bold"
              >
                <Edit3 className="w-4 h-4" />
                <span>Chỉnh sửa lại nội dung tin</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  onClose();
                  window.location.href = "/quan-ly/tin-dang";
                }}
                className="w-full gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900"
              >
                <ListFilter className="w-4 h-4" />
                <span>Đến Quản lý tin đăng</span>
              </Button>
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>
    </Modal>
  );
};

