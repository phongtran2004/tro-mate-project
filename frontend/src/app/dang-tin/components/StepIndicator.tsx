"use client";

import React from "react";
import { Check } from "lucide-react";
import { PostListingStep } from "./types";
import { cn } from "@/lib/utils";

interface StepIndicatorProps {
  currentStep: PostListingStep;
  onStepClick?: (step: PostListingStep) => void;
  maxAccessibleStep?: PostListingStep;
}

const STEPS = [
  { step: 1, title: "Vị trí & Loại phòng" },
  { step: 2, title: "Giá & Tiện ích" },
  { step: 3, title: "Nội dung & Hình ảnh" },
  { step: 4, title: "Gói tin & Thanh toán" },
] as const;

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  currentStep,
  onStepClick,
  maxAccessibleStep = 4,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-3 shadow-xs">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {STEPS.map((item) => {
          const isCompleted = currentStep > item.step;
          const isCurrent = currentStep === item.step;
          const isClickable = onStepClick && item.step <= maxAccessibleStep;

          return (
            <button
              key={item.step}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onStepClick(item.step as PostListingStep)}
              className={cn(
                "flex items-center gap-2 p-2 rounded-lg text-left transition-all",
                isClickable ? "cursor-pointer hover:bg-slate-50" : "cursor-default",
                isCurrent && "bg-red-50/60"
              )}
            >
              <div
                className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 transition-colors",
                  isCompleted
                    ? "bg-emerald-600 text-white"
                    : isCurrent
                    ? "bg-[#e03c31] text-white"
                    : "bg-slate-100 text-slate-400"
                )}
              >
                {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : item.step}
              </div>

              <span
                className={cn(
                  "text-xs truncate hidden sm:inline",
                  isCurrent
                    ? "font-bold text-slate-900"
                    : isCompleted
                    ? "font-medium text-slate-700"
                    : "text-slate-400"
                )}
              >
                {item.title}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
