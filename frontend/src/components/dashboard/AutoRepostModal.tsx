"use client";

import React, { useState } from "react";
import { Repeat, X, Minus, Plus, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useUpdateAutoRepostMutation } from "@/store/api/listingApi";
import { toast } from "sonner";

interface AutoRepostModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  currentEnabled: boolean;
  currentCount: number | null;
  expiresAt: string;
  onSuccess?: () => void;
}

export function AutoRepostModal({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  currentEnabled,
  currentCount,
  expiresAt,
  onSuccess,
}: AutoRepostModalProps) {
  const [count, setCount] = useState(currentCount || 1);
  const [updateAutoRepost, { isLoading }] = useUpdateAutoRepostMutation();

  if (!isOpen) return null;

  // Tính ngày đăng lại cuối dự kiến
  const expireDate = new Date(expiresAt);
  const lastRepostDate = new Date(
    expireDate.getTime() + (count - 1) * 30 * 24 * 60 * 60 * 1000
  );
  const daysUntilExpire = Math.max(
    0,
    Math.ceil((expireDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  );

  const handleConfirm = async () => {
    try {
      await updateAutoRepost({
        id: listingId,
        enabled: true,
        count,
      }).unwrap();

      toast.success(`Đã bật tự động đăng lại ${count} lần`);
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cập nhật cài đặt");
    }
  };

  const handleDisable = async () => {
    try {
      await updateAutoRepost({
        id: listingId,
        enabled: false,
      }).unwrap();
      toast.info("Đã tắt tự động đăng lại");
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể tắt");
    }
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <div className="flex items-center gap-2.5">
              <Repeat className="w-5 h-5 text-[#e03c31]" />
              <h3 className="text-base font-bold text-slate-900">
                Tự động đăng lại
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="px-5 pb-4 space-y-4">
            {/* Counter */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">Số lần đăng lại</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Lần đăng lại cuối dự kiến{" "}
                  <strong className="text-slate-700">
                    {lastRepostDate.toLocaleDateString("vi-VN")}
                  </strong>
                  {daysUntilExpire > 0 && (
                    <span className="text-slate-400">
                      {" "}(Còn {daysUntilExpire} ngày)
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCount(Math.max(1, count - 1))}
                  disabled={count <= 1}
                  className="w-8 h-8 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center text-lg font-bold text-slate-900">
                  {count}
                </span>
                <button
                  onClick={() => setCount(Math.min(10, count + 1))}
                  disabled={count >= 10}
                  className="w-8 h-8 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Lưu ý */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                <Info className="w-3.5 h-3.5" />
                <span>Lưu ý:</span>
              </div>
              <ul className="text-[11px] text-amber-700 space-y-1 pl-5 list-disc leading-relaxed">
                <li>Tin sẽ được tự động đăng lại ngay khi hết hạn.</li>
                <li>Hệ thống sẽ trừ tiền tại thời điểm tin được đăng lại.</li>
                <li>Bạn có thể tắt chức năng tự động đăng lại bất cứ lúc nào.</li>
              </ul>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 pb-5 flex items-center gap-2">
            {currentEnabled && (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleDisable}
                disabled={isLoading}
                className="text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer"
              >
                Tắt đăng lại
              </Button>
            )}
            <div className="flex-1" />
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleConfirm}
              isLoading={isLoading}
              className="bg-[#e03c31] hover:bg-[#c82b21] text-white text-xs font-bold px-6 cursor-pointer"
            >
              Xác nhận
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
