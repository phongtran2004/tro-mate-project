"use client";

import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, MessageCircleReply } from "lucide-react";
import { RangeFilter } from "@/components/dashboard/RangeFilter";
import { ActiveRangeChip, Pager, ReplyRow } from "@/components/dashboard/RenterActivityItems";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { RangeKey, parseRange, rangeLabel } from "@/lib/dateRange";
import { useGetRenterRepliesQuery } from "@/store/api/renterApi";

const PAGE_SIZE = 20;

function RepliesContent() {
  const filters = useQueryFilters();
  const range = parseRange(filters.get("range"), "7d");
  const page = Math.max(1, Number(filters.get("page")) || 1);
  const { data, isLoading, isFetching, isError, fulfilledTimeStamp } = useGetRenterRepliesQuery(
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
        <h1 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">Phản hồi từ chủ trọ</h1>
        <p className="text-xs text-slate-500 mt-0.5">Chủ trọ trả lời câu hỏi của bạn, xác nhận hoặc từ chối lịch xem phòng.</p>
      </div>

      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-3">
        <RangeFilter value={range} onChange={setRange} />
        <ActiveRangeChip range={range} total={data?.total} unit="phản hồi" onClear={() => setRange("all")} />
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
            <MessageCircleReply className="w-7 h-7 text-slate-300 mb-2" />
            <p className="font-semibold text-slate-600">
              {range === "all" ? "Chưa có phản hồi nào" : `${rangeLabel(range)}: chưa có phản hồi mới`}
            </p>
            <p className="text-[11px] mt-0.5">Khi chủ trọ trả lời câu hỏi hoặc xác nhận lịch hẹn, bạn sẽ thấy ở đây.</p>
            {range !== "all" && (
              <button type="button" onClick={() => setRange("all")} className="mt-2 text-[11px] font-semibold text-[#e03c31] hover:underline cursor-pointer">
                Xem từ trước tới nay
              </button>
            )}
          </div>
        ) : (
          <>
            <ul className={`divide-y divide-slate-100 ${isFetching ? "opacity-60" : ""}`}>
              {items.map((reply) => (
                <li key={reply.id}>
                  <ReplyRow reply={reply} now={now} />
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

export default function LandlordRepliesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex items-center justify-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải...
        </div>
      }
    >
      <RepliesContent />
    </Suspense>
  );
}
