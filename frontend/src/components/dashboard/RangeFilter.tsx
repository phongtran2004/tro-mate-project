"use client";

import { CalendarRange } from "lucide-react";
import { RANGE_OPTIONS, RangeKey } from "@/lib/dateRange";

interface RangeFilterProps {
  value: RangeKey;
  onChange: (value: RangeKey) => void;
  /** Bớt lựa chọn khi một trang không hỗ trợ hết (ví dụ chỉ dữ liệu trong ngày). */
  options?: RangeKey[];
  className?: string;
}

/** Bộ lọc thời gian dùng chung cho các trang tổng quan: mọi thẻ chỉ số trên trang tính theo khoảng này. */
export function RangeFilter({ value, onChange, options, className = "" }: RangeFilterProps) {
  const items = options ? RANGE_OPTIONS.filter((option) => options.includes(option.key)) : RANGE_OPTIONS;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <CalendarRange className="w-4 h-4" /> Thời gian:
      </span>
      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs" role="tablist">
        {items.map((option) => (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={value === option.key}
            onClick={() => onChange(option.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              value === option.key ? "bg-[#e03c31] text-white" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
