"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Inbox,
  Ticket,
  FileText,
  Building,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AuthRequiredState } from "@/components/common/AuthRequiredState";
import {
  useGetMyNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  ApiNotification,
} from "@/store/api/notificationApi";

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<"ALL" | "LISTING" | "FINANCE">("ALL");

  const { data: notifData, isLoading } = useGetMyNotificationsQuery(undefined, {
    skip: !isAuthenticated,
  });

  const [markAllRead] = useMarkAllNotificationsReadMutation();
  const [markRead] = useMarkNotificationReadMutation();

  // 1. Unauthenticated Guard
  if (!isAuthenticated) {
    return (
      <AuthRequiredState
        title="Yêu cầu đăng nhập tài khoản"
        description="Tính năng xem thông báo và cập nhật hoạt động chỉ dành riêng cho thành viên đã đăng nhập tài khoản Trọ Mate."
      />
    );
  }

  const notifications: ApiNotification[] = notifData?.items || [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async () => {
    try {
      await markAllRead().unwrap();
    } catch {
      // ignore
    }
  };

  const handleItemClick = async (notif: ApiNotification) => {
    if (!notif.isRead) {
      try {
        await markRead(notif.id).unwrap();
      } catch {
        // ignore
      }
    }
  };

  const filteredNotifs =
    activeTab === "ALL"
      ? notifications
      : notifications.filter((n) => n.type === activeTab);

  const getLinkUrl = (item: ApiNotification) => {
    if (item.type === "FINANCE") return "/quan-ly/goi-dich-vu";
    if (item.referenceId) return `/phong-tro/${item.referenceId}`;
    return "/quan-ly";
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-[#e03c31]" />
            Thông báo của bạn
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Cập nhật tin đăng, trạng thái liên hệ và giao dịch thanh toán
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#e03c31] transition-colors cursor-pointer shadow-2xs"
          >
            <CheckCircle2 className="w-4 h-4" /> Đánh dấu tất cả đã đọc
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 text-xs sm:text-sm font-semibold">
        <button
          onClick={() => setActiveTab("ALL")}
          className={`pb-3 px-3 border-b-2 transition-colors cursor-pointer ${
            activeTab === "ALL"
              ? "border-[#e03c31] text-[#e03c31]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Tất cả ({notifications.length})
        </button>
        <button
          onClick={() => setActiveTab("LISTING")}
          className={`pb-3 px-3 border-b-2 transition-colors cursor-pointer ${
            activeTab === "LISTING"
              ? "border-[#e03c31] text-[#e03c31]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Tin đăng & Phòng trọ
        </button>
        <button
          onClick={() => setActiveTab("FINANCE")}
          className={`pb-3 px-3 border-b-2 transition-colors cursor-pointer ${
            activeTab === "FINANCE"
              ? "border-[#e03c31] text-[#e03c31]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Tài chính & Ví
        </button>
      </div>

      {/* Content */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-xs sm:text-sm text-slate-400">
            Đang tải dữ liệu thông báo...
          </div>
        ) : filteredNotifs.length === 0 ? (
          <div className="py-16 text-center text-slate-400 space-y-3 px-4">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <Inbox className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              Không có thông báo nào
            </p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              Các thông báo mới về tin đăng, khách hàng liên hệ và biến động số dư ví sẽ hiển thị tại đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredNotifs.map((item) => (
              <Link
                key={item.id}
                href={getLinkUrl(item)}
                onClick={() => handleItemClick(item)}
                className={`flex items-start gap-3.5 p-4 sm:p-5 transition-colors hover:bg-slate-50/80 ${
                  !item.isRead ? "bg-red-50/25" : ""
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    item.type === "FINANCE"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-red-100 text-[#e03c31]"
                  }`}
                >
                  {item.type === "FINANCE" ? (
                    <Ticket className="w-4 h-4" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      className={`text-xs sm:text-sm leading-snug ${
                        !item.isRead
                          ? "font-bold text-slate-900"
                          : "font-medium text-slate-700"
                      }`}
                    >
                      {item.title}
                    </h2>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(item.createdAt).toLocaleDateString("vi-VN", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                    {item.content}
                  </p>
                </div>

                {!item.isRead && (
                  <div className="w-2.5 h-2.5 rounded-full bg-[#e03c31] shrink-0 mt-2" />
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
