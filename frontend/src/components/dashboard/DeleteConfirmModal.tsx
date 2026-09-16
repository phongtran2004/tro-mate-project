"use client";

import React from "react";
import { AlertTriangle, X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading?: boolean;
  title?: string;
  listingTitle?: string;
}

export function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  title = "Xóa tin đăng",
  listingTitle,
}: DeleteConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity duration-200 z-50"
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
              <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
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
              Bạn có chắc chắn muốn xóa tin đăng này?
              <br />
              <span className="text-rose-600 font-medium text-xs mt-1 block">
                ⚠ Hành động này không thể hoàn tác. Tất cả dữ liệu liên quan
                (hình ảnh, lượt xem, yêu thích) sẽ bị xóa vĩnh viễn.
              </span>
            </p>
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
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 cursor-pointer flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa tin
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
