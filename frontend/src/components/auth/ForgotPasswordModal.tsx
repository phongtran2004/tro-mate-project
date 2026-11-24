"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, Lock, Phone } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  confirmFirebasePhoneOtp,
  getFriendlyAuthErrorMessage,
  sendFirebasePhoneOtp,
} from "@/lib/firebase";
import {
  useResetPasswordMutation,
  useSendForgotPasswordOtpMutation,
} from "@/store/api/authApi";

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Số điện thoại người dùng đã gõ ở form đăng nhập (nếu có) để khỏi nhập lại. */
  initialPhone?: string;
  /** Gọi sau khi đặt lại thành công, kèm số điện thoại để điền sẵn vào form đăng nhập. */
  onSuccess: (phoneNumber: string) => void;
}

const PHONE_PATTERN = /^(0[35789])[0-9]{8}$/;
const RESEND_SECONDS = 60;
const INPUT_CLASS =
  "w-full pl-10 pr-10 py-3 text-sm font-medium bg-white border border-slate-300 rounded-xl focus:border-[#e03c31] focus:ring-1 focus:ring-red-100 outline-none transition-all placeholder:text-slate-400 text-slate-900";

function apiErrorMessage(err: unknown): string {
  const message = (err as { data?: { message?: string | string[] } })?.data?.message;
  if (Array.isArray(message)) return message[0];
  if (typeof message === "string") return message;
  return getFriendlyAuthErrorMessage(err);
}

/**
 * Quên mật khẩu trong hai bước: nhập số điện thoại để nhận mã OTP, rồi nhập mã cùng mật khẩu mới.
 * Mã OTP được gửi qua cùng kênh SMS với lúc đăng ký.
 */
export function ForgotPasswordModal({
  isOpen,
  onClose,
  initialPhone = "",
  onSuccess,
}: ForgotPasswordModalProps) {
  const [step, setStep] = useState<"PHONE" | "RESET">("PHONE");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [usesFirebase, setUsesFirebase] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [sendForgotOtp] = useSendForgotPasswordOtpMutation();
  const [resetPassword] = useResetPasswordMutation();

  useEffect(() => {
    if (!isOpen) return;
    setStep("PHONE");
    setPhone(PHONE_PATTERN.test(initialPhone.trim()) ? initialPhone.trim() : "");
    setOtp("");
    setNewPassword("");
    setShowPassword(false);
    setUsesFirebase(false);
    setCountdown(0);
    setError(null);
  }, [isOpen, initialPhone]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const requestOtp = async () => {
    const phoneNumber = phone.trim();
    if (!PHONE_PATTERN.test(phoneNumber)) {
      setError("Số điện thoại không đúng định dạng di động Việt Nam (10 số).");
      return;
    }
    setError(null);
    setIsSending(true);
    try {
      // 1. Máy chủ kiểm tra số điện thoại có tài khoản trước, để không gửi SMS cho số lạ
      const response = await sendForgotOtp({ phoneNumber }).unwrap();
      const devCode = response?.data?.debugOtp;

      // 2. Gửi SMS thật qua Firebase; môi trường thử nghiệm không có Firebase thì dùng mã của máy chủ
      try {
        await sendFirebasePhoneOtp(phoneNumber);
        setUsesFirebase(true);
      } catch (firebaseError) {
        if (!devCode) throw firebaseError;
        setUsesFirebase(false);
        toast.info(`Môi trường thử nghiệm: mã xác thực là ${devCode}`);
      }

      setStep("RESET");
      setCountdown(RESEND_SECONDS);
      toast.success("Mã xác thực đã được gửi về số điện thoại của bạn.");
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setIsSending(false);
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(otp)) {
      setError("Vui lòng nhập đủ 6 chữ số của mã xác thực.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Mật khẩu mới phải có tối thiểu 8 ký tự.");
      return;
    }
    setError(null);
    setIsResetting(true);
    try {
      let firebaseIdToken: string | undefined;
      if (usesFirebase) {
        firebaseIdToken = (await confirmFirebasePhoneOtp(otp)).idToken;
      }
      await resetPassword({
        phoneNumber: phone.trim(),
        otp,
        newPassword,
        firebaseIdToken,
      }).unwrap();
      toast.success("Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.");
      onSuccess(phone.trim());
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Quên mật khẩu" maxWidth="md">
      {step === "PHONE" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void requestOtp();
          }}
          className="space-y-4"
        >
          <p className="text-sm leading-6 text-slate-600">
            Nhập số điện thoại đã đăng ký. Trọ Mate sẽ gửi mã xác thực qua tin nhắn SMS để bạn đặt
            mật khẩu mới.
          </p>
          <div className="relative">
            <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="tel"
              inputMode="numeric"
              autoFocus
              aria-label="Số điện thoại"
              placeholder="Số điện thoại (10 số)"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              className={INPUT_CLASS}
            />
          </div>
          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full bg-[#e03c31] font-bold" isLoading={isSending}>
            Gửi mã xác thực
          </Button>
        </form>
      ) : (
        <form onSubmit={submitReset} className="space-y-4">
          <p className="text-sm leading-6 text-slate-600">
            Nhập mã gồm 6 chữ số vừa gửi tới <strong className="text-slate-900">{phone}</strong> và
            mật khẩu mới của bạn.
          </p>
          <div className="relative">
            <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              aria-label="Mã xác thực"
              placeholder="Mã xác thực (6 số)"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className={`${INPUT_CLASS} tracking-[0.3em]`}
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-label="Mật khẩu mới"
              placeholder="Mật khẩu mới (tối thiểu 8 ký tự)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={INPUT_CLASS}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full bg-[#e03c31] font-bold" isLoading={isResetting}>
            Đặt lại mật khẩu
          </Button>
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setStep("PHONE");
                setError(null);
              }}
              className="cursor-pointer font-semibold text-slate-600 underline hover:text-slate-900"
            >
              Đổi số điện thoại
            </button>
            <button
              type="button"
              disabled={countdown > 0 || isSending}
              onClick={() => void requestOtp()}
              className="cursor-pointer font-semibold text-[#e03c31] disabled:cursor-not-allowed disabled:text-slate-400"
            >
              {countdown > 0 ? `Gửi lại mã sau ${countdown} giây` : "Gửi lại mã"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
