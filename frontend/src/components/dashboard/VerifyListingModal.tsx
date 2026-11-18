"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ShieldCheck, FileCheck, UserCheck, Video, UploadCloud, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useRequestListingVerificationMutation } from "@/store/api/listingApi";

interface VerifyListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  initialNote?: string | null;
  onSuccess?: () => void;
}

export const VerifyListingModal: React.FC<VerifyListingModalProps> = ({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  initialNote,
  onSuccess,
}) => {
  const [note, setNote] = useState(initialNote || "");
  const [requestVerification, { isLoading: isSubmitting }] = useRequestListingVerificationMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      toast.error("Vui lòng nhập ghi chú hoặc link Google Drive / Zalo gửi kèm hồ sơ");
      return;
    }
    try {
      await requestVerification({ id: listingId, note: note.trim() }).unwrap();
      toast.success(
        "Đã gửi hồ sơ xác minh tới Ban quản trị Trọ Mate! Ban quản trị sẽ thẩm định hồ sơ của bạn sớm nhất."
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể gửi hồ sơ xác minh. Vui lòng thử lại!");
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gửi hồ sơ xác minh chính chủ"
      description={listingTitle}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Banner benefits */}
        <div className="p-3.5 bg-emerald-50/80 rounded-xl border border-emerald-200 text-xs">
          <div className="flex items-center gap-2 text-emerald-800 font-bold mb-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Lợi ích khi tin đăng đạt nhãn "ĐÃ XÁC THỰC"</span>
          </div>
          <ul className="text-slate-600 space-y-1 list-disc list-inside mt-1">
            <li>Tăng <strong>85% tỉ lệ người thuê liên hệ</strong> xem phòng thực tế.</li>
            <li>Huy hiệu xanh uy tín nổi bật trên trang chủ và bản đồ tìm trọ.</li>
            <li>Ưu tiên hiển thị và được Trợ lý AI chủ động đề xuất cho khách thuê.</li>
          </ul>
        </div>

        {/* 3 Step Criteria */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Các giấy tờ / tài liệu yêu cầu:
          </h4>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0 text-emerald-700">
              <FileCheck className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <p className="font-bold text-slate-900">1. Giấy tờ pháp lý căn nhà / dãy trọ</p>
              <p className="text-slate-500 mt-0.5">
                Sổ hồng, Sổ đỏ hoặc Giấy ủy quyền quản lý cho thuê có công chứng/chữ ký hợp lệ.
              </p>
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0 text-blue-700">
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <p className="font-bold text-slate-900">2. CCCD / Định danh chủ nhà</p>
              <p className="text-slate-500 mt-0.5">
                Căn cước công dân gắn chip hoặc tài khoản VNeID của người đứng tên đăng tin.
              </p>
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0 text-amber-700">
              <Video className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <p className="font-bold text-slate-900">3. Video / Ảnh thực tế phòng trống</p>
              <p className="text-slate-500 mt-0.5">
                Video quay góc phòng thực tế, số phòng trùng khớp với thông tin đã đăng trên hệ thống.
              </p>
            </div>
          </div>
        </div>

        {/* Note input */}
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">
            Ghi chú đính kèm / Link Google Drive hoặc Zalo:
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Ví dụ: Đã gửi hồ sơ giấy qua Zalo 0912xxx hoặc đính kèm link tài liệu Google Drive..."
            className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-200 outline-none"
          />
        </div>

        {/* Footer actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
            Đóng
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            {isSubmitting ? "Đang gửi hồ sơ..." : "Gửi yêu cầu xác minh"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
