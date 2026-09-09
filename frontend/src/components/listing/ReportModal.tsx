"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
}

const REPORT_REASONS = [
  "Địa chỉ phòng trọ không có thật / Không đúng thực tế",
  "Giá thuê hoặc tiền cọc thực tế khác với tin đăng",
  "Phòng đã cho thuê nhưng không hạ tin",
  "Hình ảnh phòng trọ giả mạo / Lấy từ trên mạng",
  "Chủ nhà có dấu hiệu lừa đảo / Đòi cọc trước khi xem",
  "Số điện thoại không liên lạc được / Môi giới giả danh chính chủ",
  "Lý do khác...",
];

export function ReportModal({ isOpen, onClose, listingId, listingTitle }: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      toast.success("Cảm ơn bạn đã gửi báo cáo! Ban quản trị Trọ Mate sẽ kiểm duyệt và xử lý trong 24h.");
      onClose();
    }, 600);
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
          <label className="block text-xs font-bold text-slate-700 mb-2">Chọn lý do báo cáo:</label>
          <div className="space-y-1.5">
            {REPORT_REASONS.map((reason, idx) => (
              <label
                key={idx}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${selectedReason === reason
                    ? "border-rose-500 bg-rose-50/60 text-rose-900 font-semibold"
                    : "border-slate-200 hover:bg-slate-50 text-slate-700"
                  }`}
              >
                <input
                  type="radio"
                  name="reportReason"
                  value={reason}
                  checked={selectedReason === reason}
                  onChange={() => setSelectedReason(reason)}
                  className="text-rose-600 focus:ring-rose-500"
                />
                <span>{reason}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Mô tả chi tiết vi phạm:</label>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            placeholder="Vui lòng cung cấp thêm thông tin vi phạm để chúng tôi xác minh nhanh nhất..."
            className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-100 outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button variant="secondary" size="sm" onClick={onClose} className="text-xs">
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
