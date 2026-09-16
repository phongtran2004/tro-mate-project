"use client";

import React from "react";
import { Repeat, Info, CalendarClock, CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useUpdateAutoRepostMutation } from "@/store/api/listingApi";
import { toast } from "sonner";

interface AutoRepostModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  currentEnabled: boolean;
  expiresAt: string;
  onSuccess?: () => void;
}

export function AutoRepostModal({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  currentEnabled,
  expiresAt,
  onSuccess,
}: AutoRepostModalProps) {
  const [updateAutoRepost, { isLoading }] = useUpdateAutoRepostMutation();

  const expireDate = new Date(expiresAt);
  const daysUntilExpire = Math.max(
    0,
    Math.ceil((expireDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  );

  const handleToggle = async (enabled: boolean) => {
    try {
      await updateAutoRepost({ id: listingId, enabled }).unwrap();
      toast.success(enabled ? "Đã bật tự động gia hạn" : "Đã tắt tự động gia hạn");
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cập nhật cài đặt");
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tự động gia hạn"
      description={listingTitle}
      maxWidth="sm"
    >
      <div className="space-y-4">
        {/* Trạng thái hiện tại */}
        <div className={`flex items-center gap-3 p-3.5 rounded-xl border ${
          currentEnabled
            ? "border-emerald-200 bg-emerald-50/80"
            : "border-slate-200 bg-slate-50"
        }`}>
          <CheckCircle2 className={`w-5 h-5 flex-shrink-0 ${
            currentEnabled ? "text-emerald-600" : "text-slate-400"
          }`} />
          <div>
            <p className="text-sm font-bold text-slate-900">
              {currentEnabled ? "Đang bật" : "Đang tắt"}
            </p>
            <p className="text-[11px] text-slate-500">
              {currentEnabled
                ? "Tin sẽ tự động gia hạn khi hết hạn"
                : "Tin sẽ hết hạn và không tự động đăng lại"}
            </p>
          </div>
        </div>

        {/* Thông tin hết hạn */}
        <div className="flex items-center gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
          <CalendarClock className="w-5 h-5 text-slate-400 flex-shrink-0" />
          <div>
            <p className="text-xs text-slate-500">Ngày hết hạn hiện tại</p>
            <p className="text-sm font-bold text-slate-800">
              {expireDate.toLocaleDateString("vi-VN", {
                weekday: "long",
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}
              {daysUntilExpire > 0 && (
                <span className="text-xs text-slate-400 font-normal ml-1">
                  (còn {daysUntilExpire} ngày)
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Lưu ý */}
        <div className="p-3.5 bg-amber-50/70 rounded-xl border border-amber-200 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
            <Info className="w-3.5 h-3.5" />
            <span>Lưu ý:</span>
          </div>
          <ul className="text-[11px] text-amber-700 space-y-1 pl-5 list-disc leading-relaxed">
            <li>Khi hết hạn, tin sẽ tự động gia hạn thêm đúng số ngày ban đầu.</li>
            <li>Tự động gia hạn sẽ tiếp tục cho đến khi bạn tắt.</li>
            <li>Bạn có thể tắt bất cứ lúc nào.</li>
          </ul>
        </div>

        {/* Footer buttons */}
        <div className="flex items-center gap-2 pt-2">
          {currentEnabled ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => handleToggle(false)}
                disabled={isLoading}
                className="text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer"
              >
                Tắt gia hạn
              </Button>
              <div className="flex-1" />
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={onClose}
                disabled={isLoading}
                className="text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Đóng
              </Button>
            </>
          ) : (
            <>
              <div className="flex-1" />
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={onClose}
                disabled={isLoading}
                className="text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Hủy bỏ
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => handleToggle(true)}
                isLoading={isLoading}
                className="bg-[#e03c31] hover:bg-[#c82b21] text-white text-xs font-bold px-5 cursor-pointer flex items-center gap-1.5"
              >
                <Repeat className="w-3.5 h-3.5" />
                Bật gia hạn
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
