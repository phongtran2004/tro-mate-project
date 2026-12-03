"use client";

import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { RangeKey, rangeLabel } from "@/lib/dateRange";
import { formatPrice } from "@/lib/utils";
import type { RecentViewItem, ReplyItem } from "@/store/api/renterApi";

/** Dùng chung cho trang tổng quan người thuê và hai trang danh sách "Phòng đã xem", "Phản hồi từ chủ trọ". */
export function timeAgo(iso: string, now: number): string {
  const diffMin = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return "Vừa xong";
  if (diffMin < 60) return `${diffMin} phút trước`;
  const hours = Math.round(diffMin / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
}

/** Giờ phản hồi: hôm nay chỉ hiện giờ, ngày khác hiện thêm ngày/tháng. */
function replyTime(iso: string, now: number): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  const sameDay = now > 0 && new Date(now).toDateString() === date.toDateString();
  return sameDay ? time : `${time} · ${date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}`;
}

export const REPLY_LABEL = {
  QUESTION_ANSWERED: { text: "Trả lời câu hỏi", tone: "bg-blue-50 text-blue-700 border-blue-200" },
  APPOINTMENT_CONFIRMED: { text: "Xác nhận lịch hẹn", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  APPOINTMENT_REJECTED: { text: "Từ chối lịch hẹn", tone: "bg-slate-100 text-slate-600 border-slate-200" },
} as const;

export function ViewedRow({ item, now, showCount = false }: { item: RecentViewItem; now: number; showCount?: boolean }) {
  return (
    <Link href={`/phong-tro/${item.listingId}`} className="flex items-center gap-3 py-2.5 group">
      <div className="relative w-12 h-12 rounded-md overflow-hidden bg-slate-100 shrink-0">
        <Image src={item.imageUrl || "/images/room-fallback.svg"} alt={item.title} fill sizes="48px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate group-hover:text-[#e03c31]">{item.title}</p>
        <p className="text-[11px] text-slate-500 truncate">
          <span className="font-bold text-[#e03c31]">{formatPrice(item.rentalPrice)}</span>
          {item.area ? ` · ${item.area}` : ""}
          {item.status !== "PUBLISHED" ? " · Đã ngừng hiển thị" : ""}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-[11px] text-slate-400">{timeAgo(item.viewedAt, now)}</p>
        {showCount && <p className="text-[10px] text-slate-400">{item.viewCount.toLocaleString("vi-VN")} lượt xem</p>}
      </div>
    </Link>
  );
}

export function ReplyRow({ reply, now }: { reply: ReplyItem; now: number }) {
  return (
    <Link href={`/phong-tro/${reply.listingId}`} className="block py-2.5 group">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">{reply.responderName}</p>
        <span className="text-[11px] text-slate-400 shrink-0">{replyTime(reply.at, now)}</span>
      </div>
      <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
        <span className={`shrink-0 rounded border px-1.5 text-[10px] font-semibold ${REPLY_LABEL[reply.kind].tone}`}>
          {REPLY_LABEL[reply.kind].text}
        </span>
        <span className="text-[11px] text-slate-500 truncate group-hover:text-[#e03c31]">{reply.listingTitle}</span>
      </div>
      <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">{reply.summary}</p>
    </Link>
  );
}

/** Chip cho biết danh sách đang lọc theo khoảng nào; bấm × để xem từ trước tới nay. */
export function ActiveRangeChip({ range, total, unit, onClear }: { range: RangeKey; total?: number; unit: string; onClear: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 pl-2.5 pr-1 py-0.5 font-semibold text-[#e03c31]">
        Đang lọc: {rangeLabel(range)}
        {range !== "all" && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-full p-0.5 hover:bg-red-100 cursor-pointer"
            title="Bỏ lọc thời gian"
            aria-label="Bỏ lọc thời gian"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </span>
      {total !== undefined && (
        <span>
          <b className="text-slate-900">{total.toLocaleString("vi-VN")}</b> {unit}
        </span>
      )}
    </div>
  );
}

/** Phân trang đơn giản: Trang trước / Trang sau. */
export function Pager({ page, limit, total, onChange }: { page: number; limit: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  const button =
    "px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer";
  return (
    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
      <button type="button" className={button} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Trang trước
      </button>
      <span className="text-[11px] text-slate-500">
        Trang {page} / {pages}
      </span>
      <button type="button" className={button} disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Trang sau →
      </button>
    </div>
  );
}
