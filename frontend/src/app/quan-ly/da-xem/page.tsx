"use client";

import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Loader2 } from "lucide-react";
import { RangeFilter } from "@/components/dashboard/RangeFilter";
import { ActiveRangeChip, Pager, ViewedRow } from "@/components/dashboard/RenterActivityItems";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { RangeKey, parseRange, rangeLabel } from "@/lib/dateRange";
import { useGetRenterViewedQuery } from "@/store/api/renterApi";

const PAGE_SIZE = 20;

function ViewedContent() {
  const filters = useQueryFilters();
  const range = parseRange(filters.get("range"), "7d");
  const page = Math.max(1, Number(filters.get("page")) || 1);
  const { data, isLoading, isFetching, isError, fulfilledTimeStamp } = useGetRenterViewedQuery(
    { range, page, limit: PAGE_SIZE },
    { refetchOnFocus: true },
  );
  const now = fulfilledTimeStamp ?? 0;
  const items = data?.items ?? [];
  const setRange = (next: RangeKey) => filters.set({ range: next, page: null });

  return (
    <div className="space-y-4">
      <div>
        <Link href={`/quan-ly?range=${range}`} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#e03c31]">
          <ArrowLeft className="w-3.5 h-3.5" /> Tổng quan
        </Link>
        <h1 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">Phòng bạn đã xem</h1>
        <p className="text-xs text-slate-500 mt-0.5">Mỗi phòng hiện một lần, theo lần xem gần nhất trong khoảng thời gian đã chọn.</p>
      </div>

      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-3">
        <RangeFilter value={range} onChange={setRange} />
        <ActiveRangeChip range={range} total={data?.total} unit="phòng khác nhau" onClear={() => setRange("all")} />
      </div>

      <section className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
        {isLoading ? (
          <div className="h-48 flex items-center justify-center text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải...
          </div>
        ) : isError ? (
          <p className="h-48 flex items-center justify-center text-xs text-slate-500">Chưa tải được dữ liệu, bạn thử tải lại trang nhé.</p>
        ) : items.length === 0 && page > 1 ? (
          <p className="h-48 flex items-center justify-center gap-1 text-xs text-slate-500">
            Trang này không còn dữ liệu.
            <button type="button" onClick={() => filters.set({ page: null })} className="font-semibold text-[#e03c31] hover:underline cursor-pointer">
              Về trang đầu
            </button>
          </p>
        ) : items.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
            <Eye className="w-7 h-7 text-slate-300 mb-2" />
            <p className="font-semibold text-slate-600">
              {range === "all" ? "Bạn chưa xem phòng nào" : `${rangeLabel(range)}: bạn chưa xem phòng nào`}
            </p>
            <p className="text-[11px] mt-0.5">Các phòng bạn mở xem chi tiết sẽ hiện ở đây.</p>
            <div className="mt-2 flex gap-3">
              {range !== "all" && (
                <button type="button" onClick={() => setRange("all")} className="text-[11px] font-semibold text-slate-600 hover:underline cursor-pointer">
                  Xem từ trước tới nay
                </button>
              )}
              <Link href="/phong-tro" className="text-[11px] font-semibold text-[#e03c31] hover:underline">
                Bắt đầu tìm phòng
              </Link>
            </div>
          </div>
        ) : (
          <>
            <ul className={`divide-y divide-slate-100 ${isFetching ? "opacity-60" : ""}`}>
              {items.map((item) => (
                <li key={item.listingId}>
                  <ViewedRow item={item} now={now} showCount />
                </li>
              ))}
            </ul>
            <Pager page={page} limit={PAGE_SIZE} total={data?.total ?? 0} onChange={(next) => filters.set({ page: next > 1 ? String(next) : null })} />
          </>
        )}
      </section>
    </div>
  );
}

export default function ViewedListingsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex items-center justify-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải...
        </div>
      }
    >
      <ViewedContent />
    </Suspense>
  );
}
