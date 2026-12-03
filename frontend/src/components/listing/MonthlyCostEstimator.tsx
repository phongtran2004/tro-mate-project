"use client";

import { useState } from "react";
import { Calculator, Info } from "lucide-react";
import type { ListingPrice } from "@/types/listing";
import { formatCurrency } from "@/lib/utils";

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
  // Giới hạn theo số người tối đa chủ trọ khai cho phòng; phòng chưa khai thì cho nhập tới 10 người
  const hasCapacity = Boolean(capacity && capacity > 0);
  const maxPeople = hasCapacity ? (capacity as number) : 10;
  const fixedPeople = hasCapacity && maxPeople === 1;
  const [people, setPeople] = useState(1);
  const [peopleText, setPeopleText] = useState("1");
  const clampPeople = (value: number) => Math.min(maxPeople, Math.max(1, Math.round(value)));
  const applyPeople = (value: number) => {
    const next = clampPeople(Number.isFinite(value) ? value : 1);
    setPeople(next);
    setPeopleText(String(next));
  };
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
      amount: roundThousand(perPerson ? price.water * people : price.water * WATER_M3_PER_PERSON * people),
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
  const serviceFees = total - (rent ?? 0);
  const deposit = price.deposit && price.deposit > 0 ? price.deposit : null;

  return (
    <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Calculator className="w-5 h-5 text-[#e03c31]" aria-hidden="true" />
        <h2 className="text-base sm:text-lg font-bold text-slate-900">
          Chi phí thực tế hàng tháng <span className="font-normal text-slate-500 text-sm">(ước tính)</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Cột trái: lựa chọn + bảng chi tiết */}
        <div className="space-y-3 lg:col-span-3">
          <div className="grid grid-cols-1 items-start gap-4 rounded-lg border border-slate-100 bg-slate-50 p-3 sm:grid-cols-[auto_1fr]">
            <div className="space-y-1.5">
              <label htmlFor="cost-people" className="block text-xs font-semibold text-slate-700">
                Số người ở
              </label>
              {fixedPeople ? (
                <div className="flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900">
                  1 người
                </div>
              ) : (
                /* Nhập tùy ý, tự giới hạn trong khoảng phòng cho phép */
                <div className="inline-flex h-9 items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-[#e03c31] focus-within:ring-2 focus-within:ring-[#e03c31]/20">
                  <button
                    type="button"
                    aria-label="Bớt một người"
                    onClick={() => applyPeople(people - 1)}
                    disabled={people <= 1}
                    className="w-9 text-base font-bold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 cursor-pointer"
                  >
                    −
                  </button>
                  <input
                    id="cost-people"
                    type="text"
                    inputMode="numeric"
                    value={peopleText}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 2);
                      setPeopleText(digits);
                      if (digits) setPeople(clampPeople(Number(digits)));
                    }}
                    onBlur={() => applyPeople(Number(peopleText))}
                    className="w-12 border-x border-slate-200 text-center text-sm font-semibold text-slate-900 outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Thêm một người"
                    onClick={() => applyPeople(people + 1)}
                    disabled={people >= maxPeople}
                    className="w-9 text-base font-bold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              )}
              <span className="block text-[11px] text-slate-500">
                {fixedPeople ? "Phòng chỉ cho 1 người" : hasCapacity ? `Tối đa ${maxPeople} người` : "Chủ trọ chưa ghi số người tối đa"}
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">Mức dùng điện</span>
              <div
                className="inline-flex flex-wrap items-stretch rounded-lg border border-slate-200 bg-white p-0.5"
                role="radiogroup"
                aria-label="Mức dùng điện"
              >
                {USAGE_PRESETS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    role="radio"
                    aria-checked={usage === p.key}
                    onClick={() => setUsage(p.key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      usage === p.key ? "bg-[#e03c31] text-white" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <span className="block text-[11px] text-slate-500">~{preset.kwhPerPerson} kWh mỗi người/tháng</span>
            </div>
          </div>

          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
            {lines.map((line) => (
              <div key={line.label} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800">{line.label}</span>
                  <span className={`block truncate text-xs ${line.amount === null ? "text-amber-700" : "text-slate-500"}`}>
                    {line.detail}
                  </span>
                </div>
                <span className={line.amount === null ? "shrink-0 text-xs text-slate-400" : "shrink-0 font-semibold text-slate-900"}>
                  {line.amount === null ? "Chưa tính" : formatCurrency(line.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Cột phải: tổng nổi bật */}
        <div className="lg:col-span-2">
          <div className="flex h-full flex-col justify-between gap-4 rounded-xl border border-red-100 bg-red-50/60 p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-red-800">Tổng mỗi tháng</p>
              <p className="mt-1 text-2xl sm:text-3xl font-bold text-[#e03c31]">{formatCurrency(total)}</p>
              <p className="mt-1 text-xs text-slate-600">
                {people > 1 ? `≈ ${formatCurrency(perPersonTotal)} mỗi người · ` : ""}
                {people} người · {preset.label.toLowerCase()}
              </p>
              {rent !== null && serviceFees > 0 && (
                <p className="mt-3 text-xs text-slate-600">
                  Giá đăng {formatCurrency(rent)} + điện, nước, mạng{" "}
                  <span className="font-semibold text-slate-800">{formatCurrency(serviceFees)}</span>
                </p>
              )}
              {missing.length > 0 && (
                <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
                  Chưa gồm {missing.join(", ")} (chủ trọ chưa ghi)
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-red-100 pt-3 text-sm">
              <span className="text-slate-700">
                Tiền cọc
                <span className="block text-[11px] text-slate-500">Trả một lần, không cộng vào tổng</span>
              </span>
              <span className={deposit ? "font-semibold text-slate-900" : "text-xs text-slate-400"}>
                {deposit ? formatCurrency(deposit) : "Chưa ghi"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-1.5 text-[11px] leading-4 text-slate-500">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        <p>
          Giả định: điện {USAGE_PRESETS.map((p) => `${p.label.toLowerCase()} ~${p.kwhPerPerson} kWh`).join(", ")} mỗi
          người/tháng; giá nước từ {formatCurrency(WATER_PER_PERSON_THRESHOLD)} trở lên hiểu là tính theo người, thấp
          hơn hiểu là theo m³ với ~{WATER_M3_PER_PERSON} m³/người. Các phí khác (gửi xe, rác…) nếu có, hãy hỏi thêm chủ trọ.
        </p>
      </div>
    </div>
  );
}
