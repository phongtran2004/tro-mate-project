"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  LogIn,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  PhoneCall,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  RefreshCw,
  Send,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { OTPModal } from "@/components/auth/OTPModal";
import { toast } from "sonner";
import { isFirebaseConfigured, sendFirebasePhoneOtp } from "@/lib/firebase";

interface AuthGateRequiredProps {
  type: "LOGIN_REQUIRED" | "PHONE_VERIFICATION_REQUIRED";
}

export const AuthGateRequired: React.FC<AuthGateRequiredProps> = ({ type }) => {
  const { user, openAuthModal, refreshWallet } = useAuth();
  const [phoneNumberInput, setPhoneNumberInput] = useState(user?.phoneNumber || "");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isOTPModalOpen, setIsOTPModalOpen] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  // Xử lý gửi OTP xác thực số điện thoại
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = phoneNumberInput.trim();
    if (!phone || phone.length < 10) {
      toast.error("Vui lòng nhập số điện thoại hợp lệ (tối thiểu 10 chữ số)!");
      return;
    }

    setIsSendingOtp(true);
    try {
      if (!isFirebaseConfigured) {
        throw new Error("Dịch vụ SMS Firebase chưa được cấu hình!");
      }

      // Tạo recaptcha container nếu chưa có
      if (!document.getElementById("recaptcha-container-dangtin")) {
        const div = document.createElement("div");
        div.id = "recaptcha-container-dangtin";
        document.body.appendChild(div);
      }

      toast.loading("Đang gửi mã xác thực qua SMS...", { id: "send-otp-dangtin" });
      await sendFirebasePhoneOtp(phone, "recaptcha-container-dangtin");
      toast.dismiss("send-otp-dangtin");
      toast.success("Đã gửi mã OTP xác thực tới số điện thoại!");
      setIsOTPModalOpen(true);
    } catch (err: any) {
      toast.dismiss("send-otp-dangtin");
      const raw = (err?.code || err?.message || "").toLowerCase();
      let msg = "Không thể gửi mã OTP, vui lòng thử lại!";
      if (raw.includes("too-many-requests")) {
        msg = "Bạn đã gửi quá nhiều yêu cầu. Vui lòng chờ ít phút!";
      } else if (raw.includes("invalid-phone-number")) {
        msg = "Số điện thoại không hợp lệ, vui lòng kiểm tra lại!";
      } else if (raw.includes("billing-not-enabled")) {
        msg = "Hệ thống SMS tạm thời bảo trì, vui lòng thử lại sau!";
      } else if (err?.message) {
        msg = err.message;
      }
      toast.error(msg);
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Kiểm tra lại trạng thái xác thực từ server
  const handleRefreshStatus = async () => {
    setIsCheckingStatus(true);
    try {
      await refreshWallet();
      toast.success("Đã đồng bộ trạng thái tài khoản!");
    } catch {
      toast.error("Kiểm tra thất bại. Vui lòng thử lại!");
    } finally {
      setIsCheckingStatus(false);
    }
  };

  // 1. TRƯỜNG HỢP 1: CHƯA ĐĂNG NHẬP
  if (type === "LOGIN_REQUIRED") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center py-10 px-4">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs text-center">
          <div className="w-16 h-16 rounded-full bg-red-50 text-[#e03c31] flex items-center justify-center mx-auto mb-4 shadow-xs">
            <LogIn className="w-8 h-8 stroke-[2.2]" />
          </div>

          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#e03c31] bg-red-50 px-2.5 py-1 rounded-full mb-2">
            Yêu cầu tài khoản
          </span>

          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
            Bạn cần đăng nhập để đăng tin
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
            Để quản lý bài đăng, bảo vệ giao dịch và nhận liên hệ trực tiếp từ khách thuê phòng, vui lòng đăng nhập hoặc tạo tài khoản Trọ Mate.
          </p>

          {/* Lợi ích khi đăng tin */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-left mb-6 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Tiếp cận hơn 50.000+ sinh viên & người đi làm tìm phòng</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Trợ lý AI tự động tạo tiêu đề & mô tả chuẩn SEO</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Quản lý trạng thái phòng trống, lịch hẹn xem phòng tức thì</span>
            </div>
          </div>

          {/* Nút hành động */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <Button
              type="button"
              variant="primary"
              onClick={() => openAuthModal("LOGIN")}
              className="w-full py-2.5 bg-[#e03c31] hover:bg-[#c82b21] text-xs sm:text-sm font-bold shadow-xs"
            >
              <span>Đăng nhập ngay</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => openAuthModal("REGISTER")}
              className="w-full py-2.5 text-xs sm:text-sm font-bold border-slate-300 shadow-xs"
            >
              <span>Đăng ký tài khoản</span>
            </Button>
          </div>

          <Link
            href="/"
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay về trang chủ</span>
          </Link>
        </div>
      </div>
    );
  }

  // 2. TRƯỜNG HỢP 2: ĐÃ ĐĂNG NHẬP NHƯNG CHƯA XÁC THỰC SỐ ĐIỆN THOẠI
  return (
    <>
      <div id="recaptcha-container-dangtin" style={{ display: "none" }} />

      <div className="min-h-[70vh] flex items-center justify-center py-10 px-4">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs text-center">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
            <PhoneCall className="w-8 h-8 stroke-[2.2]" />
          </div>

          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full mb-2">
            Yêu cầu xác thực tài khoản
          </span>

          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
            Xác thực số điện thoại để đăng tin
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
            Để phòng tránh tin ảo, tin lừa đảo và đảm bảo người thuê có thể gọi điện trực tiếp cho bạn, Trọ Mate yêu cầu mọi bài đăng phải gắn với số điện thoại chính chủ đã được xác thực qua mã OTP.
          </p>

          {/* Hộp thông tin tài khoản hiện tại */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left mb-6 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Tài khoản:</span>
              <span className="font-bold text-slate-900">{user?.fullName || "Chưa cập nhật"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Email:</span>
              <span className="text-slate-700">{user?.email || "Chưa cập nhật"}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-slate-500">Trạng thái SĐT:</span>
              <span className="text-amber-700 font-bold bg-amber-100 px-2 py-0.5 rounded text-[11px]">
                Chưa xác thực
              </span>
            </div>
          </div>

          {/* Form nhập SĐT và gửi OTP */}
          <form onSubmit={handleSendOtp} className="space-y-4 mb-4">
            <div className="text-left">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Nhập số điện thoại của bạn
              </label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  value={phoneNumberInput}
                  onChange={(e) => setPhoneNumberInput(e.target.value)}
                  placeholder="VD: 0912 345 678"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#e03c31] focus:outline-none focus:ring-1 focus:ring-red-200 shadow-xs"
                />
                <Smartphone className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              isLoading={isSendingOtp}
              className="w-full py-2.5 bg-[#e03c31] hover:bg-[#c82b21] text-xs sm:text-sm font-bold shadow-xs gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Gửi mã xác thực OTP qua SMS</span>
            </Button>
          </form>

          {/* Nút kiểm tra lại */}
          <div className="flex items-center justify-center gap-4 text-xs">
            <button
              type="button"
              disabled={isCheckingStatus}
              onClick={handleRefreshStatus}
              className="text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? "animate-spin" : ""}`} />
              <span>Tôi đã xác thực (Kiểm tra lại)</span>
            </button>

            <span className="text-slate-300">|</span>

            <Link
              href="/quan-ly/tai-khoan"
              className="text-[#e03c31] hover:underline font-semibold"
            >
              Vào cài đặt tài khoản
            </Link>
          </div>
        </div>
      </div>

      {/* Modal nhập OTP */}
      <OTPModal
        isOpen={isOTPModalOpen}
        onClose={() => setIsOTPModalOpen(false)}
        phoneNumber={phoneNumberInput}
        onSuccess={() => {
          setIsOTPModalOpen(false);
          toast.success("Xác thực số điện thoại thành công! Bạn có thể bắt đầu đăng tin.");
          refreshWallet();
        }}
      />
    </>
  );
};
