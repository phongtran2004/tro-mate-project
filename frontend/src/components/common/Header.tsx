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
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { DepositModal } from "@/components/billing/DepositModal";
import { PhoneVerifiedBanner } from "@/components/auth/PhoneVerifiedBanner";
import { NotificationDropdown } from "./NotificationDropdown";
import { SavedDropdown } from "./SavedDropdown";
import { AppointmentsDropdown } from "./AppointmentsDropdown";
import { formatCurrency } from "@/lib/utils";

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
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  React.useEffect(() => {
    setIsMounted(true);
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

  return (
    <>
      <PhoneVerifiedBanner />
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        {/* Main Navbar - Batdongsan Full-Width Edge-to-Edge */}
        <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left Group: Logo & Desktop Nav Links */}
          <div className="flex items-center gap-6 xl:gap-8 min-w-0">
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
                <span className="text-[8.5px] font-semibold text-slate-400 tracking-wider mt-0.5">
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
                    className={`text-sm transition-colors py-1 whitespace-nowrap ${
                      isActive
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

          {/* Right Actions Header */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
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
                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-lg border border-slate-200 z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                      {/* User Info Header */}
                      <div className="p-4 bg-slate-50 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-red-100 text-[#e03c31] font-bold text-sm flex items-center justify-center overflow-hidden shrink-0">
                            {user.avatarUrl ? (
                              <Image src={user.avatarUrl} alt={user.fullName} width={40} height={40} className="object-cover" />
                            ) : (
                              user.fullName.charAt(0)
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">{user.fullName}</p>
                            <p className="text-xs text-slate-500 truncate">{user.phoneNumber || user.email}</p>
                          </div>
                        </div>

                        {/* Wallet summary */}
                        <div className="mt-3 p-2 bg-white rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                          <span className="text-slate-500 flex items-center gap-1">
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
                              className="px-2 py-0.5 border border-[#e03c31] text-[#e03c31] hover:bg-red-50 rounded text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              + Nạp
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Contextual Mode Switcher Card */}
                      {isManagementRoute ? (
                        <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                          <Link
                            href="/"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center justify-between p-2.5 rounded-lg bg-blue-50/90 hover:bg-blue-100 border border-blue-200/80 transition-all text-xs group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-md bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                                <Compass className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-blue-900 truncate">
                                  Sàn Tìm Kiếm Phòng Trọ
                                </div>
                                <p className="text-[11px] text-blue-600/90 truncate">Khám phá tin đăng, bản đồ</p>
                              </div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-blue-600 group-hover:translate-x-0.5 transition-transform shrink-0 ml-1.5" />
                          </Link>
                        </div>
                      ) : user.isLandlord ? (
                        <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                          <Link
                            href="/quan-ly"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center justify-between p-2.5 rounded-lg bg-red-50/90 hover:bg-red-100 border border-red-200/80 transition-all text-xs group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-md bg-[#e03c31] text-white flex items-center justify-center shrink-0 shadow-sm">
                                <Building2 className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-[#e03c31] flex items-center gap-1.5 truncate">
                                  Khu vực Quản lý Chủ trọ
                                  <span className="text-[9px] bg-[#e03c31] text-white px-1.5 py-0.2 rounded-full font-bold uppercase shrink-0">Chủ trọ</span>
                                </div>
                                <p className="text-[11px] text-slate-500 truncate">Dãy trọ, phòng & doanh thu</p>
                              </div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[#e03c31] group-hover:translate-x-0.5 transition-transform shrink-0 ml-1.5" />
                          </Link>
                        </div>
                      ) : (user.listingCount ?? 0) > 0 ? (
                        <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                          <Link
                            href="/quan-ly/tin-dang"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50/90 hover:bg-amber-100 border border-amber-200/80 transition-all text-xs group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-md bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-amber-900 truncate">
                                  Bài đăng của bạn ({user.listingCount || 1} tin)
                                </div>
                                <p className="text-[11px] text-amber-700/80 truncate">Xem tin nhắn & quản lý bài</p>
                              </div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-amber-700 group-hover:translate-x-0.5 transition-transform shrink-0 ml-1.5" />
                          </Link>
                        </div>
                      ) : null}

                      {/* Links */}
                      <div className="p-2 divide-y divide-slate-100 text-xs">
                        <div className="py-1 space-y-0.5">
                          {isManagementRoute ? (
                            <>
                              <Link
                                href="/quan-ly"
                                onClick={() => setIsUserMenuOpen(false)}
                                className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                              >
                                <Layers className="w-4 h-4 text-slate-400" /> Tổng quan Dashboard
                              </Link>
                              <Link
                                href="/quan-ly/tin-dang"
                                onClick={() => setIsUserMenuOpen(false)}
                                className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                              >
                                <Building2 className="w-4 h-4 text-slate-400" /> Quản lý tin đăng
                              </Link>
                              <Link
                                href="/quan-ly/day-tro"
                                onClick={() => setIsUserMenuOpen(false)}
                                className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                              >
                                <Home className="w-4 h-4 text-slate-400" /> Quản lý Dãy trọ & Phòng
                              </Link>
                              <Link
                                href="/quan-ly/khach-hang"
                                onClick={() => setIsUserMenuOpen(false)}
                                className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                              >
                                <Users className="w-4 h-4 text-slate-400" /> Quản lý khách hàng (CRM)
                              </Link>
                            </>
                          ) : user.isLandlord ? (
                            <>
                              <Link
                                href="/quan-ly/tin-dang"
                                onClick={() => setIsUserMenuOpen(false)}
                                className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                              >
                                <Building2 className="w-4 h-4 text-slate-400" /> Quản lý tin đăng
                              </Link>
                              <Link
                                href="/quan-ly/day-tro"
                                onClick={() => setIsUserMenuOpen(false)}
                                className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                              >
                                <Home className="w-4 h-4 text-slate-400" /> Quản lý Dãy trọ & Phòng
                              </Link>
                            </>
                          ) : null}

                          <Link
                            href="/tin-da-luu"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                          >
                            <Bookmark className="w-4 h-4 text-slate-400" /> Tin đã lưu & Lịch sử
                          </Link>

                          {!user.isLandlord && (
                            <Link
                              href="/dang-tin"
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                            >
                              <PlusCircle className="w-4 h-4 text-slate-400" /> Đăng tin nhượng / ở ghép
                            </Link>
                          )}
                        </div>

                        <div className="py-1 space-y-0.5">
                          <Link
                            href="/quan-ly/tai-khoan"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-slate-900"
                          >
                            <Settings className="w-4 h-4 text-slate-400" /> Cài đặt tài khoản
                          </Link>
                          <button
                            onClick={() => {
                              logout();
                              setIsUserMenuOpen(false);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-rose-50 font-medium text-rose-600 transition-colors text-left cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" /> Đăng xuất
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center text-sm font-medium text-slate-800 whitespace-nowrap">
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
            )}

            {/* Post Listing Button matching Batdongsan.com.vn */}
            <Link
              href="/dang-tin"
              className="border border-slate-300 hover:border-[#e03c31] text-slate-800 hover:text-[#e03c31] px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Đăng tin
            </Link>

            {/* Mobile Nav Toggle */}
            <button
              onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg shrink-0"
            >
              {isMobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileNavOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white p-4 space-y-1">
            {/* Contextual Mode Switcher in Mobile Drawer */}
            {isMounted && isAuthenticated && user && (
              <div className="pb-3 mb-2 border-b border-slate-100">
                {isManagementRoute ? (
                  <Link
                    href="/"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-blue-50 text-blue-700 font-semibold text-sm"
                  >
                    <Compass className="w-4 h-4 text-blue-600" /> Quay lại Sàn Tìm Kiếm Phòng Trọ
                  </Link>
                ) : user.isLandlord ? (
                  <Link
                    href="/quan-ly"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-red-50 text-[#e03c31] font-semibold text-sm"
                  >
                    <Building2 className="w-4 h-4 text-[#e03c31]" /> Khu vực Quản lý Chủ trọ
                  </Link>
                ) : (user.listingCount ?? 0) > 0 ? (
                  <Link
                    href="/quan-ly/tin-dang"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-amber-50 text-amber-900 font-semibold text-sm"
                  >
                    <FileText className="w-4 h-4 text-amber-600" /> Bài đăng của bạn ({user.listingCount || 1} tin)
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
    </>
  );
}

