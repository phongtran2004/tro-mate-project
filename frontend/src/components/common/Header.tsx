"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  PlusCircle,
  MapPin,
  Sparkles,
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
  Home
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { DepositModal } from "@/components/billing/DepositModal";
import { PhoneVerifiedBanner } from "@/components/auth/PhoneVerifiedBanner";
import { NotificationDropdown } from "./NotificationDropdown";
import { SavedDropdown } from "./SavedDropdown";
import { formatCurrency } from "@/lib/utils";

export function Header() {
  const pathname = usePathname();
  const { user, wallet, isAuthenticated, logout } = useAuth();
  const [isMounted, setIsMounted] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const openLogin = () => {
    setAuthTab("LOGIN");
    setIsAuthOpen(true);
  };

  const openRegister = () => {
    setAuthTab("REGISTER");
    setIsAuthOpen(true);
  };

  const navLinks = [
    { label: "Phòng trọ", href: "/phong-tro?category=PHONG_TRO" },
    { label: "Căn hộ mini", href: "/phong-tro?category=CAN_HO_MINI" },
    { label: "KTX & Sleepbox", href: "/phong-tro?category=KTX_SLEEPBOX" },
    { label: "Ở ghép", href: "/phong-tro?category=O_GHEP" },
    { label: "Bản đồ", href: "/ban-do", icon: <MapPin className="w-3.5 h-3.5" /> },
    { label: "Trợ lý AI", href: "/tro-mate-ai", icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" /> },
    { label: "Bảng giá", href: "/bang-gia" },
  ];

  return (
    <>
      <PhoneVerifiedBanner />
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
        {/* Main Navbar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo & Brand */}
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
                <Image
                  src="/logo.jpg"
                  alt="Trọ Mate Logo"
                  width={36}
                  height={36}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-lg tracking-tight text-[#e03c31] leading-none">
                  Trọ<span className="text-slate-900 ml-0.5">Mate</span>
                </span>
                <span className="text-[10px] font-semibold text-slate-400 tracking-wider">
                  TÌM & QUẢN LÝ PHÒNG TRỌ
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((item, idx) => {
                const isActive = pathname === item.href || (item.href.includes("category=") && pathname.includes(item.href));
                return (
                  <Link
                    key={idx}
                    href={item.href}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 ${isActive
                        ? "text-[#e03c31] bg-red-50"
                        : "text-slate-700 hover:text-[#e03c31] hover:bg-slate-50"
                      }`}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Actions Header */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Wishlist Dropdown */}
            <SavedDropdown />

            {/* Notification Dropdown */}
            <NotificationDropdown />

            {/* User Account / Auth buttons */}
            {isMounted && isAuthenticated && user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-lg hover:bg-slate-50 border border-slate-200 transition-colors cursor-pointer select-none"
                >
                  <div className="w-7 h-7 rounded-full bg-red-50 text-[#e03c31] font-bold text-xs flex items-center justify-center overflow-hidden border border-red-100 shrink-0">
                    {user.avatarUrl ? (
                      <Image src={user.avatarUrl} alt={user.fullName} width={28} height={28} className="object-cover" />
                    ) : (
                      user.fullName.charAt(0)
                    )}
                  </div>
                  <span className="hidden sm:inline text-xs font-bold text-slate-800 max-w-[120px] truncate">
                    {user.fullName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 hidden sm:inline shrink-0" />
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

                      {/* Links */}
                      <div className="p-2 divide-y divide-slate-100 text-xs">
                        <div className="py-1 space-y-0.5">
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
                          <Link
                            href="/tin-da-luu"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 hover:text-[#e03c31]"
                          >
                            <Bookmark className="w-4 h-4 text-slate-400" /> Tin đã lưu & Lịch sử
                          </Link>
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
              <div className="flex items-center text-xs font-semibold text-slate-700 whitespace-nowrap">
                <button
                  type="button"
                  onClick={openLogin}
                  className="hover:text-[#e03c31] px-2 py-1.5 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap font-bold"
                >
                  Đăng nhập
                </button>
                <span className="text-slate-300 mx-0.5">/</span>
                <button
                  type="button"
                  onClick={openRegister}
                  className="hover:text-[#e03c31] px-2 py-1.5 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap font-bold"
                >
                  Đăng ký
                </button>
              </div>
            )}

            {/* Red Post Listing Button matching Batdongsan */}
            <Link
              href="/dang-tin"
              className="inline-flex items-center gap-1.5 bg-[#e03c31] hover:bg-[#c82b21] text-white px-3 sm:px-4 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Đăng tin</span>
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
            {navLinks.map((item, idx) => (
              <Link
                key={idx}
                href={item.href}
                onClick={() => setIsMobileNavOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                {item.icon}
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Global Auth Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialTab={authTab}
      />

      {/* Global Deposit Wallet Modal */}
      <DepositModal
        isOpen={isDepositModalOpen}
        onClose={() => setIsDepositModalOpen(false)}
      />
    </>
  );
}

