"use client";

import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useGetPriceInsightQuery } from "@/store/api/listingApi";
import { formatPrice } from "@/lib/utils";

const STYLE = {
  BELOW: { icon: TrendingDown, className: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  TYPICAL: { icon: Minus, className: "text-slate-700 bg-slate-50 border-slate-200" },
  ABOVE: { icon: TrendingUp, className: "text-amber-800 bg-amber-50 border-amber-200" },
} as const;

/**
 * Nhận định giá của tin so với các phòng tương tự đang cho thuê trong khu vực.
 * Chỉ hiện khi máy chủ có đủ dữ liệu để so sánh; nếu không thì không hiện gì thay vì đoán.
 */
export function PriceInsightNote({ listingId }: { listingId: string }) {
  const { data: insight } = useGetPriceInsightQuery(listingId);
  if (!insight) return null;
  const { icon: Icon, className } = STYLE[insight.verdict];

  return (
    <p
      className={`mt-1.5 inline-flex max-w-xs items-start gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold leading-4 ${className}`}
      title={`Mức giá phổ biến: ${formatPrice(insight.median)} (một nửa số phòng nằm trong khoảng ${formatPrice(insight.lowerQuartile)} - ${formatPrice(insight.upperQuartile)})`}
    >
      <Icon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{insight.summary}</span>
    </p>
  );
}
