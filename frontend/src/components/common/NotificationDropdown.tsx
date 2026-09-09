"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Ticket, FileText, CheckCircle2, ChevronRight } from "lucide-react";
import { NotificationItem } from "@/types/user";

const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-01",
    title: "[ĐỪNG BỎ PHÍ] TIN ĐĂNG MIỄN PHÍ!!! 📈 👤",
    content: "🔥 Bạn còn rất nhiều voucher miễn phí cho tin đăng thường 15/30 ngày áp dụng đối với tin cho thuê Nhà trọ/ Chung cư mini. Sử dụng ngay!",
    category: "PROMO",
    createdAt: "19/08/2026",
    isRead: false,
    linkUrl: "/bang-gia",
  },
  {
    id: "notif-02",
    title: "Khách hàng đang quan tâm đến tin đăng của bạn!",
    content: "Tin đăng của bạn đang có 1 khách hàng mới quan tâm đặt hẹn xem phòng. Liên hệ ngay!",
    category: "LISTING",
    createdAt: "15/08/2026",
    isRead: false,
    linkUrl: "/quan-ly/khach-hang",
  },
  {
    id: "notif-03",
    title: "Mã tin #46185894 của bạn đã được duyệt",
    content: "Tin đăng Cho thuê nhà trọ 2PN, 2WC, 30m2 tại Lê Trọng Tấn, Phú Trung đã được duyệt hiển thị trên hệ thống.",
    category: "LISTING",
    createdAt: "15/08/2026",
    isRead: true,
    linkUrl: "/quan-ly/tin-dang",
  },
  {
    id: "notif-04",
    title: "[Dành Riêng Cho Bạn Mới] 🔥 10 Voucher Miễn Phí",
    content: "🎉 Áp dụng đối với Tin thường 15/30 ngày - Cho tin đăng cho thuê Phòng trọ, Căn hộ mini dưới 10 Triệu.",
    category: "PROMO",
    createdAt: "12/08/2026",
    isRead: true,
    linkUrl: "/bang-gia",
  }
];

export function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);
  const [activeTab, setActiveTab] = useState<"ALL" | "LISTING" | "FINANCE" | "PROMO">("ALL");

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = () => {
    setNotifications(notifications.map((n) => ({ ...n, isRead: true })));
  };

  const filteredNotifs = activeTab === "ALL"
    ? notifications
    : notifications.filter((n) => n.category === activeTab);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
        title="Thông báo"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-[#e03c31] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white">
            {unreadCount}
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
              <button
                onClick={markAllRead}
                className="text-[11px] text-[#e03c31] hover:underline font-medium flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Đánh dấu đã đọc
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="flex border-b border-slate-100 px-3 text-xs font-semibold text-slate-500 overflow-x-auto">
              <button
                onClick={() => setActiveTab("ALL")}
                className={`py-2 px-2.5 border-b-2 transition-colors cursor-pointer ${activeTab === "ALL" ? "border-[#e03c31] text-[#e03c31]" : "border-transparent hover:text-slate-900"
                  }`}
              >
                Tất cả
              </button>
              <button
                onClick={() => setActiveTab("LISTING")}
                className={`py-2 px-2.5 border-b-2 transition-colors cursor-pointer ${activeTab === "LISTING" ? "border-[#e03c31] text-[#e03c31]" : "border-transparent hover:text-slate-900"
                  }`}
              >
                Tin đăng
              </button>
              <button
                onClick={() => setActiveTab("PROMO")}
                className={`py-2 px-2.5 border-b-2 transition-colors flex items-center gap-1 cursor-pointer ${activeTab === "PROMO" ? "border-[#e03c31] text-[#e03c31]" : "border-transparent hover:text-slate-900"
                  }`}
              >
                Khuyến mãi <span className="bg-red-50 text-[#e03c31] border border-red-100 text-[10px] px-1 rounded">2</span>
              </button>
            </div>

            {/* Notifications List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {filteredNotifs.map((item) => (
                <Link
                  key={item.id}
                  href={item.linkUrl || "#"}
                  onClick={() => setIsOpen(false)}
                  className={`flex gap-3 p-3.5 hover:bg-slate-50 transition-colors ${!item.isRead ? "bg-red-50/30" : ""
                    }`}
                >
                  <div className="w-8 h-8 rounded-full bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0 mt-0.5">
                    {item.category === "PROMO" ? <Ticket className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-xs text-slate-900 leading-snug line-clamp-1">{item.title}</p>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5 leading-relaxed">{item.content}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block">{item.createdAt}</span>
                  </div>
                  {!item.isRead && (
                    <div className="w-2 h-2 rounded-full bg-[#e03c31] shrink-0 mt-1.5" />
                  )}
                </Link>
              ))}
            </div>

            {/* Footer */}
            <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
              <Link
                href="/quan-ly"
                onClick={() => setIsOpen(false)}
                className="text-xs text-slate-600 hover:text-[#e03c31] font-semibold flex items-center justify-center gap-1"
              >
                Xem tất cả thông báo <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );

}
