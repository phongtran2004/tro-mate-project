"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Phone,
  MessageSquare,
  Calendar,
  Sparkles,
  X,
  ChevronRight,
  User,
  Copy,
  Clock,
  ExternalLink,
  Loader2,
} from "lucide-react";
import type { CustomerLead } from "@/types/lead";
import type { LandlordStats } from "@/store/api/listingApi";
import { RangeKey, rangeLabel } from "@/lib/dateRange";
import { toast } from "sonner";

const getLeadStatusBadge = (status: string) => {
  switch (status) {
    case "MỚI":
    case "NEW":
      return "bg-emerald-50 text-emerald-800 border-emerald-200/90";
    case "ĐÃ GỌI":
    case "CONTACTED":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "HẸN XEM":
    case "APPOINTMENT":
      return "bg-amber-50 text-amber-800 border-amber-200/90";
    case "ĐÃ THUÊ":
    case "RENTED":
      return "bg-purple-50 text-purple-800 border-purple-200/90";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
};

const getLeadStatusDisplay = (rawStatus?: string) => {
  switch (rawStatus) {
    case "NEW":
    case "MỚI":
      return "MỚI";
    case "CONTACTED":
    case "ĐÃ GỌI":
      return "ĐÃ GỌI";
    case "APPOINTMENT":
    case "HẸN XEM":
      return "HẸN XEM";
    case "RENTED":
    case "ĐÃ THUÊ":
      return "ĐÃ THUÊ";
    default:
      return rawStatus || "MỚI";
  }
};

type Channel = "PHONE" | "ZALO" | "APPOINTMENT";

/** Phân loại kênh liên hệ của một khách (một khách có thể dùng nhiều kênh). */
function leadChannels(lead: CustomerLead): Record<Channel, boolean> {
  const hasAppointment =
    Boolean(lead.appointmentTime || lead.appointmentStatus || lead.status === "APPOINTMENT") ||
    Boolean(lead.interactionLogs?.some((log) => log.action === "BOOKED_TOUR"));
  const hasZalo = Boolean(lead.interactionLogs?.some((log) => log.action === "CHAT_ZALO"));
  const hasPhone =
    Boolean(lead.interactionLogs?.some((log) => log.action === "VIEWED_PHONE")) || (!hasAppointment && !hasZalo);
  return { PHONE: hasPhone, ZALO: hasZalo, APPOINTMENT: hasAppointment };
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_NAMES = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const pad = (value: number) => String(value).padStart(2, "0");
/** Đọc ngày giờ theo giờ Việt Nam, không phụ thuộc múi giờ của máy người xem. */
const vnParts = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + VN_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), weekday: d.getUTCDay() };
};

/** Nhãn trục ngang và nhãn chi tiết của một cột biểu đồ theo độ chia. */
function pointLabels(iso: string, granularity: LandlordStats["series"]["granularity"]) {
  const p = vnParts(iso);
  const dayMonth = `${pad(p.day)}/${pad(p.month)}`;
  switch (granularity) {
    case "hour":
      return { short: `${pad(p.hour)}h`, full: `${pad(p.hour)}:00 - ${pad((p.hour + 1) % 24)}:00, ${dayMonth}` };
    case "week": {
      const end = vnParts(new Date(new Date(iso).getTime() + 6 * 24 * 60 * 60 * 1000).toISOString());
      return { short: dayMonth, full: `Tuần ${dayMonth} - ${pad(end.day)}/${pad(end.month)}` };
    }
    case "month":
      return { short: `T${p.month}/${String(p.year).slice(2)}`, full: `Tháng ${p.month}/${p.year}` };
    default:
      return { short: dayMonth, full: `${DAY_NAMES[p.weekday]}, ${dayMonth}` };
  }
}

const GRANULARITY_TEXT: Record<LandlordStats["series"]["granularity"], string> = {
  hour: "theo giờ",
  day: "theo ngày",
  week: "theo tuần",
  month: "theo tháng",
};

/** Cần ít nhất chừng này khách trong khoảng mới đưa ra gợi ý khung giờ (tránh kết luận từ 1-2 khách). */
const MIN_LEADS_FOR_HOUR_TIP = 5;
const TIP_WINDOW_HOURS = 3;

export default function DashboardAnalyticsCharts({
  isEmpty = false,
  totalViews = 0,
  totalLeads = 0,
  range,
  stats,
  isStatsLoading = false,
  leads = [],
  leadsHref = "/quan-ly/khach-hang",
}: {
  isEmpty?: boolean;
  /** Tổng lượt xem cộng dồn và tổng khách từ trước tới nay: chỉ dùng để biết tài khoản đã có hoạt động chưa. */
  totalViews?: number;
  totalLeads?: number;
  /** Khoảng thời gian đang chọn ở bộ lọc của trang tổng quan. */
  range: RangeKey;
  stats?: LandlordStats;
  isStatsLoading?: boolean;
  /** Khách liên hệ lần đầu trong khoảng đang chọn. */
  leads?: CustomerLead[];
  /** Trang danh sách khách đã lọc đúng khoảng này. */
  leadsHref?: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const rangeText = rangeLabel(range);

  // Lọc danh sách khách hàng tương ứng với kênh được chọn
  const filteredLeads = useMemo(() => {
    if (!selectedChannel) return [];
    return leads.filter((lead) => leadChannels(lead)[selectedChannel]);
  }, [leads, selectedChannel]);

  // Phân tích kênh liên hệ của các khách trong khoảng đang chọn
  const channelStats = useMemo(() => {
    const counts: Record<Channel, number> = { PHONE: 0, ZALO: 0, APPOINTMENT: 0 };
    leads.forEach((lead) => {
      const channels = leadChannels(lead);
      (Object.keys(counts) as Channel[]).forEach((key) => {
        if (channels[key]) counts[key]++;
      });
    });
    const total = leads.length;
    const percent = (count: number) => (total === 0 ? 0 : Math.min(100, Math.round((count / total) * 100)));
    return {
      total,
      phone: { count: counts.PHONE, percent: percent(counts.PHONE) },
      zalo: { count: counts.ZALO, percent: percent(counts.ZALO) },
      appointment: { count: counts.APPOINTMENT, percent: percent(counts.APPOINTMENT) },
    };
  }, [leads]);

  // Gợi ý khung giờ: đếm khách theo giờ liên hệ (giờ Việt Nam) trong khoảng đang chọn, tìm 3 giờ liền nhau đông nhất
  const hourTip = useMemo(() => {
    const histogram = Array.from({ length: 24 }, () => 0);
    leads.forEach((lead) => {
      if (lead.createdAt) histogram[vnParts(lead.createdAt).hour]++;
    });
    const total = histogram.reduce((sum, value) => sum + value, 0);
    if (total < MIN_LEADS_FOR_HOUR_TIP) return { histogram, total, window: null };
    let bestStart = 0;
    let bestCount = -1;
    for (let start = 0; start < 24; start++) {
      let count = 0;
      for (let k = 0; k < TIP_WINDOW_HOURS; k++) count += histogram[(start + k) % 24];
      if (count > bestCount) {
        bestCount = count;
        bestStart = start;
      }
    }
    return { histogram, total, window: { start: bestStart, end: (bestStart + TIP_WINDOW_HOURS) % 24, count: bestCount } };
  }, [leads]);

  if (isEmpty || (totalViews === 0 && totalLeads === 0)) {
    return (
      <div className="bg-white rounded-xl p-6 sm:p-8 border border-slate-200 shadow-xs text-center space-y-3">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <TrendingUp className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-bold text-sm sm:text-base text-slate-800">Chưa có dữ liệu phân tích tương tác</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
            Biểu đồ khách liên hệ theo ngày sẽ bắt đầu ghi nhận và hiển thị ngay khi bạn đăng bài phòng trọ đầu tiên.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/dang-tin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] text-white text-xs font-bold transition-colors shadow-xs"
          >
            Đăng bài ngay để kích hoạt phân tích
          </Link>
        </div>
      </div>
    );
  }

  const series = stats?.series;
  const currentData = (series?.points ?? []).map((point) => {
    const labels = pointLabels(point.start, series!.granularity);
    return { ...point, day: labels.short, fullDate: labels.full };
  });
  const maxLeads = Math.max(...currentData.map((d) => d.leads), 1);
  const maxViews = Math.max(...currentData.map((d) => d.views), 1);
  // Nhiều cột (30 ngày, tháng này...) thì chỉ ghi nhãn cách quãng để chữ không chồng nhau
  const labelEvery = Math.max(1, Math.ceil(currentData.length / 8));

  const svgWidth = 600;
  const svgHeight = 200;
  const paddingX = 40;
  const paddingTop = 25;
  const paddingBottom = 35;
  const chartHeight = svgHeight - paddingTop - paddingBottom;
  const chartWidth = svgWidth - paddingX * 2;
  const slotWidth = chartWidth / Math.max(currentData.length, 1);

  const points = currentData.map((item, idx) => {
    const x =
      currentData.length === 1 ? paddingX + chartWidth / 2 : paddingX + (idx / (currentData.length - 1)) * chartWidth;
    const yLeads = paddingTop + chartHeight - (item.leads / maxLeads) * (chartHeight * 0.9);
    const viewsHeight = (item.views / maxViews) * (chartHeight * 0.9);
    return { ...item, x, yLeads, viewsHeight };
  });

  const createSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return "";
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpx = p0.x + (p1.x - p0.x) / 2;
      d += ` C ${cpx} ${p0.y}, ${cpx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const leadsPath = createSmoothPath(points.map((p) => ({ x: p.x, y: p.yLeads })));
  const leadsAreaPath =
    points.length > 1
      ? `${leadsPath} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`
      : "";

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : points[points.length - 1];
  // "Từ trước tới nay": thẻ dùng tổng lượt xem cộng dồn, biểu đồ chỉ có lượt xem ghi kèm thời điểm
  const viewsDiffer = stats?.viewsBasis === "viewCount" && series && series.totalViews !== stats.views;

  return (
    <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
      {/* Tiêu đề & phạm vi thời gian (đổi ở bộ lọc đầu trang) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-sm sm:text-base text-slate-900">Lượt xem & khách liên hệ theo thời gian</h2>
            <p className="text-[11px] text-slate-500">
              {series ? `Thống kê ${GRANULARITY_TEXT[series.granularity]}` : "Thống kê"} trên các tin đăng của bạn · đổi khoảng
              thời gian ở bộ lọc phía trên
            </p>
          </div>
        </div>
        <span className="self-start sm:self-auto rounded bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
          {rangeText}
        </span>
      </div>

      {/* Nội dung Biểu đồ: Lưới 2 phần (Biểu đồ xu hướng + Phân bổ kênh) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Biểu đồ Xu hướng (Chiếm 2 cột) */}
        <div className="lg:col-span-2 space-y-3">
          {/* Chú thích & tổng của khoảng */}
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-red-200" />
                <span className="text-slate-600 font-medium">
                  Lượt xem <span className="font-bold text-slate-800">{(series?.totalViews ?? 0).toLocaleString("vi-VN")}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-blue-600" />
                <span className="text-slate-600 font-medium">
                  Khách liên hệ <span className="font-bold text-slate-800">{(series?.totalLeads ?? 0).toLocaleString("vi-VN")}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-purple-600" />
                <span className="text-slate-600 font-medium">
                  Lịch hẹn mới <span className="font-bold text-slate-800">{(stats?.appointments ?? 0).toLocaleString("vi-VN")}</span>
                </span>
              </div>
            </div>

            {/* Tóm tắt cột đang chọn */}
            {activePoint && (
              <div className="bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-700 flex items-center gap-2">
                <span>{activePoint.fullDate}:</span>
                <span className="text-[#e03c31] font-bold">{activePoint.views} lượt xem</span>
                <span className="text-blue-600 font-bold">{activePoint.leads} khách</span>
              </div>
            )}
          </div>

          {/* Khung vẽ biểu đồ SVG Responsive: cột = lượt xem, đường = khách liên hệ (mỗi loại có thang riêng) */}
          <div className="relative w-full h-56 bg-slate-50/60 rounded-xl border border-slate-200/80 p-2 overflow-hidden select-none">
            {!series ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {isStatsLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Đang tải số liệu...
                  </>
                ) : (
                  "Chưa tải được số liệu, vui lòng thử lại sau"
                )}
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-full overflow-visible"
                preserveAspectRatio="none"
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <defs>
                  <linearGradient id="leadsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                  const y = paddingTop + chartHeight * ratio;
                  return (
                    <line
                      key={idx}
                      x1={paddingX}
                      y1={y}
                      x2={svgWidth - paddingX}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  );
                })}

                {points.map((pt, idx) => (
                  <rect
                    key={`v-${idx}`}
                    x={pt.x - Math.min(slotWidth * 0.3, 14)}
                    y={paddingTop + chartHeight - pt.viewsHeight}
                    width={Math.min(slotWidth * 0.6, 28)}
                    height={pt.viewsHeight}
                    fill={hoveredIndex === idx ? "#fca5a5" : "#fecaca"}
                    rx="2"
                  />
                ))}

                {leadsAreaPath && <path d={leadsAreaPath} fill="url(#leadsGradient)" />}
                <path
                  d={leadsPath}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {points.map((pt, idx) => {
                  const isHovered = hoveredIndex === idx;
                  const showLabel = idx % labelEvery === 0 || idx === points.length - 1;
                  return (
                    <g key={idx} className="cursor-pointer" onMouseEnter={() => setHoveredIndex(idx)}>
                      <rect
                        x={pt.x - slotWidth / 2}
                        y={paddingTop}
                        width={slotWidth}
                        height={chartHeight}
                        fill={isHovered ? "rgba(226, 232, 240, 0.4)" : "transparent"}
                        rx="4"
                      />
                      {isHovered && (
                        <line
                          x1={pt.x}
                          y1={paddingTop}
                          x2={pt.x}
                          y2={paddingTop + chartHeight}
                          stroke="#94a3b8"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.yLeads}
                        r={isHovered ? 4.5 : points.length > 16 ? 2 : 3}
                        fill="#ffffff"
                        stroke="#2563eb"
                        strokeWidth={isHovered ? 2.5 : 2}
                        className="transition-all duration-150"
                      />
                      {(showLabel || isHovered) && (
                        <text
                          x={pt.x}
                          y={svgHeight - 10}
                          textAnchor="middle"
                          className={`text-[11px] font-bold ${isHovered ? "fill-slate-900 font-extrabold" : "fill-slate-500"}`}
                        >
                          {pt.day}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          <p className="text-[11px] text-slate-400 italic text-right">
            * Lượt xem là số lần mở trang chi tiết tin; di chuột vào từng cột để xem số liệu
            {viewsDiffer &&
              ` · Biểu đồ chỉ gồm lượt xem có ghi thời điểm (${series!.totalViews.toLocaleString("vi-VN")}), thẻ "Lượt xem tin" dùng tổng cộng dồn (${stats!.views.toLocaleString("vi-VN")})`}
          </p>
        </div>

        {/* Cột Phân Tích Kênh Liên Hệ */}
        <div className="space-y-3.5 bg-slate-50/80 rounded-xl p-4 sm:p-4.5 border border-slate-200 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
              <span>Kênh khách liên hệ nhiều nhất</span>
              <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.2 rounded">
                {rangeText}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Phân loại cách thức khách thuê tiếp cận phòng của bạn
            </p>

            <div className="mt-3.5 space-y-2">
              {/* Kênh 1: Gọi điện thoại */}
              <div
                onClick={() => setSelectedChannel("PHONE")}
                className="p-2.5 -mx-2 rounded-xl border border-transparent hover:border-slate-200 hover:bg-white hover:shadow-xs transition-all cursor-pointer group"
                title="Bấm để xem danh sách khách gọi điện"
              >
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="flex items-center gap-1.5 text-slate-700 group-hover:text-emerald-700 transition-colors">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" /> Gọi điện thoại
                  </span>
                  <div className="flex items-center gap-1 text-slate-900">
                    <span className="font-bold">
                      {channelStats.total > 0
                        ? `${channelStats.phone.percent}% (${channelStats.phone.count}/${channelStats.total} khách)`
                        : "0 khách"}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    style={{ width: `${channelStats.phone.percent}%` }}
                  />
                </div>
              </div>

              {/* Kênh 2: Chat Zalo */}
              <div
                onClick={() => setSelectedChannel("ZALO")}
                className="p-2.5 -mx-2 rounded-xl border border-transparent hover:border-slate-200 hover:bg-white hover:shadow-xs transition-all cursor-pointer group"
                title="Bấm để xem danh sách khách chat Zalo"
              >
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="flex items-center gap-1.5 text-slate-700 group-hover:text-blue-700 transition-colors">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" /> Chat Zalo
                  </span>
                  <div className="flex items-center gap-1 text-slate-900">
                    <span className="font-bold">
                      {channelStats.total > 0
                        ? `${channelStats.zalo.percent}% (${channelStats.zalo.count}/${channelStats.total} khách)`
                        : "0 khách"}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-500"
                    style={{ width: `${channelStats.zalo.percent}%` }}
                  />
                </div>
              </div>

              {/* Kênh 3: Đặt lịch xem phòng */}
              <div
                onClick={() => setSelectedChannel("APPOINTMENT")}
                className="p-2.5 -mx-2 rounded-xl border border-transparent hover:border-slate-200 hover:bg-white hover:shadow-xs transition-all cursor-pointer group"
                title="Bấm để xem danh sách khách đặt lịch xem phòng"
              >
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="flex items-center gap-1.5 text-slate-700 group-hover:text-purple-700 transition-colors">
                    <Calendar className="w-3.5 h-3.5 text-purple-600" /> Đặt lịch xem phòng
                  </span>
                  <div className="flex items-center gap-1 text-slate-900">
                    <span className="font-bold">
                      {channelStats.total > 0
                        ? `${channelStats.appointment.percent}% (${channelStats.appointment.count}/${channelStats.total} khách)`
                        : "0 khách"}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-500 rounded-full transition-all duration-500"
                    style={{ width: `${channelStats.appointment.percent}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-400 italic text-center pt-1">
              * Nhấp vào từng dòng để xem danh sách khách hàng chi tiết
            </p>
          </div>

          {/* Gợi ý tính từ giờ liên hệ thực tế của khách trong khoảng đang chọn */}
          <div className="pt-3 border-t border-slate-200 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 text-amber-800 font-bold text-[11px]">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Gợi ý tối ưu tin đăng</span>
            </div>
            {hourTip.window ? (
              <>
                <div className="flex items-end gap-px h-8" aria-hidden="true">
                  {hourTip.histogram.map((count, hour) => {
                    const max = Math.max(...hourTip.histogram, 1);
                    const w = hourTip.window!;
                    const inWindow = w.start < w.end ? hour >= w.start && hour < w.end : hour >= w.start || hour < w.end;
                    return (
                      <div
                        key={hour}
                        title={`${pad(hour)}:00 - ${count} khách`}
                        className={`flex-1 rounded-t-sm ${inWindow ? "bg-amber-500" : "bg-slate-300"}`}
                        style={{ height: `${Math.max(8, (count / max) * 100)}%` }}
                      />
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {rangeText}, <strong>{hourTip.window.count}/{hourTip.total} khách</strong> (
                  {Math.round((hourTip.window.count / hourTip.total) * 100)}%) liên hệ lần đầu trong khung{" "}
                  <strong>
                    {pad(hourTip.window.start)}:00 - {pad(hourTip.window.end)}:00
                  </strong>
                  . Cân nhắc đẩy tin ngay trước khung giờ này và giữ điện thoại sẵn sàng để trả lời khách.
                </p>
              </>
            ) : (
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Cần ít nhất {MIN_LEADS_FOR_HOUR_TIP} khách liên hệ trong khoảng ({rangeText.toLowerCase()} mới có {hourTip.total})
                để gợi ý khung giờ hiệu quả. Trong lúc chờ, hãy trả lời khách sớm và giữ ảnh, giá, tiện ích của tin luôn rõ ràng.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Modal Chi tiết khách hàng theo kênh liên hệ */}
      {selectedChannel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedChannel(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    selectedChannel === "PHONE"
                      ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                      : selectedChannel === "ZALO"
                      ? "bg-blue-50 text-blue-600 border-blue-100"
                      : "bg-purple-50 text-purple-600 border-purple-100"
                  }`}
                >
                  {selectedChannel === "PHONE" && <Phone className="w-4 h-4" />}
                  {selectedChannel === "ZALO" && <MessageSquare className="w-4 h-4" />}
                  {selectedChannel === "APPOINTMENT" && <Calendar className="w-4 h-4" />}
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-slate-900">
                    {selectedChannel === "PHONE" && "Khách hàng Gọi điện thoại"}
                    {selectedChannel === "ZALO" && "Khách hàng Chat Zalo"}
                    {selectedChannel === "APPOINTMENT" && "Khách hàng Đặt lịch xem phòng"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Có {filteredLeads.length} khách hàng tiếp cận qua kênh này · {rangeText}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedChannel(null)}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
              {filteredLeads.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Chưa có khách hàng nào trong kênh này.
                </div>
              ) : (
                filteredLeads.map((lead) => {
                  const cleanPhone = (lead.phoneNumber || "").replace(/[^0-9]/g, "");
                  const zaloUrl = `https://zalo.me/${cleanPhone.replace(/^0/, "84")}`;

                  return (
                    <div
                      key={lead.id}
                      className="p-3.5 bg-slate-50 hover:bg-slate-100/70 rounded-xl border border-slate-200 transition-colors space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{lead.customerName}</p>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{lead.phoneNumber}</p>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${getLeadStatusBadge(
                            lead.status
                          )}`}
                        >
                          {getLeadStatusDisplay(lead.status)}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200/80 space-y-1.5">
                        <p className="font-medium text-slate-800 line-clamp-1">
                          🏠 {lead.listingTitle || "Phòng trọ cho thuê"}
                        </p>
                        {selectedChannel === "PHONE" && (() => {
                          const phoneLog = lead.interactionLogs?.find((l) => l.action === "VIEWED_PHONE");
                          const actionLabel = phoneLog?.actionLabel;

                          if (!actionLabel) return null;

                          const isCopy = actionLabel === "Khách đã sao chép số điện thoại";

                          return (
                            <p className="text-emerald-700 text-[11px] flex items-center gap-1.5 font-medium pt-0.5">
                              {isCopy ? (
                                <Copy className="w-3 h-3 text-teal-600 shrink-0" />
                              ) : (
                                <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                              )}
                              <span>{actionLabel}</span>
                            </p>
                          );
                        })()}
                        {selectedChannel === "ZALO" && (
                          <p className="text-blue-700 text-[11px] flex items-center gap-1 font-medium pt-0.5">
                            <MessageSquare className="w-3 h-3" /> Khách đã mở liên hệ qua Chat Zalo
                          </p>
                        )}
                        {selectedChannel === "APPOINTMENT" && (
                          <>
                            {lead.appointmentTime && (
                              <div className="flex items-center gap-1.5 text-purple-700 font-semibold pt-0.5">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>Lịch hẹn xem: {lead.appointmentTime}</span>
                              </div>
                            )}
                            {lead.appointmentNote && lead.appointmentNote.trim() && (
                              <div className="text-[11px] bg-purple-50/70 p-2 rounded-md border border-purple-200/60 mt-1">
                                <span className="font-semibold text-purple-900">Lời nhắn khi đặt lịch:</span>{" "}
                                <span className="italic text-purple-800">&ldquo;{lead.appointmentNote}&rdquo;</span>
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* Nút hành động */}
                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(lead.phoneNumber);
                            toast.success(`Đã sao chép SĐT: ${lead.phoneNumber}`);
                          }}
                          className="h-7 px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Copy className="w-3 h-3 text-slate-400" />
                          <span>Sao chép</span>
                        </button>
                        <a
                          href={`tel:${cleanPhone}`}
                          className="h-7 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-[11px] border border-emerald-200 flex items-center gap-1 transition-colors"
                        >
                          <Phone className="w-3 h-3" />
                          <span>Gọi ngay</span>
                        </a>
                        <a
                          href={zaloUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-7 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-[11px] border border-blue-200 flex items-center gap-1 transition-colors"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Chat Zalo</span>
                        </a>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 sm:px-5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
              <Link
                href={leadsHref}
                className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center"
              >
                Xem khách {rangeText.toLowerCase()} trong Quản lý khách hàng <ExternalLink className="w-3.5 h-3.5 ml-1" />
              </Link>
              <button
                onClick={() => setSelectedChannel(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
