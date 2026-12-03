"use client";

import { useState } from "react";
import { Calculator, Info } from "lucide-react";
import type { ListingPrice } from "@/types/listing";
import { formatCurrency } from "@/lib/utils";
import { CustomDropdown } from "@/components/ui/CustomDropdown";

/** Mức dùng điện mỗi người/tháng (giả định phổ biến của phòng trọ). */
const USAGE_PRESETS = [
  { key: "save", label: "Tiết kiệm", kwhPerPerson: 60 },
  { key: "normal", label: "Bình thường", kwhPerPerson: 100 },
  { key: "ac", label: "Dùng máy lạnh nhiều", kwhPerPerson: 180 },
] as const;

type UsageKey = (typeof USAGE_PRESETS)[number]["key"];

/** Giá nước từ mức này trở lên được hiểu là tính theo đầu người; thấp hơn là theo m³. */
const WATER_PER_PERSON_THRESHOLD = 50_000;
/** Lượng nước giả định mỗi người/tháng khi chủ trọ tính theo m³. */
const WATER_M3_PER_PERSON = 4;

const roundThousand = (value: number) => Math.round(value / 1000) * 1000;

interface CostLine {
  label: string;
  detail: string;
  amount: number | null; // null = chủ trọ chưa ghi, không cộng vào tổng
}

interface MonthlyCostEstimatorProps {
  price: ListingPrice;
  capacity?: number;
}

/**
 * Ước tính chi phí thực tế mỗi tháng (tiền phòng + điện + nước + internet) theo số người ở
 * và thói quen dùng điện. Chỉ dùng giá chủ trọ đã ghi; khoản nào chưa ghi thì nêu rõ và
 * không cộng vào tổng, không tự đoán giá.
 */
export function MonthlyCostEstimator({ price, capacity }: MonthlyCostEstimatorProps) {
  const maxPeople = capacity && capacity > 0 ? Math.min(capacity, 8) : 4;
  const [people, setPeople] = useState(1);
  const [usage, setUsage] = useState<UsageKey>("normal");
  const preset = USAGE_PRESETS.find((p) => p.key === usage) ?? USAGE_PRESETS[1];

  const missing: string[] = [];
  const lines: CostLine[] = [];

  const rent = price.monthly > 0 ? price.monthly : null;
  if (rent === null) missing.push("tiền phòng (thỏa thuận)");
  lines.push({ label: "Tiền phòng", detail: "Theo giá đăng", amount: rent });

  if (price.electricity) {
    const kwh = preset.kwhPerPerson * people;
    lines.push({
      label: "Điện",
      detail: `${formatCurrency(price.electricity)}/kWh × ${kwh} kWh`,
      amount: roundThousand(price.electricity * kwh),
    });
  } else {
    missing.push("tiền điện");
    lines.push({ label: "Điện", detail: "Chủ trọ chưa ghi giá điện", amount: null });
  }

  if (price.water) {
    const perPerson = price.water >= WATER_PER_PERSON_THRESHOLD;
    lines.push({
      label: "Nước",
      detail: perPerson
        ? `${formatCurrency(price.water)}/người × ${people} người`
        : `${formatCurrency(price.water)}/m³ × ${WATER_M3_PER_PERSON * people} m³`,
      amount: roundThousand(
        perPerson ? price.water * people : price.water * WATER_M3_PER_PERSON * people,
      ),
    });
  } else {
    missing.push("tiền nước");
    lines.push({ label: "Nước", detail: "Chủ trọ chưa ghi giá nước", amount: null });
  }

  if (price.internet) {
    lines.push({ label: "Internet / Wifi", detail: "Theo phòng", amount: price.internet });
  } else {
    missing.push("internet");
    lines.push({ label: "Internet / Wifi", detail: "Chủ trọ chưa ghi", amount: null });
  }

  const total = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const perPersonTotal = roundThousand(total / people);
  const deposit = price.deposit && price.deposit > 0 ? price.deposit : null;

  return (
    <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Calculator className="w-5 h-5 text-[#e03c31]" aria-hidden="true" />
        <h2 className="text-base sm:text-lg font-bold text-slate-900">
          Chi phí thực tế hàng tháng <span className="font-normal text-slate-500 text-sm">(ước tính)</span>
        </h2>
      </div>

      <div className="flex flex-wrap items-end gap-4 text-xs">
        <div className="space-y-1 w-36">
          <span className="block font-semibold text-slate-700">Số người ở</span>
          {/* Dùng dropdown chung của hệ thống thay cho thẻ select mặc định của trình duyệt */}
          <CustomDropdown
            variant="form"
            value={String(people)}
            options={Array.from({ length: maxPeople }, (_, i) => ({ label: `${i + 1} người`, value: String(i + 1) }))}
            onChange={(value) => setPeople(Number(value))}
            searchable={false}
            popoverFullWidth
          />
        </div>

        <div className="space-y-1">
          <span className="block font-semibold text-slate-700">Mức dùng điện</span>
          <div className="flex flex-wrap gap-1.5">
            {USAGE_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setUsage(p.key)}
                className={`rounded-lg border px-3 py-2 font-semibold transition-colors ${
                  usage === p.key
                    ? "border-[#e03c31] bg-red-50 text-[#e03c31]"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
        {lines.map((line) => (
          <div key={line.label} className="flex items-center justify-between gap-3 px-3 py-2">
            <div>
              <span className="font-semibold text-slate-800">{line.label}</span>
              <span className={`block text-xs ${line.amount === null ? "text-amber-700" : "text-slate-500"}`}>
                {line.detail}
              </span>
            </div>
            <span className={line.amount === null ? "text-xs text-slate-400" : "font-semibold text-slate-900"}>
              {line.amount === null ? "Chưa tính" : formatCurrency(line.amount)}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 bg-slate-50 px-3 py-2.5">
          <span className="font-bold text-slate-900">Tổng mỗi tháng</span>
          <div className="text-right">
            <span className="block text-base font-bold text-[#e03c31]">{formatCurrency(total)}</span>
            {people > 1 && (
              <span className="block text-xs text-slate-600">≈ {formatCurrency(perPersonTotal)}/người</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm">
        <span className="font-semibold text-slate-800">
          Tiền cọc <span className="font-normal text-xs text-slate-500">(trả một lần, không cộng vào tổng)</span>
        </span>
        <span className={deposit ? "font-semibold text-slate-900" : "text-xs text-slate-400"}>
          {deposit ? formatCurrency(deposit) : "Chủ trọ chưa ghi"}
        </span>
      </div>

      <div className="flex items-start gap-1.5 text-[11px] leading-4 text-slate-500">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        <p>
          Giả định: điện {USAGE_PRESETS.map((p) => `${p.label.toLowerCase()} ~${p.kwhPerPerson} kWh`).join(", ")} mỗi
          người/tháng; giá nước từ {formatCurrency(WATER_PER_PERSON_THRESHOLD)} trở lên hiểu là tính theo người, thấp
          hơn hiểu là theo m³ với ~{WATER_M3_PER_PERSON} m³/người.
          {missing.length > 0 && ` Chưa tính ${missing.join(", ")} vì chủ trọ chưa ghi.`} Các phí khác (gửi xe, rác…)
          nếu có, hãy hỏi thêm chủ trọ.
        </p>
      </div>
    </div>
  );
}
