"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  Building2,
  Layers,
  LogOut,
  Settings,
  CreditCard,
  ChevronDown,
  Menu,
  X,
  Phone,
  Bookmark,
  Users,
  Home,
  Compass,
  ArrowRight,
  FileText,
  PlusCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { DepositModal } from "@/components/billing/DepositModal";
import { WithdrawModal } from "@/components/billing/WithdrawModal";
import { PhoneVerifiedBanner } from "@/components/auth/PhoneVerifiedBanner";
import { NotificationDropdown } from "./NotificationDropdown";
import { SavedDropdown } from "./SavedDropdown";
import { AppointmentsDropdown } from "./AppointmentsDropdown";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

export function Header() {
  const pathname = usePathname();
  const isManagementRoute = pathname.startsWith("/quan-ly");
  const {
    user,
    wallet,
    isAuthenticated,
    logout,
    isAuthModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
  } = useAuth();
  const [isMounted, setIsMounted] = useState(false);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  React.useEffect(() => {
    setIsMounted(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("unauthorized") === "1") {
        toast.error("Tài khoản không có quyền!", { id: "admin-access-denied" });
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, "", cleanUrl);
      }
    }
  }, []);

  const openLogin = () => {
    openAuthModal("LOGIN");
  };

  const openRegister = () => {
    openAuthModal("REGISTER");
  };

  const navLinks = [
    { label: "Phòng trọ", href: "/phong-tro?category=PHONG_TRO" },
    { label: "Căn hộ mini", href: "/phong-tro?category=CAN_HO_MINI" },
    { label: "KTX & Sleepbox", href: "/phong-tro?category=KTX_SLEEPBOX" },
    { label: "Ở ghép", href: "/phong-tro?category=O_GHEP" },
    { label: "Bản đồ", href: "/ban-do" },
    { label: "Trợ lý AI", href: "/tro-mate-ai" },
    { label: "Bảng giá", href: "/bang-gia" },
  ];

  // Ẩn Header người dùng công cộng trên trang Admin để sử dụng AdminTopbar gọn gàng
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <PhoneVerifiedBanner />
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        {/* Main Navbar - Batdongsan Full-Width Edge-to-Edge */}
        <div className="w-full px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left Group: Logo & Desktop Nav Links */}
          <div className="flex items-center gap-6 xl:gap-8 min-w-0">
            {/* Cố ý dùng <a> thay cho <Link>: bấm logo phải tải lại toàn bộ trang chủ (làm mới dữ liệu
                và trạng thái bộ lọc), điều mà điều hướng phía client của <Link> không làm. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                if (window.location.pathname === "/") {
                  window.location.reload();
                } else {
                  window.location.href = "/";
                }
              }}
              className="flex items-center gap-2.5 shrink-0 group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
                <Image
                  src="/logo.jpg"
                  alt="Trọ Mate Logo"
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold text-[15px] tracking-tight leading-none">
                  <span className="text-[#165037]">Trọ</span>
                  <span className="text-[#ECA110] ml-0.5">Mate</span>
                </span>
                <span className="hidden sm:block text-[8.5px] font-semibold text-slate-400 tracking-wider mt-0.5">
                  TÌM & QUẢN LÝ PHÒNG TRỌ
                </span>
              </div>
            </a>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-5 xl:gap-7">
              {navLinks.map((item, idx) => {
                const isActive =
                  pathname === item.href ||
                  (item.href.includes("category=") && pathname.includes(item.href));
                return (
                  <Link
                    key={idx}
                    href={item.href}
                    className={`text-sm transition-colors py-1 whitespace-nowrap ${isActive
                      ? "text-[#e03c31] font-bold"
                      : "text-slate-800 font-medium hover:text-[#e03c31]"
                      }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Actions Header: trên điện thoại chỉ giữ biểu tượng, chữ và nút "Đăng tin" chuyển vào menu */}
          <div className="flex items-center gap-0.5 sm:gap-2 md:gap-4 shrink-0">
            {/* Wishlist Dropdown */}
            <SavedDropdown />

            {/* My Scheduled Appointments Dropdown */}
            <AppointmentsDropdown />

            {/* Notification Dropdown */}
            <NotificationDropdown />

            {/* User Account Avatar (Flat Batdongsan Style - No Shadow, No Linear Color) */}
            {isMounted && isAuthenticated && user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="w-8 h-8 rounded-full bg-[#fde8e8] text-[#e03c31] font-semibold text-sm flex items-center justify-center overflow-hidden transition-colors cursor-pointer select-none shrink-0 shadow-none border-0"
                  title={user.fullName}
                >
                  {user.avatarUrl ? (
                    <Image
                      src={user.avatarUrl}
                      alt={user.fullName}
                      width={32}
                      height={32}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    user.fullName.charAt(0).toUpperCase()
                  )}
                </button>

                {/* User Dropdown Menu */}
                {isUserMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setIsUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                      {/* User Info Header - Chuẩn Batdongsan với điểm nhấn đỏ thương hiệu */}
                      <div className="p-4 border-b border-slate-100 bg-gradient-to-b from-red-50/30 via-white to-white">
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-10 rounded-full bg-red-50 text-[#e03c31] font-bold text-sm flex items-center justify-center overflow-hidden shrink-0 border border-red-100 shadow-2xs">
                            {user.avatarUrl ? (
                              <Image
                                src={user.avatarUrl}
                                alt={user.fullName || "Avatar"}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            ) : (
                              user.fullName.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">{user.fullName}</p>
                            <p className="text-xs text-slate-500 truncate">{user.phoneNumber || user.email}</p>
                          </div>
                        </div>

                        {/* Wallet summary */}
                        <div className="mt-3 p-2 bg-slate-50/90 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
                          <span className="text-slate-500 flex items-center gap-1.5">
                            <CreditCard className="w-3.5 h-3.5 text-slate-400" /> Số dư ví:
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#e03c31]">
                              {formatCurrency(wallet.mainBalance)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setIsUserMenuOpen(false);
                                setIsDepositModalOpen(true);
                              }}
                              className="px-2.5 py-0.5 bg-[#e03c31] hover:bg-[#c93027] text-white rounded text-[11px] font-bold transition-all shadow-2xs cursor-pointer"
                            >
                              + Nạp
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsUserMenuOpen(false);
                                setIsWithdrawModalOpen(true);
                              }}
                              className="px-2 py-0.5 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              Rút
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* 1. Switcher Row (Chuẩn Batdongsan: "Chuyển sang đăng tin" / "Chuyển sang trang quản lý") */}
                      <div className="py-1 border-b border-slate-100">
                        {isManagementRoute ? (
                          <Link
                            href="/"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-[#e03c31] transition-colors group"
                          >
                            <RefreshCw className="w-4 h-4 text-slate-500 group-hover:text-[#e03c31] transition-colors shrink-0" />
                            <span>Chuyển sang tìm phòng</span>
                          </Link>
                        ) : user.isLandlord ? (
                          <Link
                            href="/quan-ly"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-[#e03c31] transition-colors group"
                          >
                            <RefreshCw className="w-4 h-4 text-slate-500 group-hover:text-[#e03c31] transition-colors shrink-0" />
                            <span>Chuyển sang trang quản lý</span>
                          </Link>
                        ) : (user.listingCount ?? 0) > 0 ? (
                          <Link
                            href="/quan-ly/tin-dang"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-[#e03c31] transition-colors group"
                          >
                            <RefreshCw className="w-4 h-4 text-slate-500 group-hover:text-[#e03c31] transition-colors shrink-0" />
                            <span>Chuyển sang quản lý tin đăng</span>
                          </Link>
                        ) : (
                          <Link
                            href="/dang-tin"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-[#e03c31] transition-colors group"
                          >
                            <RefreshCw className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>Chuyển sang đăng tin</span>
                          </Link>
                        )}
                      </div>

                      {/* 2. Danh mục chức năng chính (Chuẩn Batdongsan - Đã loại bỏ dòng Nạp tiền bị trùng với nút + Nạp ở trên) */}
                      <div className="py-1 border-b border-slate-100">

                        {/* Người đi thuê: trang tổng quan riêng (phòng đã xem, lịch hẹn, phản hồi từ chủ trọ) */}
                        {!isManagementRoute && !user.isLandlord && (
                          <Link
                            href="/quan-ly"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                          >
                            <Layers className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>Tổng quan của tôi</span>
                          </Link>
                        )}

                        {(isManagementRoute || user.isLandlord) && (
                          <>
                            <Link
                              href="/quan-ly"
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            >
                              <Layers className="w-4 h-4 text-slate-500 shrink-0" />
                              <span>Tổng quan</span>
                            </Link>
                            <Link
                              href="/quan-ly/tin-dang"
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            >
                              <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
                              <span>Quản lý tin đăng</span>
                            </Link>
                            <Link
                              href="/quan-ly/khach-hang"
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            >
                              <Users className="w-4 h-4 text-slate-500 shrink-0" />
                              <span>Quản lý khách hàng</span>
                            </Link>
                            <Link
                              href="/quan-ly/day-tro"
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            >
                              <Home className="w-4 h-4 text-slate-500 shrink-0" />
                              <span>Dãy trọ & phòng</span>
                            </Link>
                          </>
                        )}

                        <Link
                          href="/bang-gia"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center justify-between px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <Sparkles className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>Gói hội viên</span>
                          </div>
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">
                            Tiết kiệm đến -39%
                          </span>
                        </Link>

                        <Link
                          href="/tin-da-luu"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                          <Bookmark className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Tin đã lưu & Lịch sử</span>
                        </Link>
                      </div>

                      {/* 3. Cài đặt tài khoản (Đã gộp Đổi mật khẩu vào trong Cài đặt tài khoản) */}
                      <div className="py-1 border-b border-slate-100">
                        <Link
                          href="/quan-ly/tai-khoan"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                          <Settings className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Cài đặt tài khoản</span>
                        </Link>
                      </div>

                      {/* 4. Đăng xuất (Chuẩn Batdongsan) */}
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-red-600 transition-colors text-left cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Đăng xuất</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
              <button
                type="button"
                onClick={openLogin}
                aria-label="Đăng nhập"
                className="md:hidden p-2 rounded-full text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <User className="w-5 h-5" />
              </button>
              <div className="hidden md:flex items-center text-sm font-medium text-slate-800 whitespace-nowrap">
                <button
                  type="button"
                  onClick={openLogin}
                  className="hover:text-[#e03c31] px-2 py-1.5 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Đăng nhập
                </button>
                <span className="text-slate-300 mx-0.5">/</span>
                <button
                  type="button"
                  onClick={openRegister}
                  className="hover:text-[#e03c31] px-2 py-1.5 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Đăng ký
                </button>
              </div>
              </>
            )}

            {/* Post Listing Button matching Batdongsan.com.vn */}
            <Link
              href="/dang-tin"
              className="hidden md:block border border-slate-300 hover:border-[#e03c31] text-slate-800 hover:text-[#e03c31] px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Đăng tin
            </Link>

            {/* Mobile Nav Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
              aria-label={isMobileNavOpen ? "Đóng menu" : "Mở menu"}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg shrink-0"
            >
              {isMobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileNavOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white p-4 space-y-1">
            {/* Trên điện thoại: các nút bị ẩn khỏi thanh trên nằm ở đầu menu */}
            <div className="md:hidden pb-3 mb-2 border-b border-slate-100 space-y-2">
              {!(isMounted && isAuthenticated && user) && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsMobileNavOpen(false); openLogin(); }}
                    className="px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 hover:border-[#e03c31] hover:text-[#e03c31] transition-colors cursor-pointer"
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsMobileNavOpen(false); openRegister(); }}
                    className="px-3 py-2.5 rounded-lg bg-[#e03c31] hover:bg-[#c93027] text-sm font-semibold text-white transition-colors cursor-pointer"
                  >
                    Đăng ký
                  </button>
                </div>
              )}
              <Link
                href="/dang-tin"
                onClick={() => setIsMobileNavOpen(false)}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 hover:border-[#e03c31] hover:text-[#e03c31] transition-colors"
              >
                <PlusCircle className="w-4 h-4" />
                Đăng tin
              </Link>
            </div>
            {/* Contextual Mode Switcher in Mobile Drawer - Tinh tế & tối giản */}
            {isMounted && isAuthenticated && user && (
              <div className="pb-3 mb-2 border-b border-slate-100">
                {isManagementRoute ? (
                  <Link
                    href="/"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 text-xs font-semibold transition-all group"
                  >
                    <div className="flex items-center gap-2.5">
                      <Compass className="w-4 h-4 text-slate-600" />
                      <span>Sàn tìm kiếm phòng trọ</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors" />
                  </Link>
                ) : user.isLandlord ? (
                  <Link
                    href="/quan-ly"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 text-xs font-semibold transition-all group"
                  >
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-4 h-4 text-slate-600" />
                      <span>Quản lý trọ & tin đăng</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors" />
                  </Link>
                ) : (user.listingCount ?? 0) > 0 ? (
                  <Link
                    href="/quan-ly/tin-dang"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 text-xs font-semibold transition-all group"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-slate-600" />
                      <span>Tin đăng của bạn ({user.listingCount || 1})</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors" />
                  </Link>
                ) : null}
              </div>
            )}

            {navLinks.map((item, idx) => (
              <Link
                key={idx}
                href={item.href}
                onClick={() => setIsMobileNavOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Global Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        initialTab={authModalTab}
      />

      {/* Global Deposit Wallet Modal */}
      <DepositModal
        isOpen={isDepositModalOpen}
        onClose={() => setIsDepositModalOpen(false)}
      />

      {/* Global Withdraw Wallet Modal */}
      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
      />
    </>
  );
}

