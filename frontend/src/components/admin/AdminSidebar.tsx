"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clock,
  Layers,
  ShieldAlert,
  Users,
  CreditCard,
  Sliders,
  ShieldCheck,
  Home,
  ArrowRight,
  ExternalLink,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useGetAdminStatsQuery } from "@/store/api/adminApi";
import { Badge } from "@/components/common/Badge";

export function AdminSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { data: stats } = useGetAdminStatsQuery();

  const navItems = [
    {
      label: "Tổng quan",
      href: "/admin",
      icon: <Clock className="w-4 h-4" />,
    },
    {
      label: "Kiểm duyệt tin đăng",
      href: "/admin/tin-dang",
      icon: <Layers className="w-4 h-4" />,
      badge: stats?.pendingListings ? `${stats.pendingListings}` : undefined,
      badgeVariant: "warning" as const,
    },
    {
      label: "Xử lý khiếu nại",
      href: "/admin/khieu-nai",
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: stats?.pendingReports ? `${stats.pendingReports}` : undefined,
      badgeVariant: "danger" as const,
    },
    {
      label: "Quản lý người dùng",
      href: "/admin/nguoi-dung",
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: "Tài chính & Dòng tiền",
      href: "/admin/tai-chinh",
      icon: <CreditCard className="w-4 h-4 text-emerald-600" />,
    },
    {
      label: "Cấu hình bảng giá",
      href: "/admin/cau-hinh",
      icon: <Sliders className="w-4 h-4" />,
    },
  ];

  return (
    <aside className="w-full lg:w-64 bg-white border-r border-slate-200 p-4 shrink-0 lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] lg:overflow-y-auto z-20 flex flex-col justify-between">
      <div className="space-y-4">
        {/* User Card - Đồng bộ phong cách DashboardSidebar */}
        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <div className="w-10 h-10 rounded-full bg-[#fde8e8] text-[#e03c31] font-semibold text-sm flex items-center justify-center overflow-hidden shrink-0 shadow-none border-0">
            {user?.avatarUrl ? (
              <Image src={user.avatarUrl} alt={user.fullName} width={40} height={40} className="object-cover" />
            ) : (
              user?.fullName.charAt(0) || "A"
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
              {user?.fullName || "Trọ Mate Admin"}
            </h4>
            <div className="mt-0.5 inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200/80 px-2 py-0.5 rounded-full text-[10px] font-semibold">
              <ShieldCheck className="w-3 h-3 text-[#e03c31]" />
              <span>Quản trị hệ thống</span>
            </div>
          </div>
        </div>

        {/* Back to Landlord CRM Quick Banner */}
        <Link
          href="/quan-ly"
          className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-all group"
        >
          <div className="flex items-center gap-2">
            <Home className="w-4 h-4 text-slate-500 group-hover:text-[#e03c31] transition-colors" />
            <span>Cổng Quản lý (CRM)</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#e03c31] group-hover:translate-x-0.5 transition-all" />
        </Link>

        {/* Nav Links */}
        <div className="pt-1 space-y-1">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1">
            Quản trị
          </p>
          {navItems.map((item) => {
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-red-50 text-[#e03c31]"
                    : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className={isActive ? "text-[#e03c31]" : "text-slate-400"}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <Badge variant={item.badgeVariant || "danger"} size="xs">
                    {item.badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Switcher & Logout Footer - Thêm pb-12 để tránh bị che bởi công cụ dev hoặc viền màn hình */}
      <div className="pt-3 mt-4 border-t border-slate-200 pb-12 space-y-1">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            <span>Xem sàn tìm phòng</span>
          </div>
          <ArrowRight className="w-3 h-3 text-slate-400" />
        </Link>
        <button
          onClick={logout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
