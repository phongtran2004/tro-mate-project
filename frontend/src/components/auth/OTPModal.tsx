"use client";

import React, { useState, useRef } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "sonner";

interface OTPModalProps {
  isOpen: boolean;
  onClose: () => void;
  phoneNumber?: string;
  onSuccess: () => void;
}

export function OTPModal({ isOpen, onClose, phoneNumber = "0336329220", onSuccess }: OTPModalProps) {
  const [digits, setDigits] = useState<string[]>(["4", "9", "0", "5", "1", "0"]);
  const [countdown, setCountdown] = useState(23);
  const [isVerifying, setIsVerifying] = useState(false);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const newDigits = [...digits];
    newDigits[index] = val.slice(-1);
    setDigits(newDigits);

    // auto advance
    if (val && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handleVerify = () => {
    setIsVerifying(true);
    setTimeout(() => {
      setIsVerifying(false);
      toast.success("Xác thực số điện thoại thành công!");
      onSuccess();
      onClose();
    }, 500);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="md">
      <div className="text-center py-2">
        <h3 className="text-xl font-bold text-slate-900 mb-2">Xác thực số điện thoại</h3>
        <p className="text-xs text-slate-600 mb-6 leading-relaxed">
          Chúng tôi đã gửi mã xác thực gồm 6 chữ số tới số điện thoại{" "}
          <strong className="text-slate-900">{phoneNumber}</strong> qua tài khoản{" "}
          <strong className="text-blue-600">Zalo</strong> hoặc <strong>SMS</strong>
        </p>

        {/* 6 Digit inputs */}
        <div className="flex justify-center items-center gap-2 mb-6">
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
              className="w-10 h-12 text-center text-lg font-bold rounded-lg border border-slate-300 bg-white focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none transition-colors shadow-xs"
            />
          ))}
        </div>

        <p className="text-xs text-slate-500 mb-1">Mã có hiệu lực trong 5 phút</p>
        <p className="text-xs text-slate-500 mb-6">
          Gửi lại mã sau <span className="font-semibold text-slate-800">00:{countdown.toString().padStart(2, "0")}</span>
        </p>

        <Button
          onClick={handleVerify}
          variant="primary"
          size="lg"
          className="w-full bg-[#e03c31] hover:bg-[#c82b21] rounded-lg py-2.5 text-sm font-bold"
          isLoading={isVerifying}
        >
          Xác thực ngay
        </Button>
      </div>
    </Modal>
  );
}

