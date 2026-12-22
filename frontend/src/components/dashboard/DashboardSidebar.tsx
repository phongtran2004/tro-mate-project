"use client";

import React, { useEffect, useRef, useState } from "react";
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
  CalendarClock,
  Heart,
  Bell,
  Eye,
  MessageCircleReply,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import { Badge, VerifiedBadge } from "@/components/common/Badge";
import { ZaloIcon } from "@/components/common/ZaloIcon";
import { WithdrawModal } from "@/components/billing/WithdrawModal";
import { FEATURES } from "@/lib/featureFlags";
import { useAccountMode } from "@/hooks/useAccountMode";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  badgeVariant?: "danger" | "info";
}

export function DashboardSidebar() {
  const pathname = usePathname();
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  // Điện thoại: thẻ ví và nút đăng tin thu gọn sau nút "Ví", danh sách mục thành một hàng cuộn ngang
  const [isMobileWalletOpen, setIsMobileWalletOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const { user, wallet } = useAuth();
  const { mode } = useAccountMode();

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(wallet.virtualAccountNumber);
    toast.success(`Đã sao chép số tài khoản định danh: ${wallet.virtualAccountNumber}`);
  };

  const membershipItem: NavItem = {
    label: "Gói hội viên & Dịch vụ",
    href: "/quan-ly/goi-dich-vu",
    icon: <Gift className="w-4 h-4 text-rose-500" />,
    badge: "-39%",
    badgeVariant: "danger",
  };
  const overviewItem: NavItem = { label: "Tổng quan", href: "/quan-ly", icon: <Clock className="w-4 h-4" /> };
  const accountItem: NavItem = { label: "Cài đặt tài khoản", href: "/quan-ly/tai-khoan", icon: <User className="w-4 h-4" /> };

  // Người đi thuê (chưa có tin đăng, chưa có khách): chỉ các mục phục vụ việc tìm phòng, ẩn mục quản lý của chủ trọ
  const renterNavItems: NavItem[] = [
    overviewItem,
    { label: "Lịch xem phòng", href: "/quan-ly/lich-hen", icon: <CalendarClock className="w-4 h-4" /> },
    { label: "Phòng đã xem", href: "/quan-ly/da-xem", icon: <Eye className="w-4 h-4" /> },
    { label: "Phản hồi từ chủ trọ", href: "/quan-ly/phan-hoi", icon: <MessageCircleReply className="w-4 h-4" /> },
    { label: "Tin đã lưu & lịch sử", href: "/tin-da-luu", icon: <Heart className="w-4 h-4" /> },
    { label: "Thông báo", href: "/thong-bao", icon: <Bell className="w-4 h-4" /> },
    { ...membershipItem, badge: undefined },
    accountItem,
  ];

  const landlordNavItems: NavItem[] = [
    overviewItem,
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
    { label: "Lịch hẹn xem phòng", href: "/quan-ly/lich-hen", icon: <CalendarClock className="w-4 h-4" /> },
    membershipItem,
    accountItem,
  ];

  const navItems = mode === "RENTER" ? renterNavItems : mode === "LANDLORD" ? landlordNavItems : [];

  // Hàng mục cuộn ngang trên điện thoại: đưa mục đang mở vào giữa tầm nhìn
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, [pathname, mode]);
  const mobileCollapsed = isMobileWalletOpen ? "" : "max-lg:hidden";

  return (
    <aside className="w-full lg:w-64 bg-white border-r border-slate-200 p-4 max-lg:p-3 max-lg:border-r-0 max-lg:border-b shrink-0 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:overflow-y-auto z-20 flex flex-col justify-start">
      <div className="space-y-4 max-lg:space-y-3">
        {/* User Card */}
        <div className="flex items-center gap-3 p-3 max-lg:p-2.5 bg-slate-50 rounded-xl border border-slate-200">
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
          <button
            type="button"
            onClick={() => setIsMobileWalletOpen((open) => !open)}
            aria-expanded={isMobileWalletOpen}
            aria-controls="dashboard-wallet"
            className="lg:hidden shrink-0 flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 cursor-pointer"
          >
            <span className="font-semibold text-slate-500">Ví</span>
            {formatCurrency(wallet.mainBalance)}
            <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isMobileWalletOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

        {/* Balance Card */}
        <div id="dashboard-wallet" className={`p-3.5 bg-slate-50/80 rounded-xl border border-slate-200 text-xs space-y-2 ${mobileCollapsed}`}>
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
          className={`w-full flex items-center justify-center gap-2 bg-[#e03c31] hover:bg-[#c82b21] text-white py-2.5 px-4 rounded-lg font-bold text-xs sm:text-sm shadow-xs transition-colors ${mobileCollapsed}`}
        >
          <PlusCircle className="w-4 h-4" />
          <span>{mode === "RENTER" ? "Đăng tin cho thuê" : "Đăng tin mới"}</span>
        </Link>

        {/* Nav Links List */}
        <div
          ref={navRef}
          className="pt-2 space-y-1 max-lg:pt-0 max-lg:space-y-0 max-lg:flex max-lg:gap-1.5 max-lg:overflow-x-auto max-lg:-mx-3 max-lg:px-3 max-lg:[scrollbar-width:none]"
        >
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1 max-lg:hidden">
            {mode === "RENTER" ? "Tìm phòng" : "Quản lý"}
          </p>
          {mode === "LOADING" &&
            // Chưa biết là chủ trọ hay người thuê: giữ chỗ thay vì nháy sai danh sách mục
            Array.from({ length: 6 }, (_, idx) => (
              <div key={idx} className="h-8 mx-1 rounded-lg bg-slate-100 animate-pulse max-lg:mx-0 max-lg:w-28 max-lg:shrink-0 max-lg:rounded-full" />
            ))}
          {navItems.map((item, idx) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={idx}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors max-lg:shrink-0 max-lg:gap-2 max-lg:whitespace-nowrap max-lg:rounded-full max-lg:border ${isActive
                  ? "bg-red-50 text-[#e03c31] max-lg:border-red-200"
                  : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 max-lg:border-slate-200"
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

