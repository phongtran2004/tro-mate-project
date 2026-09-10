"use client";

import React, { useState, useRef, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { X, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  useRegisterMutation,
  useSendRegisterOtpMutation,
  useVerifyAndAddPhoneMutation,
} from "@/store/api/authApi";
import {
  isFirebaseConfigured,
  sendFirebasePhoneOtp,
  confirmFirebasePhoneOtp,
} from "@/lib/firebase";

interface RegistrationData {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
}

interface OTPModalProps {
  isOpen: boolean;
  onClose: () => void;
  phoneNumber?: string;
  registrationData?: RegistrationData;
  onSuccess: () => void;
}

export function OTPModal({
  isOpen,
  onClose,
  phoneNumber = "0336329220",
  registrationData,
  onSuccess,
}: OTPModalProps) {
  const { login: setAuthSession } = useAuth();
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [countdown, setCountdown] = useState(60);
  const [otpError, setOtpError] = useState<string | null>(null);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const [registerMutation, { isLoading: isRegistering }] = useRegisterMutation();
  const [sendRegisterOtpMutation, { isLoading: isResending }] = useSendRegisterOtpMutation();
  const [verifyAndAddPhoneMutation, { isLoading: isVerifyingPhone }] =
    useVerifyAndAddPhoneMutation();

  const isVerifying = isRegistering || isVerifyingPhone;

  // Reset and countdown on open
  useEffect(() => {
    if (!isOpen) {
      setDigits(["", "", "", "", "", ""]);
      setCountdown(60);
      setOtpError(null);
      return;
    }

    // Auto-focus first input
    const focusTimer = setTimeout(() => {
      inputsRef.current[0]?.focus();
    }, 100);

    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      clearTimeout(focusTimer);
      clearInterval(timer);
    };
  }, [isOpen]);

  const handleChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    if (otpError) setOtpError(null);

    const newDigits = [...digits];
    newDigits[index] = val.slice(-1);
    setDigits(newDigits);

    // Auto advance to next input
    if (val && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (otpError) setOtpError(null);
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (otpError) setOtpError(null);
    const pasteData = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(pasteData)) {
      const pastedDigits = pasteData.split("");
      setDigits(pastedDigits);
      inputsRef.current[5]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || isResending) return;
    setOtpError(null);
    try {
      if (phoneNumber) {
        // Ensure recaptcha container exists for Firebase invisible reCAPTCHA
        if (!document.getElementById("recaptcha-container")) {
          const div = document.createElement("div");
          div.id = "recaptcha-container";
          document.body.appendChild(div);
        }
        // Clear any stale verifier so a fresh one is created
        if (window.recaptchaVerifier) {
          window.recaptchaVerifier.clear();
          window.recaptchaVerifier = undefined;
        }
        toast.loading("Đang gửi lại mã xác thực qua tin nhắn SMS...", { id: "resend-otp" });
        await sendFirebasePhoneOtp(phoneNumber);
        toast.dismiss("resend-otp");
        toast.success("Đã gửi lại mã xác thực OTP qua tin nhắn SMS!");
      }
      setCountdown(60);
    } catch (err: any) {
      toast.dismiss("resend-otp");
      const raw = (err?.code || err?.message || "").toLowerCase();
      let msg = "Không thể gửi lại mã xác thực SMS, vui lòng thử lại!";
      if (raw.includes("too-many-requests")) {
        msg = "Bạn đã gửi yêu cầu quá nhiều lần. Vui lòng đợi ít phút!";
      } else if (raw.includes("billing-not-enabled")) {
        msg = "Hệ thống SMS tạm thời gián đoạn, vui lòng thử lại sau!";
      }
      setOtpError(msg);
      toast.error(msg);
    }
  };

  const handleVerify = async () => {
    const otp = digits.join("");
    if (otp.length !== 6) {
      setOtpError("Vui lòng nhập đầy đủ 6 chữ số mã OTP!");
      return;
    }

    setOtpError(null);

    try {
      // 1. Strict real verification with Firebase Phone Auth
      toast.loading("Đang xác thực mã OTP...", { id: "confirm-otp" });
      const fbResult = await confirmFirebasePhoneOtp(otp);
      toast.dismiss("confirm-otp");

      const firebaseToken = fbResult.idToken;

      if (registrationData) {
        // Complete registration with verified Firebase token
        const res = await registerMutation({
          ...registrationData,
          otp,
          firebaseIdToken: firebaseToken,
        }).unwrap();

        if (res?.data) {
          setAuthSession(
            res.data.user,
            res.data.accessToken,
            res.data.refreshToken
          );
          toast.success(
            `Đăng ký thành công! Chào mừng ${res.data.user.fullName} đến với Trọ Mate.`
          );
          onSuccess();
          onClose();
        }
      } else {
        // Add phone verification to account (pass Firebase token for verification)
        const res = await verifyAndAddPhoneMutation({
          phoneNumber,
          otp,
          firebaseIdToken: firebaseToken,
        }).unwrap();

        toast.success(res?.message || "Xác thực số điện thoại thành công!");
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      toast.dismiss("confirm-otp");
      const raw = (err?.code || err?.message || "").toLowerCase();
      let friendlyMsg = "Mã xác thực không hợp lệ, vui lòng kiểm tra lại!";

      if (raw.includes("invalid-verification-code")) {
        friendlyMsg = "Mã xác thực không chính xác. Vui lòng kiểm tra lại tin nhắn SMS!";
      } else if (raw.includes("code-expired") || raw.includes("session-expired")) {
        friendlyMsg = "Mã xác thực đã hết hạn. Vui lòng bấm 'Gửi lại mã'!";
      } else if (raw.includes("too-many-requests")) {
        friendlyMsg = "Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút!";
      } else if (err?.data?.message) {
        friendlyMsg = err.data.message;
      }

      setOtpError(friendlyMsg);
      // Auto focus first input on wrong code
      inputsRef.current[0]?.focus();
    }
  };

  const isFormComplete = digits.every((d) => d.length === 1);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      hideHeader={true}
      className="p-0 overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-2xl max-w-[480px]"
    >
      {/* Hidden reCAPTCHA container for Firebase (in case modal is shown outside AuthModal) */}
      <div id="recaptcha-container" style={{ display: "none" }} />
      {/* Top Black Header Bar - Matches User Design */}
      <div className="bg-[#181a20] px-6 py-4 flex items-center justify-between text-white select-none">
        <h3 className="text-base sm:text-lg font-bold tracking-tight">
          Xác thực số điện thoại
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="text-white/80 hover:text-white p-1 rounded-md transition-colors cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body Content */}
      <div className="px-6 sm:px-8 py-6 bg-white">
        <p className="text-xs sm:text-sm text-slate-700 text-center leading-relaxed mb-5">
          Chúng tôi đã gửi mã xác thực gồm 6 chữ số tới số điện thoại{" "}
          <strong className="text-slate-900 font-bold">{phoneNumber}</strong> qua tin nhắn{" "}
          <strong className="text-slate-900 font-bold">SMS</strong>
        </p>

        {/* 6 Rounded Digit Input Boxes */}
        <div className="flex justify-center items-center gap-2 sm:gap-2.5 mb-2">
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputsRef.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              className={`w-11 h-13 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-bold rounded-xl border outline-none transition-all shadow-xs text-slate-900 ${
                otpError
                  ? "border-red-400 bg-red-50/20 focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  : "border-slate-300 bg-white focus:border-[#d31313] focus:ring-2 focus:ring-red-100"
              }`}
            />
          ))}
        </div>

        {/* Inline Error Notice */}
        {otpError && (
          <div className="flex items-center justify-center gap-1.5 text-xs text-red-600 font-semibold my-2.5 bg-red-50 py-2 px-3 rounded-xl border border-red-200 animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{otpError}</span>
          </div>
        )}

        {/* Validity & Countdown Info */}
        <p className="text-xs text-slate-500 text-center mt-3 mb-1">
          Mã có hiệu lực trong 5 phút
        </p>
        <p className="text-xs text-slate-700 text-center mb-6">
          {countdown > 0 ? (
            <>
              Gửi lại mã sau{" "}
              <span className="font-semibold text-slate-900 font-mono">
                00:{countdown.toString().padStart(2, "0")}
              </span>
            </>
          ) : (
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isResending}
              className="text-[#d31313] font-bold underline hover:text-[#b50f0f] cursor-pointer"
            >
              {isResending ? "Đang gửi lại..." : "Gửi lại mã qua tin nhắn SMS"}
            </button>
          )}
        </p>

        {/* Bottom-Right "Xác thực" Pill Button */}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={handleVerify}
            disabled={!isFormComplete || isVerifying}
            className={`rounded-full px-8 py-2.5 text-sm sm:text-base font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 ${
              isFormComplete && !isVerifying
                ? "bg-[#d31313] hover:bg-[#b50f0f] text-white shadow-red-200 active:scale-95"
                : "bg-slate-200 text-slate-400 cursor-not-allowed"
            }`}
          >
            {isVerifying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              "Xác thực"
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
