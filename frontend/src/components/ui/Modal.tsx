"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: string;
  children: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
  className?: string;
  hideHeader?: boolean;
  overflowVisible?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = "md",
  className,
  hideHeader = false,
  overflowVisible = false,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const maxWidthStyles = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    "3xl": "max-w-3xl",
    "4xl": "max-w-4xl",
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] overflow-y-auto">
      {/* Clean Dark Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Centering wrapper */}
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6 text-center">
        {/* Dialog box */}
        <div
          className={cn(
            "relative w-full bg-white rounded-xl shadow-2xl border border-slate-200 transform transition-all duration-150 z-10 my-auto text-left max-h-[90vh] flex flex-col",
            overflowVisible ? "overflow-visible" : "overflow-hidden",
            maxWidthStyles[maxWidth],
            className
          )}
        >
          {/* Header */}
          {!hideHeader && (
            <div className="flex items-start justify-between px-5 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-slate-100 shrink-0 bg-white">
              <div className="min-w-0 flex-1">
                {title ? <div className="text-base sm:text-lg font-bold text-slate-900">{title}</div> : null}
                {description ? <p className="text-xs text-slate-500 mt-0.5 truncate">{description}</p> : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer ml-2"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Content */}
          <div className={cn(hideHeader ? "p-0" : "px-5 sm:px-6 pb-5 sm:pb-6 pt-3.5", "overflow-y-auto flex-1")}>{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

