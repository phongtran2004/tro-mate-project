/**
 * Huy hiệu "hời hay đắt" trên thẻ phòng của trợ lý AI: so giá/m² của phòng với mặt bằng các phòng
 * tương tự trong khu vực. Không có nhận định (thiếu dữ liệu) thì không hiện gì.
 */
export type MarketVerdict = "CHEAP" | "FAIR" | "PRICEY";

const STYLE: Record<MarketVerdict, string> = {
  CHEAP: "border-emerald-200 bg-emerald-50 text-emerald-700",
  FAIR: "border-slate-200 bg-slate-50 text-slate-600",
  PRICEY: "border-amber-200 bg-amber-50 text-amber-800",
};

export function MarketBadge({
  verdict,
  deltaPct,
  note,
}: {
  verdict?: MarketVerdict;
  deltaPct?: number;
  note?: string;
}) {
  if (!verdict) return null;
  const percent = Math.abs(deltaPct ?? 0);
  const label =
    verdict === "CHEAP"
      ? `Rẻ hơn ${percent}% mặt bằng`
      : verdict === "PRICEY"
        ? `Cao hơn ${percent}% mặt bằng`
        : "Ngang mặt bằng";
  return (
    <span
      title={note}
      className={`inline-flex shrink-0 items-center rounded border px-1.5 py-px text-[10px] font-semibold leading-4 ${STYLE[verdict]}`}
    >
      {label}
    </span>
  );
}
