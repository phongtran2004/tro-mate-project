"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Eye,
  Users,
  Phone,
  MessageSquare,
  Bookmark,
  Calendar,
  Sparkles,
  Info,
} from "lucide-react";

interface DailyDataPoint {
  day: string;
  fullDate: string;
  views: number;
  leads: number;
}

const DATA_7_DAYS: DailyDataPoint[] = [
  { day: "T2", fullDate: "Thứ Hai, 07/10", views: 98, leads: 1 },
  { day: "T3", fullDate: "Thứ Ba, 08/10", views: 135, leads: 2 },
  { day: "T4", fullDate: "Thứ Tư, 09/10", views: 120, leads: 1 },
  { day: "T5", fullDate: "Thứ Năm, 10/10", views: 175, leads: 3 },
  { day: "T6", fullDate: "Thứ Sáu, 11/10", views: 220, leads: 4 },
  { day: "T7", fullDate: "Thứ Bảy, 12/10", views: 295, leads: 7 },
  { day: "CN", fullDate: "Chủ Nhật, 13/10", views: 260, leads: 5 },
];

const DATA_30_DAYS: DailyDataPoint[] = [
  { day: "Tuần 1", fullDate: "16/09 - 22/09", views: 680, leads: 12 },
  { day: "Tuần 2", fullDate: "23/09 - 29/09", views: 820, leads: 16 },
  { day: "Tuần 3", fullDate: "30/09 - 06/10", views: 950, leads: 21 },
  { day: "Tuần 4", fullDate: "07/10 - 13/10", views: 1303, leads: 23 },
];

export default function DashboardAnalyticsCharts({ isEmpty = false }: { isEmpty?: boolean }) {
  const [timeRange, setTimeRange] = useState<"7d" | "30d">("7d");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (isEmpty) {
    return (
      <div className="bg-white rounded-xl p-6 sm:p-8 border border-slate-200 shadow-xs text-center space-y-3">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <TrendingUp className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-bold text-sm sm:text-base text-slate-800">Chưa có dữ liệu phân tích tương tác</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
            Biểu đồ xu hướng lượt xem và khách liên hệ theo ngày sẽ bắt đầu ghi nhận và hiển thị ngay khi bạn đăng bài phòng trọ đầu tiên.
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

  const currentData = timeRange === "7d" ? DATA_7_DAYS : DATA_30_DAYS;

  const maxViews = Math.max(...currentData.map((d) => d.views), 1);
  const maxLeads = Math.max(...currentData.map((d) => d.leads), 1);

  const svgWidth = 600;
  const svgHeight = 200;
  const paddingX = 40;
  const paddingTop = 25;
  const paddingBottom = 35;
  const chartHeight = svgHeight - paddingTop - paddingBottom;
  const chartWidth = svgWidth - paddingX * 2;

  const points = currentData.map((item, idx) => {
    const x = paddingX + (idx / (currentData.length - 1)) * chartWidth;
    const yViews = paddingTop + chartHeight - (item.views / maxViews) * (chartHeight * 0.9);
    const yLeads = paddingTop + chartHeight - (item.leads / maxLeads) * (chartHeight * 0.7);
    return { ...item, x, yViews, yLeads };
  });

  const createSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return "";
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cp1x = p0.x + (p1.x - p0.x) / 2;
      const cp1y = p0.y;
      const cp2x = p0.x + (p1.x - p0.x) / 2;
      const cp2y = p1.y;
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const viewsPath = createSmoothPath(points.map((p) => ({ x: p.x, y: p.yViews })));
  const leadsPath = createSmoothPath(points.map((p) => ({ x: p.x, y: p.yLeads })));

  const viewsAreaPath = `${viewsPath} L ${points[points.length - 1].x} ${
    paddingTop + chartHeight
  } L ${points[0].x} ${paddingTop + chartHeight} Z`;

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : points[points.length - 1];

  return (
    <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
      {/* Tiêu đề & Bộ lọc */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base text-slate-900">
                Xu hướng tương tác & Khách liên hệ hằng ngày
              </h2>
              <p className="text-[11px] text-slate-500">
                Theo dõi biến động lượt xem tin và cuộc gọi từ khách thuê để tối ưu giờ đẩy tin
              </p>
            </div>
          </div>
        </div>

        {/* Tab chọn thời gian */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg self-start sm:self-auto">
          <button
            onClick={() => {
              setTimeRange("7d");
              setHoveredIndex(null);
            }}
            className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
              timeRange === "7d"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            7 ngày qua
          </button>
          <button
            onClick={() => {
              setTimeRange("30d");
              setHoveredIndex(null);
            }}
            className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
              timeRange === "30d"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            30 ngày qua
          </button>
        </div>
      </div>

      {/* Nội dung Biểu đồ: Lưới 2 phần (Biểu đồ đường xu hướng + Phân bổ kênh) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Biểu đồ Xu hướng (Chiếm 2 cột) */}
        <div className="lg:col-span-2 space-y-3">
          {/* Chú thích & Tóm tắt điểm đang chọn */}
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#e03c31]" />
                <span className="text-slate-600 font-medium">Lượt xem tin (Views)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-blue-600" />
                <span className="text-slate-600 font-medium">Khách liên hệ (Leads)</span>
              </div>
            </div>

            {/* Tooltip tóm tắt ngày */}
            {activePoint && (
              <div className="bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-700 flex items-center gap-2">
                <span>{activePoint.fullDate}:</span>
                <span className="text-[#e03c31] font-bold">{activePoint.views} lượt xem</span>
                <span>·</span>
                <span className="text-blue-600 font-bold">{activePoint.leads} khách hỏi</span>
              </div>
            )}
          </div>

          {/* Khung vẽ biểu đồ SVG Responsive */}
          <div className="relative w-full h-56 bg-slate-50/60 rounded-xl border border-slate-200/80 p-2 overflow-hidden select-none">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e03c31" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#e03c31" stopOpacity="0.0" />
                </linearGradient>

                <linearGradient id="leadsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity="0.2" />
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

              <path d={viewsAreaPath} fill="url(#viewsGradient)" />

              <path
                d={viewsPath}
                fill="none"
                stroke="#e03c31"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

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

                return (
                  <g
                    key={idx}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                  >
                    <rect
                      x={pt.x - chartWidth / (currentData.length * 2)}
                      y={paddingTop}
                      width={chartWidth / currentData.length}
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
                      cy={pt.yViews}
                      r={isHovered ? 5 : 3.5}
                      fill="#ffffff"
                      stroke="#e03c31"
                      strokeWidth={isHovered ? 2.5 : 2}
                      className="transition-all duration-150"
                    />

                    <circle
                      cx={pt.x}
                      cy={pt.yLeads}
                      r={isHovered ? 4.5 : 3}
                      fill="#ffffff"
                      stroke="#2563eb"
                      strokeWidth={isHovered ? 2.5 : 2}
                      className="transition-all duration-150"
                    />

                    <text
                      x={pt.x}
                      y={svgHeight - 10}
                      textAnchor="middle"
                      className={`text-[11px] font-bold ${
                        isHovered ? "fill-slate-900 font-extrabold" : "fill-slate-500"
                      }`}
                    >
                      {pt.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="text-[11px] text-slate-400 italic text-right">
            * Di chuột vào từng mốc thời gian để xem chi tiết lượt xem và số khách liên hệ
          </p>
        </div>

        {/* Cột Phân Tích Kênh Liên Hệ */}
        <div className="space-y-3.5 bg-slate-50/80 rounded-xl p-4 sm:p-4.5 border border-slate-200 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
              <span>Kênh khách liên hệ nhiều nhất</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">
                Tuần này
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Phân loại cách thức khách thuê tiếp cận phòng của bạn
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="flex items-center gap-1.5 text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" /> Gọi điện thoại
                  </span>
                  <span className="font-bold text-slate-900">54% (13 cuộc)</span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: "54%" }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="flex items-center gap-1.5 text-slate-700">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" /> Chat Zalo
                  </span>
                  <span className="font-bold text-slate-900">36% (9 tin nhắn)</span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: "36%" }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="flex items-center gap-1.5 text-slate-700">
                    <Bookmark className="w-3.5 h-3.5 text-purple-600" /> Lưu tin & Hẹn xem
                  </span>
                  <span className="font-bold text-slate-900">10% (3 lượt)</span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-purple-500 rounded-full" style={{ width: "10%" }} />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 text-amber-800 font-bold text-[11px]">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Gợi ý tối ưu tin đăng</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Khung giờ có nhiều người tìm phòng nhất là <strong>19:00 - 22:00</strong> các ngày Thứ Sáu & Thứ Bảy. Đẩy tin vào khung giờ này giúp tăng <strong>3x</strong> tỉ lệ khách gọi!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
