"use client";

import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { PriceInsight, useGetPriceInsightQuery } from "@/store/api/listingApi";
import { formatPrice } from "@/lib/utils";

const STYLE = {
  BELOW: { icon: TrendingDown, className: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  TYPICAL: { icon: Minus, className: "text-slate-700 bg-slate-50 border-slate-200" },
  ABOVE: { icon: TrendingUp, className: "text-amber-800 bg-amber-50 border-amber-200" },
} as const;

/** "145k": giá/m² làm tròn tới nghìn đồng. */
export const formatPerM2 = (value: number) => `${Math.round(value / 1000).toLocaleString("vi-VN")}k`;

/** Diễn giải đầy đủ cách tính, hiện khi rê chuột lên nhận định. */
export function priceInsightDetail(insight: PriceInsight): string {
  if (insight.basis === "PRICE_PER_M2" && insight.medianPricePerM2) {
    return (
      `Mặt bằng ${insight.groupLabel ?? insight.comparedWith}: ${formatPerM2(insight.medianPricePerM2)}/m²` +
      `${insight.typeAdjusted ? " (quy đổi theo loại phòng)" : ""}, tính trên ${insight.sampleSize} tin. ` +
      `Giá phổ biến cho diện tích này: ${formatPrice(insight.lowerQuartile)} - ${formatPrice(insight.upperQuartile)}`
    );
  }
  return `Mức giá phổ biến: ${formatPrice(insight.median)} (một nửa số phòng nằm trong khoảng ${formatPrice(insight.lowerQuartile)} - ${formatPrice(insight.upperQuartile)})`;
}

/**
 * Nhận định giá của tin so với mặt bằng giá/m² của các phòng tương tự trong khu vực.
 * Chỉ hiện khi máy chủ có đủ dữ liệu để so sánh; nếu không thì không hiện gì thay vì đoán.
 */
export function PriceInsightNote({ listingId }: { listingId: string }) {
  const { data: insight } = useGetPriceInsightQuery(listingId);
  if (!insight) return null;
  const { icon: Icon, className } = STYLE[insight.verdict];

  return (
    <p
      className={`mt-1.5 inline-flex max-w-xs items-start gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold leading-4 ${className}`}
      title={priceInsightDetail(insight)}
    >
      <Icon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{insight.summary}</span>
    </p>
  );
}
