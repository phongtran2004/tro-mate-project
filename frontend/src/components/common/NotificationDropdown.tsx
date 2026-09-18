"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Ticket, FileText, CheckCircle2, ArrowRight, Inbox } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  useGetMyNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  ApiNotification,
} from "@/store/api/notificationApi";

export function NotificationDropdown() {
  const { isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"ALL" | "LISTING" | "FINANCE">("ALL");

  const { data: notifData, isLoading } = useGetMyNotificationsQuery(undefined, {
    skip: !isAuthenticated,
  });

  const [markAllRead] = useMarkAllNotificationsReadMutation();
  const [markRead] = useMarkNotificationReadMutation();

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
    setIsOpen(false);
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
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
        title="Thông báo"
      >
        <Bell className="w-5 h-5" />
        {isAuthenticated && unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-[#e03c31] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-slate-200 z-40 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
            {/* Header */}
            <div className="p-3.5 pb-2 border-b border-slate-100 flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900">Thông báo</h4>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-[11px] text-[#e03c31] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Đánh dấu đã đọc
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="flex border-b border-slate-100 px-3 text-xs font-semibold text-slate-500 overflow-x-auto">
              <button
                onClick={() => setActiveTab("ALL")}
                className={`py-2 px-2.5 border-b-2 transition-colors cursor-pointer ${
                  activeTab === "ALL"
                    ? "border-[#e03c31] text-[#e03c31]"
                    : "border-transparent hover:text-slate-900"
                }`}
              >
                Tất cả
              </button>
              <button
                onClick={() => setActiveTab("LISTING")}
                className={`py-2 px-2.5 border-b-2 transition-colors cursor-pointer ${
                  activeTab === "LISTING"
                    ? "border-[#e03c31] text-[#e03c31]"
                    : "border-transparent hover:text-slate-900"
                }`}
              >
                Tin đăng
              </button>
              <button
                onClick={() => setActiveTab("FINANCE")}
                className={`py-2 px-2.5 border-b-2 transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === "FINANCE"
                    ? "border-[#e03c31] text-[#e03c31]"
                    : "border-transparent hover:text-slate-900"
                }`}
              >
                Tài chính & Ví
              </button>
            </div>

            {/* Notifications List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {isLoading ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Đang tải thông báo...
                </div>
              ) : filteredNotifs.length === 0 ? (
                <div className="py-8 text-center text-slate-400 space-y-1.5 px-4">
                  <Inbox className="w-7 h-7 mx-auto text-slate-300" />
                  <p className="text-xs font-medium text-slate-600">Chưa có thông báo nào</p>
                  <p className="text-[11px] text-slate-400">
                    Các thông báo mới về tin đăng và hoạt động sẽ hiển thị tại đây.
                  </p>
                </div>
              ) : (
                filteredNotifs.map((item) => (
                  <Link
                    key={item.id}
                    href={getLinkUrl(item)}
                    onClick={() => handleItemClick(item)}
                    className={`flex gap-3 p-3.5 hover:bg-slate-50 transition-colors ${
                      !item.isRead ? "bg-red-50/30" : ""
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0 mt-0.5">
                      {item.type === "FINANCE" ? (
                        <Ticket className="w-4 h-4" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-slate-900 leading-snug line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5 leading-relaxed">
                        {item.content}
                      </p>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        {new Date(item.createdAt).toLocaleDateString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    {!item.isRead && (
                      <div className="w-2 h-2 rounded-full bg-[#e03c31] shrink-0 mt-1.5" />
                    )}
                  </Link>
                ))
              )}
            </div>

            {/* Footer đồng bộ */}
            <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
              <Link
                href="/thong-bao"
                onClick={() => setIsOpen(false)}
                className="text-xs text-[#e03c31] font-bold hover:underline flex items-center justify-center gap-1"
              >
                Xem tất cả ({notifications.length}) <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
