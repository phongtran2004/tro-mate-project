"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileText,
  Inbox,
  Layers,
  MessageCircleQuestion,
  Sparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AuthRequiredState } from "@/components/common/AuthRequiredState";
import { RangeFilter } from "@/components/dashboard/RangeFilter";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { inRange, parseRange, rangeLabel, type RangeKey } from "@/lib/dateRange";
import {
  useGetMyNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  ApiNotification,
  notificationHref,
} from "@/store/api/notificationApi";

/** Số thông báo tải một lần: đủ để lọc theo thời gian và nhóm ngay trên trang (ô chuông chỉ lấy 20). */
const PAGE_LIMIT = 300;

type GroupKey = "APPOINTMENT" | "QUESTION" | "MATCH" | "LISTING" | "FINANCE";
type TabKey = "ALL" | "UNREAD" | GroupKey;

interface GroupMeta {
  label: string;
  icon: LucideIcon;
  /** Màu ô biểu tượng của từng nhóm. */
  tone: string;
}

const GROUPS: Record<GroupKey, GroupMeta> = {
  APPOINTMENT: { label: "Lịch hẹn", icon: CalendarClock, tone: "bg-sky-100 text-sky-700" },
  QUESTION: { label: "Câu hỏi & phản hồi", icon: MessageCircleQuestion, tone: "bg-violet-100 text-violet-700" },
  MATCH: { label: "Tin phù hợp", icon: Sparkles, tone: "bg-emerald-100 text-emerald-700" },
  LISTING: { label: "Tin đăng", icon: FileText, tone: "bg-red-100 text-[#e03c31]" },
  FINANCE: { label: "Tài chính & ví", icon: Wallet, tone: "bg-amber-100 text-amber-700" },
};

const TAB_ORDER: TabKey[] = ["ALL", "UNREAD", "APPOINTMENT", "QUESTION", "MATCH", "LISTING", "FINANCE"];

function isTabKey(value: string | null): value is TabKey {
  return !!value && (TAB_ORDER as string[]).includes(value);
}

/** Xếp một thông báo vào nhóm hiển thị dựa trên loại và nhóm tự động máy chủ gán. */
function groupOf(item: ApiNotification): GroupKey {
  if (item.type === "FINANCE") return "FINANCE";
  const category = (item.category ?? "").toUpperCase();
  if (category.startsWith("APPOINTMENT") || category.startsWith("LEAD")) return "APPOINTMENT";
  if (category.includes("QUESTION") || category.includes("ANSWER") || category.includes("REPLY")) return "QUESTION";
  if (category.includes("MATCH")) return "MATCH";
  return "LISTING";
}

const DAY_MS = 24 * 60 * 60 * 1000;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Số thứ tự ngày theo giờ Việt Nam, để so "hôm nay / hôm qua" không phụ thuộc múi giờ máy. */
function vnDayIndex(time: number): number {
  return Math.floor((time + VN_OFFSET_MS) / DAY_MS);
}

function relativeTime(value: string, now: number): string {
  const diff = Math.max(0, now - new Date(value).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(value).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function NotificationsContent() {
  const filters = useQueryFilters();
  const range = parseRange(filters.get("range"), "all");
  const tabParam = filters.get("tab");
  const activeTab: TabKey = isTabKey(tabParam) ? tabParam : "ALL";

  const setRange = (next: RangeKey) => filters.set({ range: next === "all" ? null : next });
  const setTab = (next: TabKey) => filters.set({ tab: next === "ALL" ? null : next });

  const { data: notifData, isLoading, isError, refetch } = useGetMyNotificationsQuery({ page: 1, limit: PAGE_LIMIT });
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();
  const [markRead] = useMarkNotificationReadMutation();

  const notifications = useMemo<ApiNotification[]>(() => notifData?.items ?? [], [notifData]);
  const totalOnServer = notifData?.meta?.total ?? notifications.length;
  const unreadTotal = notifications.filter((n) => !n.isRead).length;

  // Lọc theo thời gian trước, rồi đếm số lượng từng nhóm trong khoảng đó
  const inRangeItems = useMemo(
    () => (range === "all" ? notifications : notifications.filter((n) => inRange(n.createdAt, range))),
    [notifications, range],
  );

  const counts = useMemo(() => {
    const result: Record<TabKey, number> = {
      ALL: inRangeItems.length,
      UNREAD: 0,
      APPOINTMENT: 0,
      QUESTION: 0,
      MATCH: 0,
      LISTING: 0,
      FINANCE: 0,
    };
    for (const item of inRangeItems) {
      if (!item.isRead) result.UNREAD += 1;
      result[groupOf(item)] += 1;
    }
    return result;
  }, [inRangeItems]);

  const visible = useMemo(() => {
    if (activeTab === "ALL") return inRangeItems;
    if (activeTab === "UNREAD") return inRangeItems.filter((n) => !n.isRead);
    return inRangeItems.filter((n) => groupOf(n) === activeTab);
  }, [inRangeItems, activeTab]);

  // Chia theo ngày: Hôm nay / Hôm qua / Trước đó
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // Cập nhật mốc "bây giờ" mỗi phút để "x phút trước" không bị đứng
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const sections = useMemo(() => {
    const today = vnDayIndex(now);
    const buckets: Array<{ key: string; label: string; items: ApiNotification[] }> = [
      { key: "today", label: "Hôm nay", items: [] },
      { key: "yesterday", label: "Hôm qua", items: [] },
      { key: "earlier", label: "Trước đó", items: [] },
    ];
    for (const item of visible) {
      const day = vnDayIndex(new Date(item.createdAt).getTime());
      const idx = day >= today ? 0 : day === today - 1 ? 1 : 2;
      buckets[idx].items.push(item);
    }
    return buckets.filter((b) => b.items.length > 0);
  }, [visible, now]);

  const handleMarkAllRead = async () => {
    try {
      await markAllRead().unwrap();
    } catch {
      // bỏ qua: danh sách vẫn giữ trạng thái cũ
    }
  };

  const handleItemClick = (notif: ApiNotification) => {
    if (!notif.isRead) markRead(notif.id).unwrap().catch(() => undefined);
  };

  const tabLabel = (key: TabKey) =>
    key === "ALL" ? "Tất cả" : key === "UNREAD" ? "Chưa đọc" : GROUPS[key].label;
  const tabIcon = (key: TabKey): LucideIcon =>
    key === "ALL" ? Layers : key === "UNREAD" ? BellRing : GROUPS[key].icon;

  return (
    <div className="page-container py-6 sm:py-10 space-y-6">
      {/* Tiêu đề */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            <span className="relative inline-flex">
              <Bell className="w-7 h-7 text-[#e03c31]" />
              {unreadTotal > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-5 h-5 px-1 rounded-full bg-[#e03c31] text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                  {unreadTotal > 99 ? "99+" : unreadTotal}
                </span>
              )}
            </span>
            Thông báo của bạn
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {unreadTotal > 0
              ? `Bạn có ${unreadTotal} thông báo chưa đọc trên tổng ${totalOnServer} thông báo.`
              : "Lịch hẹn, câu hỏi về phòng, tin mới phù hợp và giao dịch ví đều được cập nhật tại đây."}
          </p>
        </div>

        <button
          onClick={handleMarkAllRead}
          disabled={unreadTotal === 0 || isMarkingAll}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#e03c31] shadow-2xs transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-white cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          {isMarkingAll ? "Đang cập nhật..." : "Đánh dấu tất cả đã đọc"}
        </button>
      </div>

      <RangeFilter value={range} onChange={setRange} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cột trái: nhóm thông báo */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Nhóm thông báo"
            className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:p-2 lg:shadow-2xs lg:sticky lg:top-24"
          >
            {TAB_ORDER.map((key) => {
              const Icon = tabIcon(key);
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap border lg:border-transparent ${
                    active
                      ? "bg-red-50 text-[#e03c31] border-red-200"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900 lg:bg-transparent"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1 text-left">{tabLabel(key)}</span>
                  <span
                    className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-bold ${
                      active
                        ? "bg-[#e03c31] text-white"
                        : key === "UNREAD" && counts.UNREAD > 0
                          ? "bg-red-100 text-[#e03c31]"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {counts[key]}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Cột phải: danh sách theo ngày */}
        <section className="lg:col-span-9 space-y-5">
          {isLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-start gap-3.5 animate-pulse">
                  <div className="w-10 h-10 rounded-xl bg-slate-100" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-3.5 w-1/3 rounded bg-slate-100" />
                    <div className="h-3 w-3/4 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center shadow-2xs space-y-3">
              <p className="text-sm font-semibold text-slate-700">Không tải được thông báo</p>
              <button
                onClick={() => refetch()}
                className="rounded-lg bg-[#e03c31] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c8352b] cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          ) : sections.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-20 text-center shadow-2xs">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-[#e03c31]">
                <Inbox className="w-8 h-8" />
              </div>
              <p className="text-base font-semibold text-slate-800">
                {activeTab === "UNREAD" ? "Bạn đã đọc hết thông báo" : "Chưa có thông báo nào"}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
                {range !== "all" || activeTab !== "ALL"
                  ? `Không có thông báo thuộc nhóm "${tabLabel(activeTab)}" trong khoảng "${rangeLabel(range)}". Thử chọn nhóm hoặc khoảng thời gian khác.`
                  : "Nhắc lịch hẹn xem phòng, câu hỏi về phòng, tin mới phù hợp và biến động số dư ví sẽ hiển thị tại đây."}
              </p>
              {(range !== "all" || activeTab !== "ALL") && (
                <button
                  onClick={() => filters.set({ range: null, tab: null })}
                  className="mt-5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Xem tất cả thông báo
                </button>
              )}
            </div>
          ) : (
            sections.map((section) => (
              <div key={section.key} className="space-y-2">
                <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                  {section.label} <span className="font-semibold text-slate-400">({section.items.length})</span>
                </h2>
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs divide-y divide-slate-100">
                  {section.items.map((item) => {
                    const group = GROUPS[groupOf(item)];
                    const Icon = group.icon;
                    return (
                      <Link
                        key={item.id}
                        href={notificationHref(item)}
                        onClick={() => handleItemClick(item)}
                        className={`flex items-start gap-3.5 p-4 sm:px-5 transition-colors hover:bg-slate-50 ${
                          !item.isRead ? "bg-red-50/40" : ""
                        }`}
                      >
                        <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${group.tone}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-3">
                            <h3
                              className={`text-sm leading-snug ${
                                !item.isRead ? "font-bold text-slate-900" : "font-medium text-slate-700"
                              }`}
                            >
                              {item.title}
                            </h3>
                            <span
                              className="shrink-0 text-xs text-slate-400"
                              title={new Date(item.createdAt).toLocaleString("vi-VN")}
                            >
                              {relativeTime(item.createdAt, now)}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-sm leading-relaxed text-slate-500">{item.content}</p>
                          <span className="inline-block text-[11px] font-semibold text-slate-400">{group.label}</span>
                        </div>
                        {!item.isRead && (
                          <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#e03c31]" aria-label="Chưa đọc" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))
          )}
          {totalOnServer > notifications.length && (
            <p className="text-center text-xs text-slate-400">
              Đang hiển thị {notifications.length} thông báo mới nhất trên tổng {totalOnServer}.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <AuthRequiredState
        title="Yêu cầu đăng nhập tài khoản"
        description="Tính năng xem thông báo và cập nhật hoạt động chỉ dành riêng cho thành viên đã đăng nhập tài khoản Trọ Mate."
      />
    );
  }

  return (
    <Suspense fallback={<div className="page-container py-10 text-sm text-slate-400">Đang tải thông báo...</div>}>
      <NotificationsContent />
    </Suspense>
  );
}
