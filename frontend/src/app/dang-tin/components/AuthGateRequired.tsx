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
import {
  isFirebaseConfigured,
  sendFirebasePhoneOtp,
  getFriendlyAuthErrorMessage,
} from "@/lib/firebase";
import { AuthRequiredState } from "@/components/common/AuthRequiredState";

interface AuthGateRequiredProps {
  type: "LOGIN_REQUIRED" | "PHONE_VERIFICATION_REQUIRED";
}

export const AuthGateRequired: React.FC<AuthGateRequiredProps> = ({ type }) => {
  const { user, openAuthModal, refreshWallet } = useAuth();
  const [phoneNumberInput, setPhoneNumberInput] = useState(user?.phoneNumber || "");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isOTPModalOpen, setIsOTPModalOpen] = useState(false);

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

      toast.loading("Đang gửi mã xác thực qua SMS...", { id: "send-otp-dangtin" });
      await sendFirebasePhoneOtp(phone);
      toast.dismiss("send-otp-dangtin");
      toast.success("Đã gửi mã OTP xác thực tới số điện thoại!");
      setIsOTPModalOpen(true);
    } catch (err: any) {
      toast.dismiss("send-otp-dangtin");
      toast.error(getFriendlyAuthErrorMessage(err));
    } finally {
      setIsSendingOtp(false);
    }
  };

  // 1. TRƯỜNG HỢP 1: CHƯA ĐĂNG NHẬP
  if (type === "LOGIN_REQUIRED") {
    return (
      <AuthRequiredState
        title="Yêu cầu đăng nhập tài khoản"
        description="Tính năng đăng tin cho thuê phòng và quản lý bài đăng chỉ dành riêng cho thành viên đã đăng nhập tài khoản Trọ Mate."
      />
    );
  }

  // 2. TRƯỜNG HỢP 2: ĐÃ ĐĂNG NHẬP NHƯNG CHƯA XÁC THỰC SỐ ĐIỆN THOẠI
  return (
    <>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center mx-auto shadow-inner">
            <Smartphone className="w-8 h-8 stroke-[1.8]" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Xác thực số điện thoại để đăng tin
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Tính năng đăng tin cho thuê phòng yêu cầu tài khoản đã xác thực số điện thoại chính chủ để đảm bảo an toàn cho khách thuê.
            </p>
          </div>

          {/* Form nhập SĐT và gửi OTP */}
          <form onSubmit={handleSendOtp} className="max-w-md mx-auto space-y-4">
            <div className="relative text-left">
              <input
                type="tel"
                required
                value={phoneNumberInput}
                onChange={(e) => setPhoneNumberInput(e.target.value)}
                placeholder="Nhập số điện thoại của bạn (VD: 0912 345 678)"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#e03c31] focus:outline-none focus:ring-2 focus:ring-red-100 shadow-xs transition-all"
              />
              <Smartphone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="flex items-center justify-center pt-1">
              <Button
                type="submit"
                disabled={isSendingOtp || !phoneNumberInput.trim()}
                className="w-full sm:w-auto bg-[#e03c31] hover:bg-[#c82b21] text-white px-8 py-2.5 text-xs sm:text-sm font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {isSendingOtp ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang gửi mã...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Gửi mã xác thực OTP qua SMS</span>
                  </>
                )}
              </Button>
            </div>
          </form>

          <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400">
            Trọ Mate • Nền tảng tìm kiếm và quản lý phòng trọ minh bạch, tiện lợi
          </div>
        </div>
      </div>

      {/* Modal nhập OTP */}
      <OTPModal
        isOpen={isOTPModalOpen}
        onClose={() => setIsOTPModalOpen(false)}
        phoneNumber={phoneNumberInput.trim()}
        onSuccess={() => {
          setIsOTPModalOpen(false);
          toast.success("Xác thực số điện thoại thành công! Bạn có thể bắt đầu đăng tin.");
          refreshWallet();
        }}
      />
    </>
  );
};
