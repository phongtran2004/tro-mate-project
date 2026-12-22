"use client";

import React from "react";
import { DoorOpen, KeyRound, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

export type RentalAction = "OCCUPY" | "VACATE";

interface RentalConfirmModalProps {
  isOpen: boolean;
  action: RentalAction;
  /** Phòng, tin đăng hoặc khách đang được ghi nhận, hiện ở đầu hộp thoại để chủ trọ không chọn nhầm. */
  subject?: string;
  /** Tên khách được chốt (khi chốt từ sổ khách hàng). */
  renterName?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

const COPY: Record<RentalAction, { title: string; confirm: string; effects: string[] }> = {
  OCCUPY: {
    title: "Ghi nhận phòng đã cho thuê",
    confirm: "Xác nhận đã cho thuê",
    effects: [
      "Phòng chuyển sang trạng thái Đang cho thuê.",
      "Tin đang hiển thị của phòng được ẩn, không tự đăng lại.",
      "Lịch xem phòng sắp tới của khách khác bị hủy và khách nhận được thông báo.",
    ],
  },
  VACATE: {
    title: "Ghi nhận khách trả phòng",
    confirm: "Xác nhận trả phòng",
    effects: [
      "Phòng trở lại trạng thái Còn trống.",
      "Bạn có thể đăng lại tin cũ hoặc đăng tin mới cho phòng.",
      "Khách đã thuê vẫn được giữ trong sổ khách hàng.",
    ],
  },
};

/** Hộp xác nhận dùng chung cho mọi nơi ghi nhận cho thuê hoặc trả phòng, để hệ quả luôn được nói giống nhau. */
export function RentalConfirmModal({
  isOpen,
  action,
  subject,
  renterName,
  isLoading = false,
  onConfirm,
  onClose,
}: RentalConfirmModalProps) {
  if (!isOpen) return null;
  const copy = COPY[action];
  const Icon = action === "OCCUPY" ? KeyRound : DoorOpen;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-50" onClick={isLoading ? undefined : onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rental-confirm-title"
          className="pointer-events-auto bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem)] overflow-y-auto"
        >
          <div className="flex items-center justify-between px-5 pt-5 pb-2">
            <div className="flex items-center gap-2.5">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center ${action === "OCCUPY" ? "bg-emerald-100" : "bg-sky-100"}`}>
                <Icon className={`w-5 h-5 ${action === "OCCUPY" ? "text-emerald-700" : "text-sky-700"}`} aria-hidden="true" />
              </div>
              <h3 id="rental-confirm-title" className="text-base font-bold text-slate-900">
                {copy.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              aria-label="Đóng"
              className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-3 space-y-3">
            {(subject || renterName) && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm">
                {renterName && (
                  <p className="text-slate-600">
                    Khách thuê: <strong className="text-slate-900">{renterName}</strong>
                  </p>
                )}
                {subject && <p className="font-semibold text-slate-800 truncate">{subject}</p>}
              </div>
            )}
            <ul className="space-y-1.5 text-sm text-slate-600">
              {copy.effects.map((effect) => (
                <li key={effect} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                  {effect}
                </li>
              ))}
            </ul>
          </div>

          <div className="px-5 pb-5 pt-2 flex items-center justify-end gap-2.5">
            <Button type="button" variant="outline" size="md" onClick={onClose} disabled={isLoading}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={onConfirm}
              disabled={isLoading}
              className={action === "OCCUPY" ? "bg-emerald-700 hover:bg-emerald-800" : "bg-sky-700 hover:bg-sky-800"}
            >
              {isLoading ? "Đang lưu..." : copy.confirm}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Câu thông báo sau khi ghi nhận cho thuê, dựa trên kết quả máy chủ trả về. */
export function describeOccupancy(result: { hiddenListingIds?: string[]; cancelledAppointments?: number } | undefined): string {
  if (!result) return "Đã ghi nhận phòng đang cho thuê.";
  const parts = ["Phòng chuyển sang Đang cho thuê"];
  const hidden = result.hiddenListingIds?.length ?? 0;
  if (hidden > 0) parts.push(`đã ẩn ${hidden} tin đăng`);
  if (result.cancelledAppointments) parts.push(`hủy ${result.cancelledAppointments} lịch xem phòng của khách khác`);
  return `${parts.join(", ")}.`;
}
