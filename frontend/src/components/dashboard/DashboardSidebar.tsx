"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  PlusCircle,
  Clock,
  Layers,
  Users,
  CreditCard,
  User,
  Home,
  Copy,
  Gift,
  ArrowUpRight,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import { Badge, VerifiedBadge } from "@/components/common/Badge";
import { ZaloIcon } from "@/components/common/ZaloIcon";
import { WithdrawModal } from "@/components/billing/WithdrawModal";
import { FEATURES } from "@/lib/featureFlags";

export function DashboardSidebar() {
  const pathname = usePathname();
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const { user, wallet } = useAuth();

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(wallet.virtualAccountNumber);
    toast.success(`Đã sao chép số tài khoản định danh: ${wallet.virtualAccountNumber}`);
  };

  const navItems: {
    label: string;
    href: string;
    icon: React.ReactNode;
    badge?: React.ReactNode;
    badgeVariant?: "danger" | "info";
  }[] = [
      { label: "Tổng quan", href: "/quan-ly", icon: <Clock className="w-4 h-4" /> },
      { label: "Quản lý tin đăng", href: "/quan-ly/tin-dang", icon: <Layers className="w-4 h-4" /> },
      { label: "Quản lý khách hàng", href: "/quan-ly/khach-hang", icon: <Users className="w-4 h-4" /> },
      { label: "Dãy trọ & phòng", href: "/quan-ly/day-tro", icon: <Home className="w-4 h-4" /> },
      ...(FEATURES.landlordInvoices ? [{
        label: "Doanh thu & Hóa đơn",
        href: "/quan-ly/doanh-thu-hoa-don",
        icon: <CreditCard className="w-4 h-4 text-emerald-600" />,
        badge: (
          <span className="inline-flex items-center gap-1">
            <ZaloIcon className="w-2.5 h-2.5" />
            <span>QR</span>
          </span>
        ),
        badgeVariant: "info" as const,
      }] : []),
      {
        label: "Gói hội viên & Dịch vụ",
        href: "/quan-ly/goi-dich-vu",
        icon: <Gift className="w-4 h-4 text-rose-500" />,
        badge: "-39%",
        badgeVariant: "danger",
      },
      { label: "Cài đặt tài khoản", href: "/quan-ly/tai-khoan", icon: <User className="w-4 h-4" /> },
    ];

  return (
    <aside className="w-full lg:w-64 bg-white border-r border-slate-200 p-4 shrink-0 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:overflow-y-auto z-20 flex flex-col justify-start">
      <div className="space-y-4">
        {/* User Card */}
        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <div className="relative w-10 h-10 rounded-full bg-slate-100 text-[#e03c31] font-semibold text-sm flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
            {user?.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt={user?.fullName || "Avatar"}
                fill
                sizes="40px"
                className="object-cover"
              />
            ) : (
              user?.fullName?.charAt(0)?.toUpperCase() || "P"
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate">{user?.fullName || "Trần Phong"}</h4>
            <div className="mt-0.5">
              {user?.phoneVerified || user?.isPhoneVerified || user?.hasVerifiedPhone ? (
                <VerifiedBadge size="xs" label="Đã xác thực" />
              ) : (
                <Link
                  href="/quan-ly/tai-khoan"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full hover:bg-amber-100 transition-colors"
                  title="Bấm để xác thực số điện thoại và nâng mức tín nhiệm tài khoản"
                >
                  <ShieldAlert className="w-2.5 h-2.5 text-amber-600" /> Chưa xác thực SĐT
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Balance Card */}
        <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200 text-xs space-y-2">
          <div className="flex justify-between text-slate-600">
            <span>Tài khoản tin đăng</span>
            <span className="font-bold text-slate-900">{formatCurrency(wallet.mainBalance)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Tài khoản khuyến mãi</span>
            <span className="font-bold text-slate-900">{formatCurrency(wallet.promoBalance)}</span>
          </div>

          <div className="pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
              <span>Số tài khoản định danh:</span>
              <button
                onClick={handleCopyAccount}
                className="hover:text-slate-900 flex items-center gap-1 font-mono text-[10px] text-slate-700 cursor-pointer"
                title="Sao chép"
              >
                {wallet.virtualAccountNumber} <Copy className="w-3 h-3 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/bang-gia"
                className="flex items-center justify-center gap-1.5 py-2 px-2 border border-[#e03c31] text-[#e03c31] hover:bg-red-50 rounded-lg font-bold text-xs transition-colors"
              >
                <CreditCard className="w-3.5 h-3.5" /> Nạp tiền
              </Link>
              <button
                type="button"
                onClick={() => setIsWithdrawModalOpen(true)}
                className="flex items-center justify-center gap-1.5 py-2 px-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-lg font-bold text-xs transition-colors cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5" /> Rút tiền
              </button>
            </div>
          </div>
        </div>

        {/* Red "Đăng tin" button */}
        <Link
          href="/dang-tin"
          className="w-full flex items-center justify-center gap-2 bg-[#e03c31] hover:bg-[#c82b21] text-white py-2.5 px-4 rounded-lg font-bold text-xs sm:text-sm shadow-xs transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Đăng tin mới</span>
        </Link>

        {/* Nav Links List */}
        <div className="pt-2 space-y-1">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1">
            Quản lý
          </p>
          {navItems.map((item, idx) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={idx}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${isActive
                  ? "bg-red-50 text-[#e03c31]"
                  : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  }`}
              >
                <div className="flex items-center gap-2.5">
                  {item.icon}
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

      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
      />
    </aside>
  );
}

