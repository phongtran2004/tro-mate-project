"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clock,
  Layers,
  ShieldAlert,
  Users,
  CreditCard,
  Sliders,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useGetAdminStatsQuery } from "@/store/api/adminApi";
import { Badge } from "@/components/common/Badge";

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { data: stats } = useGetAdminStatsQuery();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navItems = [
    {
      label: "Tổng quan",
      href: "/admin",
      icon: <Clock className="w-4 h-4" />,
    },
    {
      label: "Xác thực tin đăng",
      href: "/admin/tin-dang",
      icon: <ShieldCheck className="w-4 h-4" />,
      badge: stats?.pendingVerificationsCount ? `${stats.pendingVerificationsCount}` : undefined,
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
      icon: <CreditCard className="w-4 h-4" />,
    },
    {
      label: "Cấu hình giá & Tiện ích",
      href: "/admin/cau-hinh",
      icon: <Sliders className="w-4 h-4" />,
    },
  ];

  const rawName = user?.fullName || "Admin Trọ Mate";
  const displayName =
    rawName.toLowerCase().includes("administrator") || rawName.length > 20
      ? "Admin Trọ Mate"
      : rawName;

  return (
    <aside className="w-full lg:w-64 bg-white/90 backdrop-blur-md border-r border-slate-200/80 p-4 shrink-0 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:overflow-y-auto z-20 flex flex-col justify-between">
      <div className="space-y-4">
        {/* User Card - Chuẩn Template Trọ Mate */}
        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <div className="relative w-10 h-10 rounded-full bg-slate-100 text-[#e03c31] font-semibold text-sm flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
            {user?.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt={displayName}
                fill
                sizes="40px"
                className="object-cover"
              />
            ) : (
              displayName.charAt(0) || "A"
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate" title={user?.fullName || displayName}>
              {displayName}
            </h4>
            <div className="mt-0.5 inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200/80 px-2 py-0.5 rounded-full text-[10px] font-semibold">
              <ShieldCheck className="w-3 h-3 text-[#e03c31]" />
              <span>Quản trị hệ thống</span>
            </div>
          </div>
        </div>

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

      {/* Logout Footer */}
      <div className="pt-3 mt-4 border-t border-slate-200 pb-12 space-y-1">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
