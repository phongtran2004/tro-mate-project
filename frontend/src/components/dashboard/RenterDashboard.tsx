"use client";

import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, Eye, Loader2, MessageCircleReply, PlusCircle, Search, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { RangeKey, parseRange, rangeLabel } from "@/lib/dateRange";
import { useGetRenterOverviewQuery } from "@/store/api/renterApi";
import { KpiCard } from "./KpiCard";
import { RangeFilter } from "./RangeFilter";
import { ReplyRow, ViewedRow } from "./RenterActivityItems";

function SeeAllLink({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e03c31] hover:underline shrink-0">
      Xem tất cả <ArrowRight className="w-3 h-3" />
    </Link>
  );
}

function RenterDashboardContent() {
  const { user } = useAuth();
  const filters = useQueryFilters();
  const range = parseRange(filters.get("range"), "7d");
  const setRange = (next: RangeKey) => filters.set({ range: next });
  const { data, isLoading, isFetching, isError, fulfilledTimeStamp } = useGetRenterOverviewQuery(range, { refetchOnFocus: true });
  // Mốc "bây giờ" là lúc máy chủ trả số liệu (dùng để hiện "x phút trước")
  const now = fulfilledTimeStamp ?? 0;
  const scope = rangeLabel(range);
  // Máy chủ đã lọc đúng khoảng: số trên thẻ = tổng số dòng của trang danh sách cùng khoảng
  const viewedCount = data?.viewedCount ?? 0;
  const repliesCount = data?.repliesCount ?? 0;
  const recentViews = data?.recentViews ?? [];
  const replies = data?.replies ?? [];
  const viewedHref = `/quan-ly/da-xem?range=${range}`;
  const repliesHref = `/quan-ly/phan-hoi?range=${range}`;

  return (
    <div className="space-y-5">
      <div className="bg-[#b91c1c] rounded-xl p-5 sm:p-6 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center bg-red-900/70 text-amber-300 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-amber-300/30">
            Góc tìm phòng của bạn
          </span>
          <h1 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight">Xin chào, {user?.fullName || "bạn"} 👋</h1>
          <p className="text-xs text-red-100 mt-1">Theo dõi phòng đã xem, lịch hẹn và phản hồi từ chủ trọ tại một nơi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/tro-mate-ai"
            className="inline-flex items-center gap-2 bg-white text-[#e03c31] hover:bg-slate-50 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-lg shadow-xs transition-colors"
          >
            <Sparkles className="w-4 h-4" /> Hỏi trợ lý AI
          </Link>
          <Link
            href="/phong-tro"
            className="inline-flex items-center gap-2 bg-red-900/40 hover:bg-red-900/60 border border-white/30 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-lg transition-colors"
          >
            <Search className="w-4 h-4" /> Tìm phòng
          </Link>
        </div>
      </div>

      <RangeFilter value={range} onChange={setRange} />

      <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 ${isFetching && !isLoading ? "opacity-60" : ""}`}>
        <KpiCard
          href={viewedHref}
          icon={Eye}
          tone="red"
          label="Phòng đã xem"
          value={viewedCount}
          scope={scope}
          hint="Số phòng khác nhau"
        />
        <KpiCard
          href="/quan-ly/lich-hen?filter=upcoming"
          icon={CalendarClock}
          tone="blue"
          label="Lịch xem phòng sắp tới"
          value={data?.upcomingAppointments ?? 0}
          scope="Từ bây giờ"
          hint="Chờ xác nhận + đã xác nhận"
        />
        <KpiCard
          href={repliesHref}
          icon={MessageCircleReply}
          tone="green"
          label="Phản hồi từ chủ trọ"
          value={repliesCount}
          scope={scope}
          hint="Trả lời câu hỏi, xác nhận / từ chối lịch hẹn"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Xem trước danh sách phòng đã xem, cùng khoảng thời gian với thẻ chỉ số */}
        <section className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-slate-900">Phòng bạn đã xem</h2>
              <p className="text-[11px] text-slate-400">
                {scope} ·{" "}
                {viewedCount > recentViews.length
                  ? `${recentViews.length} phòng mới nhất / ${viewedCount}`
                  : `${recentViews.length} phòng`}
              </p>
            </div>
            <SeeAllLink href={viewedHref} />
          </div>
          {isLoading ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải...
            </div>
          ) : isError ? (
            <p className="h-48 flex items-center justify-center text-xs text-slate-500">Chưa tải được dữ liệu, bạn thử tải lại trang nhé.</p>
          ) : recentViews.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
              <Eye className="w-7 h-7 text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">
                {range === "all" ? "Bạn chưa xem phòng nào" : `${scope}: bạn chưa xem phòng nào`}
              </p>
              <p className="text-[11px] mt-0.5">Các phòng bạn mở xem chi tiết sẽ hiện ở đây.</p>
              <Link href="/phong-tro" className="mt-2 text-[11px] font-semibold text-[#e03c31] hover:underline">
                Bắt đầu tìm phòng
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentViews.map((item) => (
                <li key={item.listingId}>
                  <ViewedRow item={item} now={now} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Xem trước phản hồi từ chủ trọ, cùng khoảng thời gian với thẻ chỉ số */}
        <section className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-slate-900">Chủ trọ đã phản hồi bạn</h2>
              <p className="text-[11px] text-slate-400">
                {scope} ·{" "}
                {repliesCount > replies.length
                  ? `${replies.length} phản hồi mới nhất / ${repliesCount}`
                  : `${replies.length} phản hồi`}
              </p>
            </div>
            <SeeAllLink href={repliesHref} />
          </div>
          {isLoading ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải...
            </div>
          ) : isError ? (
            <p className="h-48 flex items-center justify-center text-xs text-slate-500">Chưa tải được dữ liệu, bạn thử tải lại trang nhé.</p>
          ) : replies.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
              <MessageCircleReply className="w-7 h-7 text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">
                {range === "all" ? "Chưa có phản hồi nào" : `${scope}: chưa có phản hồi mới`}
              </p>
              <p className="text-[11px] mt-0.5">Khi chủ trọ trả lời câu hỏi hoặc xác nhận lịch hẹn, bạn sẽ thấy ở đây.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {replies.map((reply) => (
                <li key={reply.id}>
                  <ReplyRow reply={reply} now={now} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-xs text-slate-600">
        <span>Bạn có phòng muốn cho thuê? Đăng tin để bắt đầu nhận khách, trang này sẽ chuyển sang chế độ chủ trọ.</span>
        <Link
          href="/dang-tin"
          className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] text-white font-semibold transition-colors"
        >
          <PlusCircle className="w-3.5 h-3.5" /> Đăng tin
        </Link>
      </div>
    </div>
  );
}

/** Trang tổng quan cho người đi thuê (tài khoản chưa từng đăng tin). Bộ lọc thời gian nằm trên URL (?range=). */
export function RenterDashboard() {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex items-center justify-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải...
        </div>
      }
    >
      <RenterDashboardContent />
    </Suspense>
  );
}
