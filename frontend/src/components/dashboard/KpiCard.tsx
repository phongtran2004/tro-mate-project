import Link from "next/link";
import { ArrowUpRight, LucideIcon } from "lucide-react";

const TONES = {
  red: "bg-red-50 text-[#e03c31] border-red-100",
  blue: "bg-blue-50 text-blue-600 border-blue-100",
  green: "bg-emerald-50 text-emerald-600 border-emerald-100",
  purple: "bg-purple-50 text-purple-600 border-purple-100",
  amber: "bg-amber-50 text-amber-700 border-amber-100",
} as const;

export interface KpiCardProps {
  href: string;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  label: string;
  value: string | number;
  /** Phạm vi thời gian của con số, luôn hiển thị trên thẻ: "Hôm nay", "7 ngày qua", "Từ trước tới nay"... */
  scope: string;
  hint?: string;
}

/** Thẻ chỉ số dùng chung cho mọi trang tổng quan: con số + phạm vi thời gian + bấm để xem danh sách tương ứng. */
export function KpiCard({ href, icon: Icon, tone = "red", label, value, scope, hint }: KpiCardProps) {
  return (
    <Link
      href={href}
      className="group bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-start gap-3.5 hover:border-red-300 hover:shadow-sm transition-colors"
    >
      <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${TONES[tone]}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-slate-500 font-medium truncate">{label}</p>
          <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#e03c31] shrink-0" />
        </div>
        <p className="text-xl sm:text-2xl font-bold text-slate-900">
          {typeof value === "number" ? value.toLocaleString("vi-VN") : value}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{scope}</span>
          {hint && <span className="text-[10px] text-slate-400 truncate">{hint}</span>}
        </div>
      </div>
    </Link>
  );
}
