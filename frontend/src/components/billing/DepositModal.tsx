"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Wallet } from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { formatCurrency } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import {
  DepositResponse,
  useCreateDepositMutation,
  useGetTransactionStatusQuery,
  useSimulatePaymentSuccessMutation,
} from "@/store/api/billingApi";

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultAmount?: number;
}

const PRESET_AMOUNTS = [200000, 500000, 1000000, 2000000, 5000000];

export function DepositModal({
  isOpen,
  onClose,
  defaultAmount = 500000,
}: DepositModalProps) {
  const { isAuthenticated, wallet, refreshWallet } = useAuth();

  const [step, setStep] = useState<"SELECT_AMOUNT" | "WAITING_PAYMENT" | "SUCCESS">("SELECT_AMOUNT");
  const [amount, setAmount] = useState<number>(defaultAmount);
  const [customAmountStr, setCustomAmountStr] = useState<string>(defaultAmount.toString());
  const [depositData, setDepositData] = useState<DepositResponse | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(15 * 60);

  const [createDeposit, { isLoading: isCreating }] = useCreateDepositMutation();
  const [simulateSuccess, { isLoading: isSimulating }] = useSimulatePaymentSuccessMutation();

  // Idempotency guard: ensures triggerSuccess fires exactly once per deposit,
  // even if polling fires multiple times or simulate + polling both complete.
  const completedRef = useRef(false);

  const triggerSuccess = useCallback(async () => {
    if (completedRef.current) return; // already handled
    completedRef.current = true;

    await refreshWallet();
    setStep("SUCCESS");
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.65 },
        colors: ["#e03c31", "#2563eb", "#f59e0b", "#475569"],
      });
    } catch {
      // ignore
    }
  }, [refreshWallet]);

  const { data: txStatus } = useGetTransactionStatusQuery(
    depositData?.orderCode || "",
    {
      skip: step !== "WAITING_PAYMENT" || !depositData?.orderCode,
      pollingInterval: 2500,
      refetchOnMountOrArgChange: true,
    }
  );

  useEffect(() => {
    // Chỉ trigger success khi orderCode khớp với giao dịch hiện tại
    if (
      step === "WAITING_PAYMENT" &&
      txStatus?.status === "COMPLETED" &&
      depositData?.orderCode &&
      txStatus?.orderCode === depositData.orderCode
    ) {
      triggerSuccess();
    }
  }, [txStatus, step, depositData?.orderCode, triggerSuccess]);

  useEffect(() => {
    if (step !== "WAITING_PAYMENT") return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (isOpen) {
      setStep("SELECT_AMOUNT");
      setAmount(defaultAmount);
      setCustomAmountStr(defaultAmount.toString());
      setDepositData(null);
      setTimeLeft(15 * 60);
    }
  }, [isOpen, defaultAmount]);

  // Reset idempotency guard whenever modal opens for a new deposit
  useEffect(() => {
    if (isOpen) completedRef.current = false;
  }, [isOpen]);

  const handleSelectPreset = (val: number) => {
    setAmount(val);
    setCustomAmountStr(val.toString());
  };

  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    setCustomAmountStr(raw);
    const num = Number(raw) || 0;
    setAmount(num);
  };

  const handleStartDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error("Vui lòng đăng nhập tài khoản trước khi nạp tiền!");
      return;
    }
    const depositAmount = Number(amount);
    if (!depositAmount || depositAmount < 10000) {
      toast.error("Số tiền nạp tối thiểu là 10.000 đ");
      return;
    }
    if (depositAmount > 50000000) {
      toast.error("Số tiền nạp tối đa là 50.000.000 đ");
      return;
    }

    try {
      const res = await createDeposit({ amount: depositAmount }).unwrap();
      setDepositData(res);
      setTimeLeft(15 * 60);
      setStep("WAITING_PAYMENT");
    } catch (err: any) {
      if (err?.status === 401) {
        toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!");
        onClose();
        return;
      }
      const msg = err?.data?.message || "Không thể tạo yêu cầu nạp tiền. Vui lòng thử lại sau ít phút!";
      toast.error(msg);
    }
  };

  const handleSimulatePayment = async () => {
    if (!depositData?.orderCode) return;
    try {
      await simulateSuccess(depositData.orderCode).unwrap();
      toast.success("Nạp tiền vào ví thành công!");
      await triggerSuccess();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể xử lý thanh toán. Vui lòng thử lại sau ít phút!");
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}`);
    }
  };

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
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
            {step === "SELECT_AMOUNT"
              ? "Nạp tiền vào tài khoản Trọ Mate"
              : step === "WAITING_PAYMENT"
                ? "Quét mã VietQR chuyển khoản"
                : "Chi tiết giao dịch"}
          </span>
        </div>
      }
      description={
        step === "SELECT_AMOUNT"
          ? "Thanh toán an toàn qua Chuyển khoản ngân hàng & VietQR"
          : step === "WAITING_PAYMENT"
            ? "Mở ứng dụng ngân hàng bất kỳ để quét mã và xác nhận chuyển tiền"
            : undefined
      }
    >
      {/* BƯỚC 1: CHỌN MỨC TIỀN */}
      {step === "SELECT_AMOUNT" && (
        <form onSubmit={handleStartDeposit} className="space-y-5 py-1">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2.5">
              Chọn mức tiền muốn nạp:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PRESET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleSelectPreset(amt)}
                  className={`py-3 px-3 text-sm font-bold rounded-lg border transition-colors cursor-pointer text-center ${amount === amt
                    ? "border-[#e03c31] bg-red-50 text-[#e03c31]"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                >
                  {formatCurrency(amt)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">
              Hoặc nhập số tiền khác:
            </label>
            <div className="relative">
              <input
                type="text"
                value={customAmountStr ? Number(customAmountStr).toLocaleString("vi-VN") : ""}
                onChange={handleCustomAmountChange}
                placeholder="Nhập số tiền muốn nạp (tối thiểu 10.000 đ)"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-base font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:border-[#e03c31] focus:outline-none focus:ring-1 focus:ring-red-200 transition-colors"
              />
              <span className="absolute right-4 top-3 text-sm font-bold text-slate-500">
                VNĐ
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              Hạn mức nạp từ 10.000 đ đến 50.000.000 đ mỗi lần.
            </p>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full bg-[#e03c31] font-bold text-base py-3 cursor-pointer"
              isLoading={isCreating}
              disabled={amount < 10000}
            >
              Xác nhận nạp {formatCurrency(amount)}
            </Button>
          </div>
        </form>
      )}

      {/* BƯỚC 2: THÔNG TIN VIETQR CHUYỂN KHOẢN */}
      {step === "WAITING_PAYMENT" && depositData && (
        <div className="space-y-4 py-1">
          {/* Thanh đếm ngược */}
          <div className="flex items-center justify-between text-sm py-2.5 px-3.5 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-slate-600 font-medium">Thời gian thanh toán còn lại:</span>
            <span className="font-mono font-bold text-slate-900 text-base">{formatTimer(timeLeft)}</span>
          </div>

          {/* Khung lớn chứa VietQR và bảng thông tin chuyển khoản */}
          <div className="p-4 sm:p-5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-5">
            {/* Ảnh mã VietQR to rõ ràng để quét từ xa */}
            <div className="w-56 h-56 sm:w-60 sm:h-60 bg-white rounded-xl border border-slate-300 p-2 flex items-center justify-center shrink-0 shadow-xs">
              {depositData.qrCode ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={depositData.qrCode}
                  alt="VietQR Payment Code"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-sm text-slate-400">Đang tải mã QR...</span>
              )}
            </div>

            {/* Chi tiết tài khoản nhận tiền */}
            <div className="flex-1 w-full space-y-2.5 text-sm">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-medium">Số tiền nạp:</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(depositData.amount.toString(), "số tiền")}
                  className="hover:opacity-80 flex items-center gap-1.5 font-extrabold text-lg sm:text-xl text-[#e03c31] cursor-pointer"
                  title="Sao chép"
                >
                  {formatCurrency(depositData.amount)} <Copy className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Ngân hàng:</span>
                <span className="font-bold text-slate-900">{
                  ({
                    '970422': 'MB Bank (Quân Đội)',
                    '970423': 'TPBank (Tiên Phong)',
                    '970436': 'Vietcombank',
                    '970418': 'BIDV',
                    '970415': 'VietinBank',
                    '970407': 'Techcombank',
                    '970416': 'ACB',
                    '970432': 'VPBank',
                    '970448': 'OCB',
                    '970405': 'Agribank',
                  } as Record<string, string>)[depositData.bin] || `Ngân hàng (${depositData.bin})`
                }</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Chủ tài khoản:</span>
                <span className="font-bold text-slate-900 uppercase">
                  {depositData.accountName}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Số tài khoản:</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(depositData.accountNumber, "số tài khoản")}
                  className="hover:text-slate-900 flex items-center gap-1.5 font-mono font-bold text-base text-slate-900 cursor-pointer bg-white px-2 py-0.5 rounded border border-slate-200"
                  title="Sao chép"
                >
                  {depositData.accountNumber} <Copy className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                <span className="text-slate-500 font-medium">Nội dung CK:</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(depositData.description, "nội dung chuyển khoản")}
                  className="hover:text-slate-900 flex items-center gap-1.5 font-mono font-bold text-sm text-slate-900 bg-white px-2.5 py-1 rounded-md border border-slate-300 cursor-pointer"
                  title="Sao chép"
                >
                  {depositData.description} <Copy className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Mở ứng dụng ngân hàng quét mã QR để được <strong>tự động điền đúng số tiền và nội dung</strong>. Hệ thống sẽ tự động ghi nhận tiền vào ví trong vòng 1-3 giây.
          </p>

          <div className="flex items-center gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setStep("SELECT_AMOUNT")}
              className="flex-1 font-bold text-sm py-2.5 cursor-pointer"
            >
              Chọn lại mức tiền
            </Button>

            {depositData.isMock && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={handleSimulatePayment}
                isLoading={isSimulating}
                className="flex-1 font-bold text-sm py-2.5 cursor-pointer"
              >
                Giả lập chuyển khoản
              </Button>
            )}
          </div>
        </div>
      )}

      {/* BƯỚC 3: THÀNH CÔNG (BIÊN LAI CHUẨN FINTECH & ANIMATION SVG MƯỢT MÀ) */}
      {step === "SUCCESS" && (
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

          {/* Animated SVG Checkmark Icon - To rõ ràng, tinh tế */}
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
              +{formatCurrency(depositData?.amount || amount)}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              Tiền đã được cộng trực tiếp vào số dư ví Trọ Mate của bạn
            </p>
          </div>

          {/* Chi tiết biên lai giao dịch */}
          <div className="w-full bg-slate-50 rounded-xl border border-slate-200 p-4 text-xs space-y-2.5 text-left">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-medium">Mã giao dịch</span>
              <button
                type="button"
                onClick={() => copyToClipboard(depositData?.referenceCode || `TM${depositData?.orderCode}`, "mã giao dịch")}
                className="hover:text-slate-900 flex items-center gap-1.5 font-mono font-bold text-slate-800 cursor-pointer"
                title="Sao chép"
              >
                {depositData?.referenceCode || `TM${depositData?.orderCode || "..."}`}
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Phương thức</span>
              <span className="font-semibold text-slate-800">Chuyển khoản VietQR (TPBank)</span>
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
                {formatCurrency(wallet.mainBalance)}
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
              Bạn có thể sử dụng số dư ví ngay để đăng tin hoặc nâng cấp gói dịch vụ.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
