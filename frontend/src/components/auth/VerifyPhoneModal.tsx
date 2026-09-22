"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { X, Phone, Loader2, ArrowRight, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { OTPModal } from "./OTPModal";
import {
  isFirebaseConfigured,
  sendFirebasePhoneOtp,
  getFriendlyAuthErrorMessage,
} from "@/lib/firebase";

interface VerifyPhoneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  actionType?: "ZALO" | "PHONE" | "APPOINTMENT";
}

export function VerifyPhoneModal({
  isOpen,
  onClose,
  onSuccess,
  actionType,
}: VerifyPhoneModalProps) {
  const { user } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || "");
  const [isSending, setIsSending] = useState(false);
  const [isOtpOpen, setIsOtpOpen] = useState(false);

  // Sync initial phone number when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setPhoneNumber(user?.phoneNumber || "");
    }
  }, [isOpen, user]);

  const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;

  const getActionDescription = () => {
    switch (actionType) {
      case "ZALO":
        return "Để kết nối và chat trực tiếp qua Zalo với chủ bài đăng, bạn vui lòng xác thực số điện thoại chính chủ.";
      case "PHONE":
        return "Để hiển thị số điện thoại đầy đủ và gọi cho chủ trọ, bạn vui lòng xác thực số điện thoại chính chủ.";
      case "APPOINTMENT":
        return "Để đặt lịch hẹn xem phòng với chủ trọ, bạn vui lòng xác thực số điện thoại để chủ trọ tiện liên hệ xác nhận.";
      default:
        return "Để bảo vệ an toàn cho cả khách thuê và chủ nhà, vui lòng xác thực số điện thoại tài khoản của bạn.";
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phoneNumber.trim().replace(/\s+/g, "");

    if (!cleanPhone) {
      toast.error("Vui lòng nhập số điện thoại!");
      return;
    }

    if (!phoneRegex.test(cleanPhone)) {
      toast.error("Số điện thoại không đúng định dạng (Ví dụ: 0912345678)!");
      return;
    }

    setIsSending(true);
    try {
      if (!isFirebaseConfigured) {
        throw new Error("Dịch vụ SMS Firebase chưa được cấu hình!");
      }

      toast.loading("Đang gửi mã xác thực qua tin nhắn SMS...", { id: "send-otp-verify" });
      await sendFirebasePhoneOtp(cleanPhone);
      toast.dismiss("send-otp-verify");
      toast.success("Đã gửi mã OTP tới số điện thoại " + cleanPhone);

      // Open the existing standard OTPModal
      setIsOtpOpen(true);
    } catch (err: any) {
      toast.dismiss("send-otp-verify");
      toast.error(getFriendlyAuthErrorMessage(err));
    } finally {
      setIsSending(false);
    }
  };

  const handleOtpSuccess = () => {
    setIsOtpOpen(false);
    onSuccess();
    onClose();
  };

  return (
    <>
      <Modal
        isOpen={isOpen && !isOtpOpen}
        onClose={onClose}
        maxWidth="md"
        hideHeader={true}
        className="p-0 overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-2xl max-w-[480px]"
      >
        {/* Top Dark Header Bar - Consistent with OTPModal & AuthModal */}
        <div className="bg-[#181a20] px-6 py-4 flex items-center justify-between text-white select-none">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base sm:text-lg font-bold tracking-tight">
              Xác thực số điện thoại
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-md transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="px-6 sm:px-8 py-6 bg-white space-y-5">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {getActionDescription()}
          </p>

          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Số điện thoại di động <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  placeholder="Ví dụ: 0912345678"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:bg-white focus:border-[#d31313] focus:ring-2 focus:ring-red-100"
                  autoFocus
                  disabled={isSending}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Hệ thống sẽ gửi mã xác thực 6 số qua SMS để hoàn tất kết nối.
              </p>
            </div>

            {/* Benefit bullet notes */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-[12px] text-slate-600 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-slate-700">
                <span className="text-emerald-600">✓</span> Xác minh chính chủ, tăng độ tin cậy khi thuê trọ
              </div>
              <div className="flex items-center gap-1.5 font-medium text-slate-700">
                <span className="text-emerald-600">✓</span> Chỉ cần xác thực 1 lần duy nhất cho toàn hệ thống
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSending}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Để sau
              </button>
              <button
                type="submit"
                disabled={isSending || !phoneNumber.trim()}
                className={`rounded-full px-6 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer flex items-center gap-1.5 ${
                  phoneNumber.trim() && !isSending
                    ? "bg-[#d31313] hover:bg-[#b50f0f] text-white shadow-red-200 active:scale-95"
                    : "bg-slate-200 text-slate-400 cursor-not-allowed"
                }`}
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Đang gửi mã...</span>
                  </>
                ) : (
                  <>
                    <span>Tiếp tục & Nhận OTP</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* REUSE THE SYSTEM'S EXISTING OTPModal */}
      <OTPModal
        isOpen={isOtpOpen}
        onClose={() => {
          setIsOtpOpen(false);
          onClose();
        }}
        phoneNumber={phoneNumber.trim()}
        onSuccess={handleOtpSuccess}
      />
    </>
  );
}
