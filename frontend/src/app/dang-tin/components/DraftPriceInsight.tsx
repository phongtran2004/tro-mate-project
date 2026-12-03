"use client";

import { useEffect, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { DraftPriceInsightArgs, useGetDraftPriceInsightQuery } from "@/store/api/listingApi";
import { formatPerM2 } from "@/components/listing/PriceInsightNote";
import { formatPrice } from "@/lib/utils";
import { RoomCategory } from "@/types/listing";

const STYLE = {
  BELOW: { icon: TrendingDown, className: "text-emerald-700 bg-emerald-50 border-emerald-200", label: "Giá bạn nhập thấp hơn mặt bằng" },
  TYPICAL: { icon: Minus, className: "text-slate-700 bg-slate-50 border-slate-200", label: "Giá bạn nhập ngang mặt bằng" },
  ABOVE: { icon: TrendingUp, className: "text-amber-800 bg-amber-50 border-amber-200", label: "Giá bạn nhập cao hơn mặt bằng" },
} as const;

/** Loại phòng gửi lên máy chủ, khớp với cách form đăng tin lưu tin (usePostListingForm). */
const ROOM_TYPE_BY_CATEGORY: Record<RoomCategory, string> = {
  PHONG_TRO: "HOUSE",
  CAN_HO_MINI: "STUDIO",
  KTX_SLEEPBOX: "SLEEPBOX",
  O_GHEP: "HOUSE",
};

/** Chờ người dùng ngừng gõ một lúc mới hỏi máy chủ, để không gửi yêu cầu theo từng phím. */
const DEBOUNCE_MS = 600;

/**
 * Gợi ý giá khi đăng tin: mức giá phổ biến cho phòng cùng loại, cùng khu vực và cùng diện tích, tính
 * theo mặt bằng giá/m². Chỉ hiện khi đã đủ giá, diện tích, loại phòng và khu vực; lỗi hoặc thiếu dữ
 * liệu thì không hiện gì.
 */
export function DraftPriceInsight({
  price,
  area,
  category,
  province,
  district,
}: {
  price: number;
  area: number;
  category: RoomCategory;
  province: string;
  district: string;
}) {
  const roomType = ROOM_TYPE_BY_CATEGORY[category];
  const ready = price >= 100000 && area > 0 && Boolean(roomType && province.trim() && district.trim());
  const [args, setArgs] = useState<DraftPriceInsightArgs | null>(null);

  useEffect(() => {
    const next = ready ? { price, area, roomType, province: province.trim(), district: district.trim() } : null;
    const timer = setTimeout(() => setArgs(next), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [ready, price, area, roomType, province, district]);

  const { data: insight, isError } = useGetDraftPriceInsightQuery(args ?? skipToken);
  if (!ready || !args || isError || !insight || insight.basis !== "PRICE_PER_M2") return null;
  const { icon: Icon, className, label } = STYLE[insight.verdict];
  const percent = Math.abs(insight.differencePercent);

  return (
    <div className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-5 ${className}`}>
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold">
          Giá phổ biến cho {insight.groupLabel ?? insight.comparedWith} ({area} m²):{" "}
          {formatPrice(insight.lowerQuartile)} - {formatPrice(insight.upperQuartile)}
        </p>
        <p className="mt-0.5 text-[11px] font-medium opacity-90">
          {label}
          {insight.verdict === "TYPICAL" ? "" : ` ${percent}%`}
          {insight.pricePerM2 && insight.medianPricePerM2
            ? ` (giá/m² ${formatPerM2(insight.pricePerM2)} so với ${formatPerM2(insight.medianPricePerM2)}, ${insight.sampleSize} tin${insight.typeAdjusted ? ", quy đổi theo loại phòng" : ""})`
            : ""}
          . Đây là tham khảo từ các tin trên Trọ Mate, bạn vẫn tự quyết định giá.
        </p>
      </div>
    </div>
  );
}
