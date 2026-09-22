"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useCreateReportMutation, ReportReason } from "@/store/api/reportApi";

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  posterId?: string;
}

const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "WRONG_ADDRESS", label: "Địa chỉ phòng trọ không có thật / Không đúng thực tế" },
  { value: "WRONG_INFO", label: "Giá thuê hoặc tiền cọc thực tế khác với tin đăng" },
  { value: "ALREADY_RENTED", label: "Phòng đã cho thuê nhưng không hạ tin" },
  { value: "FAKE_PHOTOS", label: "Hình ảnh phòng trọ giả mạo / Lấy từ trên mạng" },
  { value: "FAKE_LISTING", label: "Chủ nhà có dấu hiệu lừa đảo / Đòi cọc trước khi xem" },
  { value: "UNREACHABLE", label: "Số điện thoại không liên lạc được / Môi giới giả danh chính chủ" },
  { value: "DUPLICATED", label: "Tin đăng bị trùng lặp" },
  { value: "OTHER", label: "Lý do khác..." },
];

export function ReportModal({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  posterId,
}: ReportModalProps) {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [createReport, { isLoading: isSubmitting }] = useCreateReportMutation();

  const [selectedReason, setSelectedReason] = useState<ReportReason>(REPORT_REASONS[0].value);
  const [description, setDescription] = useState("");

  const isOther = selectedReason === "OTHER";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated) {
      toast.error("Vui lòng đăng nhập để gửi báo cáo vi phạm!");
      openAuthModal("LOGIN");
      return;
    }

    if (user && posterId && user.id === posterId) {
      toast.error("Bạn không thể tự báo cáo tin đăng của chính mình!");
      return;
    }

    // Chỉ bắt buộc điền khi chọn lý do khác
    if (isOther && !description.trim()) {
      toast.error("Vui lòng nhập mô tả chi tiết khi chọn lý do khác!");
      return;
    }

    const selectedOption = REPORT_REASONS.find((r) => r.value === selectedReason);
    const finalDescription = description.trim() || selectedOption?.label || "Báo cáo vi phạm";

    try {
      await createReport({
        listingId,
        reason: selectedReason,
        description: finalDescription,
      }).unwrap();

      toast.success(
        "Cảm ơn bạn đã gửi báo cáo! Ban quản trị Trọ Mate sẽ kiểm duyệt và xử lý trong 24h.",
      );
      setDescription("");
      onClose();
    } catch (err: any) {
      const errMsg =
        (typeof err?.data?.message === "string" && err.data.message) ||
        "Không thể gửi báo cáo vào lúc này. Vui lòng thử lại sau ít phút!";
      toast.error(errMsg);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <div className="flex items-center gap-2 text-rose-600">
          <AlertTriangle className="w-5 h-5" />
          <span>Báo cáo tin đăng vi phạm</span>
        </div>
      }
      description="Giúp cộng đồng Trọ Mate xây dựng môi trường thuê trọ an toàn, minh bạch"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
          <span className="text-slate-500">Tin đăng:</span>
          <p className="font-bold text-slate-900 line-clamp-1">{listingTitle}</p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            Chọn lý do báo cáo:
          </label>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {REPORT_REASONS.map((item) => (
              <label
                key={item.value}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  selectedReason === item.value
                    ? "border-rose-500 bg-rose-50/60 text-rose-900 font-semibold"
                    : "border-slate-200 hover:bg-slate-50 text-slate-700"
                }`}
              >
                <input
                  type="radio"
                  name="reportReason"
                  value={item.value}
                  checked={selectedReason === item.value}
                  onChange={() => setSelectedReason(item.value)}
                  className="text-rose-600 focus:ring-rose-500"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Mô tả chi tiết vi phạm {isOther ? <span className="text-rose-500">*</span> : "(không bắt buộc)"}:
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={
              isOther
                ? "Vui lòng nêu rõ nội dung vi phạm để chúng tôi xác minh nhanh nhất..."
                : "Vui lòng cung cấp thêm thông tin vi phạm để chúng tôi xác minh nhanh nhất..."
            }
            className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-100 outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            className="text-xs"
          >
            Đóng
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="sm"
            isLoading={isSubmitting}
            className="font-bold text-xs"
          >
            Gửi báo cáo
          </Button>
        </div>
      </form>
    </Modal>
  );
}
