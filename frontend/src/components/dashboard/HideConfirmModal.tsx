"use client";

import React from "react";
import { AlertTriangle, X, ArrowDownCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface HideConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading?: boolean;
  listingTitle?: string;
}

export function HideConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  listingTitle,
}: HideConfirmModalProps) {
  if (!isOpen) return null;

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
          className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-5 pb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Xác nhận hạ tin</h3>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="px-5 py-4">
            {listingTitle && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mb-3">
                <p className="text-xs text-slate-500">Tin đăng:</p>
                <p className="text-sm font-semibold text-slate-800 truncate">
                  {listingTitle}
                </p>
              </div>
            )}

            <p className="text-sm text-slate-600 leading-relaxed">
              Bạn có chắc chắn muốn hạ tin đăng này?
            </p>
            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-start gap-2 text-xs text-slate-500">
                <span className="text-amber-500 mt-0.5">•</span>
                <span>Tin sẽ <strong className="text-slate-700">không còn hiển thị</strong> trên trang tìm kiếm và trang chủ</span>
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-500">
                <span className="text-amber-500 mt-0.5">•</span>
                <span>Người thuê sẽ không thể tìm thấy hoặc xem chi tiết tin này</span>
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-500">
                <span className="text-emerald-500 mt-0.5">•</span>
                <span>Bạn có thể <strong className="text-slate-700">đăng lại</strong> bất cứ lúc nào</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 pb-5 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={onClose}
              disabled={isLoading}
              className="text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={onConfirm}
              isLoading={isLoading}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-5 cursor-pointer flex items-center gap-1.5"
            >
              <ArrowDownCircle className="w-3.5 h-3.5" />
              Hạ tin
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
