"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";
import { Lock, Eye, EyeOff, User, Phone, Zap, Check } from "lucide-react";
import { toast } from "sonner";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: "LOGIN" | "REGISTER";
}

export function AuthModal({ isOpen, onClose, initialTab = "LOGIN" }: AuthModalProps) {
  const { login } = useAuth();
  const [tab, setTab] = useState<"LOGIN" | "REGISTER">(initialTab);
  const [phoneOrEmail, setPhoneOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  // Sync tab with initialTab whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [initialTab, isOpen]);

  const isFormValid =
    tab === "LOGIN"
      ? phoneOrEmail.trim().length > 0 && password.trim().length > 0
      : phoneOrEmail.trim().length > 0 && agreeTerms;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneOrEmail.trim()) {
      toast.error("Vui lòng nhập số điện thoại hoặc email!");
      return;
    }
    if (tab === "LOGIN" && !password.trim()) {
      toast.error("Vui lòng nhập mật khẩu!");
      return;
    }
    if (tab === "REGISTER" && !agreeTerms) {
      toast.error("Vui lòng đồng ý với điều khoản sử dụng!");
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      login(phoneOrEmail.trim());
      setIsLoading(false);
      toast.success(tab === "LOGIN" ? "Đăng nhập thành công vào Trọ Mate!" : "Đăng ký tài khoản thành công!");
      onClose();
    }, 500);
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    setTimeout(() => {
      login("trandiphong004@gmail.com");
      setIsLoading(false);
      toast.success("Đăng nhập thành công bằng tài khoản Google!");
      onClose();
    }, 500);
  };

  const handleQuickDemoLogin = () => {
    setIsLoading(true);
    setTimeout(() => {
      login("0336329220");
      setIsLoading(false);
      toast.success("Đã đăng nhập tài khoản Trọ Mate (Trần Phong)!");
      onClose();
    }, 400);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="3xl" className="p-0 overflow-hidden rounded-2xl bg-white border-0 shadow-2xl">
      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[500px]">
        {/* Left Side: Brand Illustration matching Batdongsan */}
        <div className="hidden md:flex md:col-span-5 flex-col justify-between p-8 bg-slate-50 border-r border-slate-100 relative select-none">
          <div>
            {/* Logo */}
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-lg overflow-hidden bg-white border border-slate-200 p-1 shrink-0">
                <Image src="/logo.jpg" alt="Trọ Mate" width={32} height={32} className="w-full h-full object-contain" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-base tracking-tight text-[#e03c31] leading-none">
                  Trọ<span className="text-slate-900 ml-0.5">Mate</span>
                </span>
                <span className="text-[8px] font-semibold text-slate-400">TÌM & QUẢN LÝ PHÒNG TRỌ</span>
              </div>
            </div>

            {/* Slogan */}
            <h3 className="text-2xl font-bold text-slate-800 leading-snug tracking-tight">
              Tìm phòng trọ<br />
              <span className="text-[#e03c31]">Trọ Mate</span><br />
              dẫn lối
            </h3>
          </div>

          {/* Building Isometric Illustration */}
          <div className="relative w-full h-44 mt-4 flex items-end justify-center">
            <svg viewBox="0 0 300 200" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Background clouds & subtle trees */}
              <ellipse cx="60" cy="150" rx="35" ry="12" fill="#E2E8F0" opacity="0.6" />
              <ellipse cx="230" cy="160" rx="45" ry="15" fill="#E2E8F0" opacity="0.6" />
              <path d="M20 185C60 180 240 180 280 185" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="4 4" />

              {/* Apartment Building */}
              <rect x="55" y="65" width="80" height="120" rx="4" fill="#334155" />
              <polygon points="55,65 95,40 135,65" fill="#e03c31" />
              
              {/* Windows Left Building */}
              <rect x="65" y="75" width="18" height="14" rx="2" fill="#94A3B8" />
              <rect x="95" y="75" width="18" height="14" rx="2" fill="#FEF08A" />
              <rect x="65" y="100" width="18" height="14" rx="2" fill="#FEF08A" />
              <rect x="95" y="100" width="18" height="14" rx="2" fill="#94A3B8" />
              <rect x="65" y="125" width="18" height="14" rx="2" fill="#94A3B8" />
              <rect x="95" y="125" width="18" height="14" rx="2" fill="#FEF08A" />
              <rect x="65" y="150" width="18" height="14" rx="2" fill="#FEF08A" />
              <rect x="95" y="150" width="18" height="14" rx="2" fill="#94A3B8" />

              {/* Front Main Modern Condo Building */}
              <rect x="120" y="45" width="115" height="140" rx="6" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="2" />
              <polygon points="120,45 177,25 235,45" fill="#f87171" />
              
              {/* Balconies & Windows */}
              <rect x="135" y="60" width="35" height="18" rx="2" fill="#93C5FD" />
              <rect x="180" y="60" width="35" height="18" rx="2" fill="#FDE047" />
              <rect x="135" y="90" width="35" height="18" rx="2" fill="#FDE047" />
              <rect x="180" y="90" width="35" height="18" rx="2" fill="#93C5FD" />
              <rect x="135" y="120" width="35" height="18" rx="2" fill="#93C5FD" />
              <rect x="180" y="120" width="35" height="18" rx="2" fill="#FDE047" />

              {/* Entrance Door */}
              <rect x="160" y="155" width="30" height="30" rx="3" fill="#1E293B" />
              <rect x="164" y="160" width="10" height="25" fill="#38BDF8" opacity="0.8" />
              <rect x="176" y="160" width="10" height="25" fill="#38BDF8" opacity="0.8" />

              {/* Trees */}
              <circle cx="45" cy="165" r="14" fill="#10B981" />
              <rect x="43" y="165" width="4" height="20" fill="#78350F" />
              <circle cx="250" cy="160" r="18" fill="#059669" />
              <rect x="248" y="160" width="4" height="25" fill="#78350F" />
            </svg>
          </div>
        </div>

        {/* Right Side: Form matching Batdongsan Layout */}
        <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-white">
          <div className="max-w-sm w-full mx-auto">
            {/* Title */}
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center mb-6 tracking-tight">
              {tab === "LOGIN" ? "Đăng nhập" : "Đăng ký tài khoản"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Phone or Email Input */}
              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  {tab === "LOGIN" ? <User className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                </div>
                <input
                  type="text"
                  placeholder={tab === "LOGIN" ? "SĐT chính hoặc email" : "Nhập số điện thoại"}
                  value={phoneOrEmail}
                  onChange={(e) => setPhoneOrEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-3 text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-xl focus:border-[#e03c31] focus:ring-1 focus:ring-red-100 outline-none transition-all placeholder:text-slate-400 text-slate-900"
                />
              </div>

              {/* Password Input (Login only) */}
              {tab === "LOGIN" && (
                <div>
                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Mật khẩu"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-3 text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-xl focus:border-[#e03c31] focus:ring-1 focus:ring-red-100 outline-none transition-all placeholder:text-slate-400 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="text-right mt-2">
                    <button
                      type="button"
                      onClick={() => toast.info("Vui lòng liên hệ hotline hỗ trợ hoặc dùng Đăng nhập Demo.")}
                      className="text-xs font-bold text-slate-900 underline hover:text-[#e03c31] cursor-pointer"
                    >
                      Quên mật khẩu
                    </button>
                  </div>
                </div>
              )}

              {/* Terms Checkbox (Register only) */}
              {tab === "REGISTER" && (
                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    type="checkbox"
                    id="terms-check"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-[#e03c31] focus:ring-[#e03c31] border-slate-300 cursor-pointer"
                  />
                  <label htmlFor="terms-check" className="text-[11px] text-slate-600 leading-relaxed cursor-pointer select-none">
                    Bằng việc tiếp tục, bạn đồng ý với{" "}
                    <span className="font-semibold text-slate-900 underline">Điều khoản sử dụng</span>,{" "}
                    <span className="font-semibold text-slate-900 underline">Chính sách bảo mật</span>,{" "}
                    <span className="font-semibold text-slate-900 underline">Quy chế</span> của chúng tôi
                  </label>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={!isFormValid || isLoading}
                className={`w-full py-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs select-none flex items-center justify-center gap-2 ${
                  isFormValid
                    ? "bg-[#e03c31] hover:bg-[#c82b21] text-white shadow-red-200"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-400 cursor-not-allowed"
                }`}
              >
                {isLoading ? "Đang xử lý..." : tab === "LOGIN" ? "Đăng nhập" : "Tiếp tục"}
              </button>
            </form>

            {/* Social Divider */}
            <div className="relative my-6 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <span className="relative px-3 bg-white text-xs text-slate-400 font-medium">
                {tab === "LOGIN" ? "Hoặc đăng nhập với" : "Hoặc"}
              </span>
            </div>

            {/* Google Sign-in Round Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-11 h-11 rounded-full border border-slate-200 hover:border-slate-300 hover:bg-slate-50 flex items-center justify-center transition-all shadow-xs cursor-pointer"
                title="Đăng nhập bằng Google"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
              </button>
            </div>

            {/* Quick Demo Login */}
            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={handleQuickDemoLogin}
                className="inline-flex items-center gap-1.5 text-xs text-[#e03c31] font-bold bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>Đăng nhập nhanh 1-chạm (Bản Demo)</span>
              </button>
            </div>

            {/* Bottom Switcher */}
            <p className="text-center text-xs text-slate-600 mt-5">
              {tab === "LOGIN" ? "Bạn chưa có tài khoản? " : "Bạn đã có tài khoản? "}
              <button
                type="button"
                onClick={() => setTab(tab === "LOGIN" ? "REGISTER" : "LOGIN")}
                className="font-bold text-slate-900 underline hover:text-[#e03c31] cursor-pointer"
              >
                {tab === "LOGIN" ? "Đăng ký" : "Đăng nhập"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
