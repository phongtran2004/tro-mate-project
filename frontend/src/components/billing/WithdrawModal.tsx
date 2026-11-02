"use client";

import React, { useState, useEffect } from "react";
import {
  Building2,
  CreditCard,
  Wallet,
  Copy,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ExternalLink,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { formatCurrency } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useInvoice } from "@/context/InvoiceContext";
import {
  useCreateWithdrawalMutation,
  useLookupBankAccountMutation,
  useGetWalletMeQuery,
  WithdrawalResponse,
} from "@/store/api/billingApi";

interface WithdrawModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const POPULAR_BANKS = [
  { code: "MB", name: "MB Bank", fullName: "Ngân hàng TMCP Quân Đội" },
  { code: "VCB", name: "Vietcombank", fullName: "Ngoại thương Việt Nam" },
  { code: "TCB", name: "Techcombank", fullName: "Kỹ thương Việt Nam" },
  { code: "ICB", name: "VietinBank", fullName: "Công Thương Việt Nam" },
  { code: "CTG", name: "VietinBank", fullName: "Công Thương Việt Nam" },
  { code: "BIDV", name: "BIDV", fullName: "Đầu tư & Phát triển Việt Nam" },
  { code: "ACB", name: "ACB", fullName: "Ngân hàng TMCP Á Châu" },
  { code: "VPB", name: "VPBank", fullName: "Việt Nam Thịnh Vượng" },
  { code: "TPB", name: "TPBank", fullName: "Tiên Phong Bank" },
  { code: "STB", name: "Sacombank", fullName: "Sài Gòn Thương Tín" },
  { code: "AGR", name: "Agribank", fullName: "Nông nghiệp & PTNT Việt Nam" },
  { code: "HDB", name: "HDBank", fullName: "Phát triển TP.HCM" },
  { code: "OCB", name: "OCB", fullName: "Phương Đông" },
  { code: "SHB", name: "SHB", fullName: "Sài Gòn - Hà Nội" },
  { code: "VIB", name: "VIB", fullName: "Quốc tế Việt Nam" },
  { code: "MSB", name: "MSB", fullName: "Hàng Hải Việt Nam" },
  { code: "LPB", name: "LPBank", fullName: "Lộc Phát Việt Nam" },
  { code: "SEAB", name: "SeABank", fullName: "Đông Nam Á" },
  { code: "NAB", name: "Nam A Bank", fullName: "Nam Á" },
  { code: "SCB", name: "SCB", fullName: "Sài Gòn" },
  { code: "BAB", name: "Bac A Bank", fullName: "Bắc Á" },
  { code: "BVB", name: "BVBank", fullName: "Bản Việt" },
  { code: "VAB", name: "VietABank", fullName: "Việt Á" },
  { code: "KLB", name: "KienlongBank", fullName: "Kiên Long" },
  { code: "ABB", name: "ABBANK", fullName: "An Bình" },
  { code: "VIETBANK", name: "VietBank", fullName: "Việt Nam Thương Tín" },
  { code: "PVCB", name: "PVcomBank", fullName: "Đại Chúng Việt Nam" },
  { code: "PGB", name: "PGBank", fullName: "Thịnh vượng và Phát triển" },
  { code: "BAOVIET", name: "BaoViet Bank", fullName: "Bảo Việt" },
  { code: "SAIGONBANK", name: "Saigonbank", fullName: "Sài Gòn Công Thương" },
  { code: "COOPBANK", name: "Co-opBank", fullName: "Hợp tác xã Việt Nam" },
  { code: "SHINHAN", name: "Shinhan Bank", fullName: "Shinhan Việt Nam" },
  { code: "WOORI", name: "Woori Bank", fullName: "Woori Việt Nam" },
  { code: "TIMO", name: "Timo", fullName: "Ngân hàng số Timo" },
  { code: "CAKE", name: "CAKE", fullName: "Ngân hàng số Cake by VPBank" },
  { code: "UBANK", name: "Ubank", fullName: "Ngân hàng số Ubank by VPBank" },
];

const PRESET_AMOUNTS = [50000, 100000, 200000, 500000, 1000000];

export function WithdrawModal({ isOpen, onClose }: WithdrawModalProps) {
  const { user, refreshWallet } = useAuth();
  const { bankConfig } = useInvoice();
  const { data: walletData, refetch: refetchWallet } = useGetWalletMeQuery(undefined, {
    skip: !isOpen,
  });

  const [createWithdrawal, { isLoading: isSubmitting }] = useCreateWithdrawalMutation();
  const [lookupBankAccount, { isLoading: isLookingUp }] = useLookupBankAccountMutation();

  const walletBalance = walletData?.balance ?? 0;

  // Registered bank account info (strictly from authenticated user profile in DB)
  const registeredBankCode = user?.bankCode || "MB";
  const registeredBankName =
    user?.bankName ||
    POPULAR_BANKS.find((b) => b.code === registeredBankCode)?.name ||
    registeredBankCode;
  const registeredAccountNumber = (user?.bankAccountNumber || "").trim();
  const registeredAccountHolder = (user?.bankAccountHolder || "").trim();

  const hasRegisteredBank = Boolean(
    registeredAccountNumber.length >= 6 && registeredAccountHolder.length >= 2
  );

  // Form states
  const [bankCode, setBankCode] = useState(registeredBankCode);
  const [accountNumber, setAccountNumber] = useState(registeredAccountNumber);
  const [accountHolderName, setAccountHolderName] = useState(registeredAccountHolder);
  const [isAccountVerified, setIsAccountVerified] = useState(hasRegisteredBank);
  const [amount, setAmount] = useState<number>(0);
  const [customAmountStr, setCustomAmountStr] = useState<string>("");

  // Result state
  const [step, setStep] = useState<"FORM" | "SUCCESS">("FORM");
  const [receiptData, setReceiptData] = useState<WithdrawalResponse | null>(null);

  // Sync registered bank account from user/context strictly when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep("FORM");
      setReceiptData(null);
      refetchWallet();

      if (hasRegisteredBank) {
        setBankCode(registeredBankCode);
        setAccountNumber(registeredAccountNumber);
        setAccountHolderName(registeredAccountHolder);
        setIsAccountVerified(true);
      } else {
        setAccountNumber("");
        setAccountHolderName("");
        setIsAccountVerified(false);
      }

      // Auto suggest 50k or available balance
      const currentBal = walletData?.balance ?? 0;
      if (currentBal >= 50000) {
        setAmount(50000);
        setCustomAmountStr("50000");
      } else if (currentBal >= 10000) {
        setAmount(10000);
        setCustomAmountStr("10000");
      } else {
        setAmount(0);
        setCustomAmountStr("");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const selectedBank = POPULAR_BANKS.find((b) => b.code === bankCode) || POPULAR_BANKS[0];

  const handleSelectPreset = (val: number) => {
    const clamped = Math.min(val, walletBalance);
    setAmount(clamped);
    setCustomAmountStr(clamped.toString());
  };

  const handleWithdrawAll = () => {
    setAmount(walletBalance);
    setCustomAmountStr(walletBalance.toString());
  };

  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/\D/g, "");
    setCustomAmountStr(rawVal);
    setAmount(rawVal ? Number(rawVal) : 0);
  };

  const copyToClipboard = (text: string, label: string) => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}`);
    }
  };

  const isInsufficient = amount > walletBalance;
  const isBelowMin = amount < 10000;

  const isFormValid =
    hasRegisteredBank &&
    !isInsufficient &&
    !isBelowMin &&
    amount > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasRegisteredBank) {
      toast.error("Vui lòng đăng ký tài khoản ngân hàng trong Cài đặt trước khi thực hiện rút tiền!");
      return;
    }
    if (!isFormValid || isSubmitting) return;

    try {
      const res = await createWithdrawal({
        amount,
        bankCode: registeredBankCode,
        bankName: registeredBankName,
        accountNumber: registeredAccountNumber,
        accountHolderName: registeredAccountHolder,
      }).unwrap();

      // Remember successful bank account for next withdrawals (like real banking apps)
      try {
        localStorage.setItem(
          "tromate_saved_bank_account",
          JSON.stringify({
            bankCode: registeredBankCode,
            accountNumber: registeredAccountNumber,
            accountHolderName: registeredAccountHolder,
          })
        );
      } catch {
        // ignore
      }

      setReceiptData(res);
      setStep("SUCCESS");

      try {
        confetti({
          particleCount: 60,
          spread: 70,
          origin: { y: 0.65 },
          colors: ["#10b981", "#3b82f6", "#f59e0b", "#e03c31"],
        });
      } catch {
        // ignore
      }

      toast.success(`Đã rút ${formatCurrency(amount)} về tài khoản ${registeredBankName} thành công!`);

      // Cập nhật số dư ví ngầm sau khi đã chuyển sang màn hình SUCCESS
      refreshWallet();
      refetchWallet();
    } catch (err: any) {
      const errMsg = err?.data?.message || err?.message || "Có lỗi xảy ra khi thực hiện rút tiền";
      toast.error(errMsg);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="xl"
      title={
        <div className="flex items-center gap-2 text-slate-900 text-lg">
          <Wallet className="w-5 h-5 text-[#e03c31]" />
          <span>
            {step === "FORM"
              ? "Rút tiền về tài khoản ngân hàng"
              : "Chi tiết giao dịch"}
          </span>
        </div>
      }
      description={
        step === "FORM"
          ? "Chuyển tiền nhanh 24/7 qua cổng liên ngân hàng Napas & PayOS"
          : undefined
      }
    >
      {/* BƯỚC 1: BIỂU MẪU RÚT TIỀN */}
      {step === "FORM" ? (
        <form onSubmit={handleSubmit} className="space-y-3 py-0.5">
          {/* 1. Chọn mức tiền muốn rút */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-700">
                Chọn mức tiền muốn rút:
              </label>
              <span className="text-xs text-slate-500">
                Số dư: <strong className="text-slate-900">{formatCurrency(walletBalance)}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRESET_AMOUNTS.map((amt) => {
                const isSelected = amount === amt;
                const isAvailable = amt <= walletBalance;
                return (
                  <button
                    key={amt}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => handleSelectPreset(amt)}
                    className={`py-2 px-2 text-xs sm:text-sm font-bold rounded-lg border transition-colors cursor-pointer text-center ${
                      isSelected
                        ? "border-[#e03c31] bg-red-50 text-[#e03c31]"
                        : isAvailable
                        ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        : "border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed"
                    }`}
                  >
                    {formatCurrency(amt)}
                  </button>
                );
              })}

              {/* Preset Tất cả */}
              <button
                type="button"
                disabled={walletBalance < 10000}
                onClick={handleWithdrawAll}
                className={`py-2 px-2 text-xs sm:text-sm font-bold rounded-lg border transition-colors cursor-pointer text-center ${
                  amount === walletBalance && walletBalance >= 10000
                    ? "border-[#e03c31] bg-red-50 text-[#e03c31]"
                    : walletBalance >= 10000
                    ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    : "border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed"
                }`}
              >
                Tất cả
              </button>
            </div>
          </div>

          {/* 2. Hoặc nhập số tiền khác */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1">
              Hoặc nhập số tiền khác:
            </label>
            <div className="relative">
              <input
                type="text"
                value={customAmountStr ? Number(customAmountStr).toLocaleString("vi-VN") : ""}
                onChange={handleCustomAmountChange}
                placeholder="Nhập số tiền muốn rút (tối thiểu 10.000 đ)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm sm:text-base font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:border-[#e03c31] focus:outline-none focus:ring-1 focus:ring-red-200 transition-colors"
              />
              <span className="absolute right-3.5 top-2.5 text-xs sm:text-sm font-bold text-slate-500">
                VNĐ
              </span>
            </div>

            {isInsufficient ? (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                Số tiền vượt quá số dư khả dụng ({formatCurrency(walletBalance)})
              </p>
            ) : isBelowMin && amount > 0 ? (
              <p className="text-xs text-amber-600 mt-1 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                Số tiền rút tối thiểu là 10.000 VNĐ
              </p>
            ) : (
              <p className="text-xs text-slate-500 mt-1 flex items-center justify-between">
                <span>Hạn mức từ 10.000 đ đến {formatCurrency(walletBalance)}.</span>
                <span className="text-emerald-600 font-semibold">Phí rút: 0 đ (Miễn phí)</span>
              </p>
            )}
          </div>

          {/* 3. Tài khoản ngân hàng nhận tiền */}
          {!hasRegisteredBank ? (
            <div className="p-4 bg-amber-50/90 rounded-xl border border-amber-200/90">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertCircle className="w-4 h-4 text-amber-700" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-xs sm:text-sm text-amber-950">
                    Chưa đăng ký tài khoản ngân hàng nhận tiền
                  </h4>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Theo quy định bảo mật hệ thống, <strong>chỉ tài khoản ngân hàng đã đăng ký</strong> mới có thể rút tiền. Vui lòng thiết lập thông tin ngân hàng thụ hưởng trước khi thực hiện giao dịch.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Tài khoản ngân hàng nhận tiền (Đã đăng ký)</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Đã xác thực
                </span>
              </div>

              <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3 shadow-2xs">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 truncate">{registeredBankName}</p>
                  <p className="text-sm font-mono font-bold text-slate-900 tracking-wider">
                    {registeredAccountNumber}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600 uppercase">
                    {registeredAccountHolder}
                  </p>
                </div>
                <Link
                  href="/quan-ly/tai-khoan"
                  onClick={onClose}
                  className="text-xs text-[#e03c31] font-semibold hover:underline shrink-0"
                  title="Thay đổi số tài khoản trong Cài đặt"
                >
                  Thay đổi
                </Link>
              </div>
            </div>
          )}

          {/* 4. Nút hành động chính */}
          <div className="pt-1">
            {!hasRegisteredBank ? (
              <Link
                href="/quan-ly/tai-khoan"
                onClick={onClose}
                className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-[#e03c31] hover:bg-[#c93228] text-white font-bold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Đi đến Cài đặt để đăng ký tài khoản ngân hàng</span>
                <ArrowRight className="w-4 h-4 ml-0.5" />
              </Link>
            ) : (
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full bg-[#e03c31] hover:bg-[#c93228] font-bold text-sm sm:text-base py-2.5 sm:py-3 cursor-pointer shadow-sm disabled:opacity-50"
                isLoading={isSubmitting}
                disabled={!isFormValid}
              >
                {isInsufficient
                  ? "Số dư ví không đủ"
                  : isBelowMin && amount > 0
                  ? "Số tiền rút tối thiểu 10.000 đ"
                  : `Xác nhận rút ${formatCurrency(amount)}`}
              </Button>
            )}
          </div>
        </form>
      ) : (
        /* BƯỚC 2: BIÊN LAI THÀNH CÔNG (ANIMATION SVG CHUẨN FINTECH NHƯ NẠP TIỀN) */
        <div className="py-2 flex flex-col items-center text-center space-y-4">
          <style>{`
            @keyframes circle-draw {
              from { stroke-dashoffset: 166; }
              to { stroke-dashoffset: 0; }
            }
            @keyframes check-draw {
              from { stroke-dashoffset: 48; }
              to { stroke-dashoffset: 0; }
            }
            .animate-circle {
              stroke-dasharray: 166;
              stroke-dashoffset: 166;
              animation: circle-draw 0.55s cubic-bezier(0.65, 0, 0.45, 1) forwards;
            }
            .animate-check {
              stroke-dasharray: 48;
              stroke-dashoffset: 48;
              animation: check-draw 0.35s 0.35s cubic-bezier(0.65, 0, 0.45, 1) forwards;
            }
          `}</style>

          {/* Animated SVG Checkmark Icon */}
          <div className="relative flex items-center justify-center pt-2">
            <svg className="w-20 h-20 sm:w-24 sm:h-24" viewBox="0 0 52 52">
              <circle
                className="stroke-emerald-100"
                cx="26"
                cy="26"
                r="24"
                fill="#ecfdf5"
                strokeWidth="2"
              />
              <circle
                className="stroke-emerald-500 animate-circle"
                cx="26"
                cy="26"
                r="24"
                fill="none"
                strokeWidth="3"
              />
              <path
                className="stroke-emerald-600 fill-none stroke-[3.5] [stroke-linecap:round] [stroke-linejoin:round] animate-check"
                d="M14 27l8 8 16-16"
              />
            </svg>
          </div>

          <div className="space-y-1">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              -{formatCurrency(receiptData?.amount || amount)}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              Đã chuyển khoản thành công đến tài khoản ngân hàng của bạn
            </p>
          </div>

          {/* Chi tiết biên lai giao dịch */}
          <div className="w-full bg-slate-50 rounded-xl border border-slate-200 p-4 text-xs space-y-2.5 text-left">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-medium">Mã giao dịch</span>
              <button
                type="button"
                onClick={() =>
                  copyToClipboard(receiptData?.referenceCode || "", "mã giao dịch")
                }
                className="hover:text-slate-900 flex items-center gap-1.5 font-mono font-bold text-slate-800 cursor-pointer"
                title="Sao chép"
              >
                {receiptData?.referenceCode || "..."}
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Ngân hàng nhận</span>
              <span className="font-semibold text-slate-800">
                {receiptData?.bankName || registeredBankName}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Số tài khoản</span>
              <span className="font-mono font-bold text-slate-900">
                {receiptData?.accountNumber || registeredAccountNumber}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Chủ tài khoản</span>
              <span className="font-bold text-slate-900 uppercase">
                {receiptData?.accountHolderName || registeredAccountHolder}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Phương thức</span>
              <span className="font-semibold text-slate-800">Chuyển nhanh Napas 24/7 (PayOS Payout)</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Thời gian giao dịch</span>
              <span className="font-medium text-slate-700">
                {new Date().toLocaleString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200/80">
              <span className="text-slate-500 font-medium">Số dư ví sau giao dịch</span>
              <span className="font-bold text-sm text-[#e03c31]">
                {formatCurrency(
                  receiptData?.newBalance ?? Math.max(0, walletBalance - (receiptData?.amount || amount))
                )}
              </span>
            </div>
          </div>

          {/* Nút hành động */}
          <div className="w-full pt-1 space-y-2">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={onClose}
              className="w-full bg-[#e03c31] hover:bg-[#c93228] font-bold text-base py-3 cursor-pointer"
            >
              Hoàn tất
            </Button>
            <p className="text-[11px] text-slate-400">
              Tiền đã được chuyển vào tài khoản ngân hàng thụ hưởng qua cổng Napas 24/7.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
