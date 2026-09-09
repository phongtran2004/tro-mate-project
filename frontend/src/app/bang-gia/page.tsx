"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  Crown,
  Sparkles,
  Ticket,
  Zap,
  CreditCard,
  QrCode,
  ShieldCheck,
  Copy,
  ArrowRight,
  Gift
} from "lucide-react";
import { MOCK_MEMBERSHIP_PACKAGES } from "@/data/mockPackages";
import { formatCurrency } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "sonner";
import confetti from "canvas-confetti";

export default function PricingPage() {
  const { wallet, depositWallet, deductWallet, user } = useAuth();
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState(500000);
  const [isDepositing, setIsDepositing] = useState(false);

  // Buy Package Modal State
  const [selectedPkg, setSelectedPkg] = useState<{ name: string; price: number } | null>(null);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [isBuyModalOpen, setIsBuyModalOpen] = useState(false);

  const handleOpenBuy = (pkgName: string, price: number) => {
    setSelectedPkg({ name: pkgName, price });
    setAppliedVoucher(null);
    setIsBuyModalOpen(true);
  };

  const calculateFinalPrice = () => {
    if (!selectedPkg) return 0;
    let price = selectedPkg.price;
    if (appliedVoucher) {
      if (appliedVoucher.discountAmount) {
        price = Math.max(0, price - appliedVoucher.discountAmount);
      } else if (appliedVoucher.discountPercent) {
        price = Math.max(0, Math.round(price * (1 - appliedVoucher.discountPercent / 100)));
      }
    }
    return price;
  };

  const handleConfirmBuy = () => {
    if (!selectedPkg) return;
    const finalPrice = calculateFinalPrice();
    const success = deductWallet(finalPrice);
    if (success) {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      toast.success(
        `Đăng ký thành công ${selectedPkg.name}! Đã thanh toán ${formatCurrency(finalPrice)}${
          appliedVoucher ? ` (Tiết kiệm ${formatCurrency(selectedPkg.price - finalPrice)})` : ""
        }.`
      );
      setIsBuyModalOpen(false);
    } else {
      toast.error("Số dư trong ví không đủ! Vui lòng nạp thêm tiền vào tài khoản.");
      setIsBuyModalOpen(false);
      setIsDepositModalOpen(true);
    }
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsDepositing(true);
    setTimeout(() => {
      depositWallet(depositAmount);
      setIsDepositing(false);
      setIsDepositModalOpen(false);
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      toast.success(`Nạp thành công ${formatCurrency(depositAmount)} vào tài khoản Trọ Mate!`);
    }, 600);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Top Banner */}
      <div className="rounded-xl bg-[#b91c1c] text-white p-6 sm:p-10 shadow-xs">
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center gap-2">
            <span className="bg-white text-[#e03c31] text-[11px] font-bold px-2.5 py-0.5 rounded-md">
              MỚI
            </span>
            <span className="text-xs font-semibold text-red-100">Gói Hội viên 30 ngày linh hoạt dành cho Chủ trọ</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
            Gói Hội viên - Tiết kiệm đến 39%
          </h1>

          <ul className="space-y-1.5 text-xs sm:text-sm text-red-100">
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Tối ưu chi phí đăng tin, gia tăng 3.5x lượt liên hệ thuê phòng</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Tặng kèm bộ Voucher VIP Kim Cương & Đẩy tin tự động hàng ngày</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Mở khóa các tính năng quản lý khách hàng (CRM) và Trợ lý AI độc quyền</span>
            </li>
          </ul>

          <p className="text-[11px] text-red-200 italic pt-1">
            * Giá các gói bên dưới đã bao gồm ưu đãi ra mắt.
          </p>
        </div>
      </div>

      {/* Wallet Summary Strip */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Số dư ví khả dụng hiện tại:</p>
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(wallet.mainBalance)}
              {wallet.promoBalance > 0 && (
                <span className="text-xs font-normal text-slate-500 ml-2">
                  (+ {formatCurrency(wallet.promoBalance)} khuyến mãi)
                </span>
              )}
            </p>
          </div>
        </div>

        <Button
          onClick={() => setIsDepositModalOpen(true)}
          variant="primary"
          size="md"
          className="bg-[#e03c31] hover:bg-[#c82b21] font-bold"
        >
          <CreditCard className="w-4 h-4 mr-1.5" /> Nạp tiền vào tài khoản
        </Button>
      </div>

      {/* Membership Packages 3-Cols Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
        {MOCK_MEMBERSHIP_PACKAGES.map((pkg) => {
          return (
            <div
              key={pkg.id}
              className={`bg-white rounded-xl border p-5 sm:p-6 flex flex-col justify-between transition-all duration-150 relative ${pkg.isPopular
                  ? "border-[#e03c31] ring-1 ring-red-200 shadow-sm"
                  : "border-slate-200 shadow-xs hover:border-slate-300"
                }`}
            >
              {pkg.isPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-white text-[11px] font-bold px-3 py-0.5 rounded-full shadow-xs">
                  BÁN CHẠY NHẤT
                </div>
              )}

              <div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-1">{pkg.name}</h3>
                <p className="text-xs text-slate-500 min-h-[32px]">{pkg.tagline}</p>

                {/* Price */}
                <div className="my-4 pb-4 border-b border-slate-100">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-slate-900">
                      {formatCurrency(pkg.monthlyPrice)}
                    </span>
                    <span className="text-xs text-slate-500">/tháng</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-slate-400 line-through">
                      {formatCurrency(pkg.originalPrice)}
                    </span>
                    <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.2 rounded">
                      -{pkg.discountPercent}%
                    </span>
                  </div>
                </div>

                {/* Voucher bundles */}
                <div className="space-y-2 mb-5">
                  <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Gói voucher 30 ngày:
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {pkg.benefits.map((b, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <div className="w-4 h-4 rounded bg-red-50 text-[#e03c31] flex items-center justify-center shrink-0 mt-0.5">
                          <Ticket className="w-2.5 h-2.5" />
                        </div>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Key features */}
                <div className="space-y-2 mb-5 pt-4 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Tính năng & Quyền lợi:
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {pkg.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4 border-t border-slate-100">
                <Button
                  onClick={() => handleOpenBuy(pkg.name, pkg.monthlyPrice)}
                  variant="primary"
                  size="md"
                  className={`w-full font-bold ${pkg.isPopular
                      ? "bg-[#e03c31] hover:bg-[#c82b21]"
                      : "bg-slate-900 hover:bg-slate-800"
                    }`}
                >
                  Mua gói 1 tháng
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Buy Package & Apply Voucher */}
      <Modal
        isOpen={isBuyModalOpen}
        onClose={() => setIsBuyModalOpen(false)}
        title="Thanh toán gói Hội viên"
        description="Đăng ký gói hội viên để nhận bộ voucher đăng tin và quyền lợi độc quyền"
      >
        {selectedPkg && (
          <div className="space-y-4">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex justify-between text-xs sm:text-sm">
                <span className="text-slate-500">Gói đăng ký:</span>
                <span className="font-bold text-slate-900">{selectedPkg.name}</span>
              </div>
              <div className="flex justify-between text-xs sm:text-sm">
                <span className="text-slate-500">Giá gốc gói:</span>
                <span className="font-bold text-slate-900">{formatCurrency(selectedPkg.price)}</span>
              </div>
              {appliedVoucher && (
                <div className="flex justify-between text-xs text-emerald-600 font-bold">
                  <span>Voucher giảm giá ({appliedVoucher.code}):</span>
                  <span>
                    - {formatCurrency(
                      appliedVoucher.discountAmount ||
                        Math.round((selectedPkg.price * (appliedVoucher.discountPercent || 0)) / 100)
                    )}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                <span className="text-xs font-bold text-slate-900">Tổng thanh toán:</span>
                <span className="text-lg font-bold text-[#e03c31]">
                  {formatCurrency(calculateFinalPrice())}
                </span>
              </div>
            </div>

            {/* Voucher apply banner */}
            <div className="p-3 rounded-xl border border-dashed border-red-200 bg-red-50/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-[#e03c31]" />
                <span className="text-xs font-bold text-slate-900">
                  {appliedVoucher ? appliedVoucher.code : "Mã giảm giá & Voucher"}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsVoucherModalOpen(true)}
                className="text-xs border-[#e03c31] text-[#e03c31] hover:bg-red-50"
              >
                {appliedVoucher ? "Đổi mã" : "Chọn voucher"}
              </Button>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" onClick={() => setIsBuyModalOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmBuy}
                className="bg-[#e03c31] hover:bg-[#c82b21] font-bold"
              >
                Xác nhận thanh toán
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Voucher Selector Modal */}
      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        onSelectVoucher={(v) => setAppliedVoucher(v)}
        selectedVoucherCode={appliedVoucher?.code}
        filterType="VIP"
      />

      {/* Modal: Deposit Wallet */}
      <Modal
        isOpen={isDepositModalOpen}
        onClose={() => setIsDepositModalOpen(false)}
        title="Nạp tiền vào tài khoản Trọ Mate"
        description="Thanh toán an toàn qua Chuyển khoản ngân hàng, VNPay QR hoặc MoMo"
      >
        <form onSubmit={handleDepositSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Chọn mức tiền muốn nạp:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[200000, 500000, 1000000, 2000000, 5000000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setDepositAmount(amt)}
                  className={`py-2 text-xs font-bold rounded-lg border transition-colors ${depositAmount === amt
                      ? "border-[#e03c31] bg-red-50 text-[#e03c31]"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                >
                  {formatCurrency(amt)}
                </button>
              ))}
            </div>
          </div>

          {/* Virtual Account QR Info */}
          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center gap-3.5">
            <div className="w-16 h-16 bg-white rounded-lg border border-slate-300 p-1 flex items-center justify-center shrink-0">
              <QrCode className="w-14 h-14 text-slate-900" />
            </div>
            <div className="text-xs space-y-0.5">
              <p className="text-slate-500">Số tài khoản định danh tự động:</p>
              <p className="font-mono font-bold text-sm text-slate-900">
                {wallet.virtualAccountNumber}
              </p>
              <p className="text-slate-500">Ngân hàng: <strong>VPBank (Việt Nam Thịnh Vượng)</strong></p>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full bg-[#e03c31] font-bold"
            isLoading={isDepositing}
          >
            Xác nhận nạp {formatCurrency(depositAmount)}
          </Button>
        </form>
      </Modal>
    </div>
  );
}


