"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Smartphone,
  ShieldCheck,
  RotateCcw,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import {
  useSendAddPhoneOtpMutation,
  useVerifyAndAddPhoneMutation,
  useSendChangePhoneOtpMutation,
  useChangePhoneMutation,
} from "@/store/api/authApi";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  confirmFirebasePhoneOtp,
  getFriendlyAuthErrorMessage,
  sendFirebasePhoneOtp,
} from "@/lib/firebase";

interface PhoneVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "ADD" | "CHANGE";
  currentPhone?: string | null;
  onSuccess?: (newPhone: string) => void;
}

export const PhoneVerificationModal: React.FC<PhoneVerificationModalProps> = ({
  isOpen,
  onClose,
  mode,
  currentPhone,
  onSuccess,
}) => {
  const { updateProfile } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"PHONE" | "OTP">("PHONE");
  const [countdown, setCountdown] = useState(60);
  const [isCounting, setIsCounting] = useState(false);
  // true: mã được gửi qua Firebase Phone Auth (kênh SMS chính); false: dùng mã do máy chủ phát
  const [usesFirebase, setUsesFirebase] = useState(false);
  // Mutations
  const [sendAddOtp, { isLoading: isSendingAddOtp }] = useSendAddPhoneOtpMutation();
  const [verifyAdd, { isLoading: isVerifyingAdd }] = useVerifyAndAddPhoneMutation();
  const [sendChangeOtp, { isLoading: isSendingChangeOtp }] = useSendChangePhoneOtpMutation();
  const [verifyChange, { isLoading: isVerifyingChange }] = useChangePhoneMutation();

  const isSendingOtp = isSendingAddOtp || isSendingChangeOtp;
  const isVerifying = isVerifyingAdd || isVerifyingChange;

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setPhoneNumber("");
      setOtp("");
      setStep("PHONE");
      setCountdown(60);
      setIsCounting(false);
    }
  }, [isOpen]);

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isCounting && countdown > 0) {
      timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    } else if (countdown === 0) {
      setIsCounting(false);
    }
    return () => clearTimeout(timer);
  }, [isCounting, countdown]);

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const cleanPhone = phoneNumber.trim().replace(/\s+/g, "");
    if (!cleanPhone) {
      toast.error("Vui lòng nhập số điện thoại");
      return;
    }

    if (!/(84|0[3|5|7|8|9])+([0-9]{8})\b/.test(cleanPhone)) {
      toast.error("Số điện thoại không đúng định dạng số di động Việt Nam");
      return;
    }

    if (mode === "CHANGE" && currentPhone && cleanPhone === currentPhone.trim()) {
      toast.error("Số điện thoại mới phải khác số điện thoại hiện tại");
      return;
    }

    try {
      // 1. Máy chủ kiểm tra số điện thoại (định dạng, chưa thuộc tài khoản khác) trước khi gửi SMS
      const res: any =
        mode === "ADD"
          ? await sendAddOtp({ phoneNumber: cleanPhone }).unwrap()
          : await sendChangeOtp({ phoneNumber: cleanPhone }).unwrap();
      const devCode: string | undefined = res?.data?.debugOtp;

      // 2. Gửi SMS thật qua Firebase; môi trường thử nghiệm không có Firebase thì dùng mã của máy chủ
      try {
        await sendFirebasePhoneOtp(cleanPhone);
        setUsesFirebase(true);
      } catch (firebaseError) {
        if (!devCode) throw firebaseError;
        setUsesFirebase(false);
        toast.info(`Môi trường thử nghiệm: mã xác thực là ${devCode}`);
      }

      toast.success(`Mã OTP xác thực đã được gửi tới số ${cleanPhone}`);
      setOtp("");
      setStep("OTP");
      setCountdown(60);
      setIsCounting(true);
    } catch (err: any) {
      toast.error(getFriendlyAuthErrorMessage(err));
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phoneNumber.trim().replace(/\s+/g, "");
    const cleanOtp = otp.trim();

    if (!cleanOtp || cleanOtp.length < 4) {
      toast.error("Vui lòng nhập đúng mã OTP gồm 6 chữ số");
      return;
    }

    try {
      // Mã gửi qua Firebase: đổi mã lấy ID token để máy chủ kiểm chữ ký và đúng số điện thoại
      const firebaseIdToken = usesFirebase
        ? (await confirmFirebasePhoneOtp(cleanOtp)).idToken
        : undefined;

      if (mode === "ADD") {
        const res = await verifyAdd({
          phoneNumber: cleanPhone,
          otp: cleanOtp,
          firebaseIdToken,
        }).unwrap();
        toast.success(res?.message || "Xác thực số điện thoại thành công!");
      } else {
        const res = await verifyChange({
          newPhoneNumber: cleanPhone,
          otp: cleanOtp,
          firebaseIdToken,
        }).unwrap();
        toast.success(res?.message || "Cập nhật số điện thoại mới thành công!");
      }

      // Cập nhật profile tức thì trong context
      updateProfile({
        phoneNumber: cleanPhone,
        phoneVerified: true,
        isPhoneVerified: true,
        hasVerifiedPhone: true,
      });

      onSuccess?.(cleanPhone);
      onClose();
    } catch (err: any) {
      toast.error(getFriendlyAuthErrorMessage(err));
    }
  };

  const title =
    mode === "ADD"
      ? "Liên kết & Xác thực số điện thoại"
      : "Thay đổi số điện thoại chính";

  const description =
    mode === "ADD"
      ? "Xác thực số điện thoại qua OTP để kích hoạt huy hiệu ĐÃ XÁC THỰC và bảo mật tài khoản"
      : `Số điện thoại hiện tại: ${currentPhone || "Chưa có"}. Vui lòng nhập số mới để nhận mã xác thực`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} description={description}>
      {step === "PHONE" ? (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Xác thực số điện thoại qua OTP
              </p>
              <p className="text-[11px] text-blue-700/90 mt-0.5">
                Nhập số điện thoại để nhận mã xác thực OTP gồm 6 chữ số và kích hoạt tài khoản.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {mode === "ADD" ? "Số điện thoại cần liên kết *" : "Số điện thoại mới *"}
            </label>
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="VD: 0358102981"
              required
              autoFocus
              className="w-full text-sm font-semibold px-3 py-2.5 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSendingOtp}
              className="bg-[#e03c31] hover:bg-[#c82b21] font-bold text-xs"
            >
              {isSendingOtp ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Đang tạo mã OTP...
                </>
              ) : (
                "Tiếp tục nhận mã OTP"
              )}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Nhập mã xác thực gửi tới: {phoneNumber}</p>
              <p className="text-[11px] text-emerald-700/90 mt-0.5">
                Vui lòng nhập 6 chữ số OTP để hoàn tất xác thực số điện thoại.
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">Mã xác thực OTP (6 chữ số) *</label>
              <button
                type="button"
                onClick={() => setStep("PHONE")}
                className="text-[11px] text-[#e03c31] font-semibold hover:underline"
              >
                Đổi số điện thoại khác
              </button>
            </div>
            <input
              type="text"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="------"
              required
              autoFocus
              className="w-full text-center tracking-[0.3em] font-mono font-bold text-lg px-3 py-2.5 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span>Chưa nhận được mã?</span>
            {isCounting ? (
              <span className="font-medium text-slate-400">Gửi lại sau ({countdown}s)</span>
            ) : (
              <button
                type="button"
                onClick={() => handleSendOtp()}
                disabled={isSendingOtp}
                className="text-[#e03c31] font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Gửi lại mã OTP
              </button>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setStep("PHONE")}
            >
              Quay lại
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isVerifying}
              className="bg-[#e03c31] hover:bg-[#c82b21] font-bold text-xs"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Đang xác thực...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Xác nhận hoàn tất
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
