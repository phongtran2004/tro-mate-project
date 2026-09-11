"use client";

import React, { useState } from "react";
import { ShieldAlert, PhoneCall } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { OTPModal } from "./OTPModal";
import { toast } from "sonner";
import {
  isFirebaseConfigured,
  sendFirebasePhoneOtp,
} from "@/lib/firebase";

export function PhoneVerifiedBanner() {
  const [isMounted, setIsMounted] = useState(false);
  const { user, isPhoneVerified } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [phoneNumberInput, setPhoneNumberInput] = useState("");
  const [isInputOpen, setIsInputOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  // Avoid SSR hydration mismatch: don't render on server or during first hydration pass
  if (!isMounted) {
    return null;
  }

  // If already verified or no user logged in, don't show
  if (!user || isPhoneVerified || user.phoneVerified || user.isPhoneVerified || user.hasVerifiedPhone) {
    return null;
  }

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = phoneNumberInput.trim();
    if (!phone || phone.length < 10) {
      toast.error("Vui lòng nhập số điện thoại hợp lệ (tối thiểu 10 chữ số)!");
      return;
    }

    setIsSending(true);
    try {
      if (!isFirebaseConfigured) {
        throw new Error("Firebase chưa được cấu hình!");
      }

      // Ensure recaptcha container exists in DOM
      if (!document.getElementById("recaptcha-container-banner")) {
        const div = document.createElement("div");
        div.id = "recaptcha-container-banner";
        document.body.appendChild(div);
      }

      toast.loading("Đang gửi mã xác thực qua SMS...", { id: "send-otp-banner" });
      // This sets window.confirmationResult — required for OTPModal to confirm later
      await sendFirebasePhoneOtp(phone, "recaptcha-container-banner");
      toast.dismiss("send-otp-banner");
      toast.success("Đã gửi mã OTP xác thực tới số điện thoại!");
      setIsModalOpen(true);
      setIsInputOpen(false);
    } catch (err: any) {
      toast.dismiss("send-otp-banner");
      const raw = (err?.code || err?.message || "").toLowerCase();
      let msg = "Không thể gửi mã OTP, vui lòng thử lại!";
      if (raw.includes("too-many-requests")) {
        msg = "Bạn đã gửi quá nhiều yêu cầu. Vui lòng chờ ít phút!";
      } else if (raw.includes("invalid-phone-number")) {
        msg = "Số điện thoại không hợp lệ, vui lòng kiểm tra lại!";
      } else if (raw.includes("billing-not-enabled")) {
        msg = "Hệ thống SMS tạm thời gián đoạn, vui lòng thử lại sau!";
      } else if (err?.message) {
        msg = err.message;
      }
      toast.error(msg);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {/* Hidden recaptcha container for Firebase phone auth */}
      <div id="recaptcha-container-banner" style={{ display: "none" }} />

      <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-900 text-xs sm:text-sm">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              Tài khoản Google của bạn chưa liên kết số điện thoại. Vui lòng xác thực số điện thoại để đủ điều kiện đăng tin và bảo vệ tài khoản.
            </span>
          </div>

          {!isInputOpen ? (
            <button
              onClick={() => setIsInputOpen(true)}
              className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Xác thực ngay</span>
            </button>
          ) : (
            <form onSubmit={handleSendOtp} className="flex items-center gap-2">
              <input
                type="tel"
                placeholder="Nhập số điện thoại"
                value={phoneNumberInput}
                onChange={(e) => setPhoneNumberInput(e.target.value)}
                className="bg-white border border-amber-300 rounded-lg px-2.5 py-1 text-xs outline-none focus:border-amber-600 text-slate-900 font-medium"
                autoFocus
              />
              <button
                type="submit"
                disabled={isSending}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3 py-1 rounded-lg transition-colors cursor-pointer"
              >
                {isSending ? "Đang gửi..." : "Gửi OTP"}
              </button>
              <button
                type="button"
                onClick={() => setIsInputOpen(false)}
                className="text-xs text-amber-700 underline hover:text-amber-900"
              >
                Hủy
              </button>
            </form>
          )}
        </div>
      </div>

      <OTPModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        phoneNumber={phoneNumberInput}
        onSuccess={() => {
          setIsModalOpen(false);
          toast.success("Xác thực số điện thoại thành công! Bạn có thể đăng tin ngay bây giờ.");
        }}
      />
    </>
  );
}
