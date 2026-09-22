"use client";

import React from "react";
import Link from "next/link";
import { Gift, Ticket, History, Inbox, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useGetMyTransactionsQuery, useGetWalletMeQuery } from "@/store/api/billingApi";
import { useGetPromotionsQuery } from "@/store/api/catalogApi";
import { formatCurrency } from "@/lib/utils";

export default function MembershipManagementPage() {
  const { wallet: fallbackWallet, isAuthenticated } = useAuth();
  const { data: walletApi } = useGetWalletMeQuery(undefined, { skip: !isAuthenticated });
  const { data: txData, isLoading: isTxLoading } = useGetMyTransactionsQuery(
    { page: 1, limit: 20 },
    { skip: !isAuthenticated }
  );
  const { data: promotions = [], isLoading: isPromosLoading } = useGetPromotionsQuery(undefined, {
    skip: !isAuthenticated,
  });

  const mainBalance = walletApi?.balance !== undefined ? walletApi.balance : fallbackWallet.mainBalance;
  const transactions = txData?.items || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Gói dịch vụ & Ví tiền
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý số dư, vouchers ưu đãi và lịch sử thanh toán dịch vụ
          </p>
        </div>

        <Link
          href="/bang-gia"
          className="inline-flex items-center gap-1.5 bg-[#e03c31] hover:bg-[#c82b21] text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
        >
          <Gift className="w-4 h-4" /> Xem bảng giá VIP
        </Link>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Tài khoản chính (Ví Trọ Mate)</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900">{formatCurrency(mainBalance)}</p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Tài khoản khuyến mãi</p>
          <p className="text-xl sm:text-2xl font-bold text-[#e03c31]">{formatCurrency(fallbackWallet.promoBalance || 0)}</p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Số tài khoản định danh</p>
          <p className="text-base sm:text-lg font-mono font-bold text-slate-800">
            {fallbackWallet.virtualAccountNumber || "Chưa tạo ví"}
          </p>
        </div>
      </div>

      {/* Available Vouchers Strip */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Ticket className="w-4 h-4 text-[#e03c31]" />
          <span>Kho Vouchers Ưu Đãi Hiện Có</span>
        </h2>

        {isPromosLoading ? (
          <div className="py-6 text-center text-xs text-slate-400">Đang tải voucher...</div>
        ) : promotions.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Chưa có voucher ưu đãi nào đang hoạt động.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {promotions.map((promo: any, idx: number) => {
              const colors = [
                { bg: "bg-red-50/60", border: "border-red-200", badge: "bg-[#e03c31]" },
                { bg: "bg-amber-50/60", border: "border-amber-200", badge: "bg-amber-500" },
                { bg: "bg-emerald-50/60", border: "border-emerald-200", badge: "bg-emerald-600" },
              ];
              const c = colors[idx % colors.length];
              return (
                <div key={promo.id} className={`p-3.5 ${c.bg} rounded-xl border ${c.border} text-xs space-y-1`}>
                  <span className={`${c.badge} text-white text-[10px] font-bold px-2 py-0.5 rounded`}>
                    {promo.code}
                  </span>
                  <p className="font-bold text-xs sm:text-sm text-slate-900 pt-1">
                    Giảm {promo.discountPercent}% (tối đa {formatCurrency(promo.maxDiscountPercent || 0)})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    HSD: {new Date(promo.endDate).toLocaleDateString("vi-VN")} · Còn {promo.usageLimit} lượt
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <span>Lịch sử giao dịch ví</span>
        </h2>

        {isTxLoading ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Đang tải lịch sử giao dịch...
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-10 text-center text-slate-400 space-y-2">
            <Inbox className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">Chưa có giao dịch nào</p>
            <p className="text-[11px] text-slate-400">
              Lịch sử nạp tiền, thanh toán gói tin đăng sẽ được ghi nhận tại đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {transactions.map((tx: any) => {
              const isPositive = tx.type === "DEPOSIT" || tx.type === "REFUND";
              const isCompleted = tx.status === "COMPLETED";

              return (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isPositive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {isPositive ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs sm:text-sm">
                        {tx.type === "DEPOSIT"
                          ? "Nạp tiền vào ví (VietQR / PayOS)"
                          : tx.type === "MEMBERSHIP_PAYMENT"
                          ? "Thanh toán gói Hội viên"
                          : tx.type === "LISTING_PACKAGE_PAYMENT"
                          ? "Thanh toán gói đẩy tin / ghim tin"
                          : "Hoàn tiền giao dịch"}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Mã GD: #{tx.referenceCode || tx.id.slice(0, 8)} ·{" "}
                        {new Date(tx.createdAt).toLocaleDateString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold text-xs sm:text-sm ${isPositive ? "text-emerald-600" : "text-slate-900"}`}>
                      {isPositive ? `+${formatCurrency(tx.amount)}` : `-${formatCurrency(tx.amount)}`}
                    </p>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                        isCompleted
                          ? "text-emerald-600 bg-emerald-50 border border-emerald-200"
                          : tx.status === "PENDING"
                          ? "text-amber-600 bg-amber-50 border border-amber-200"
                          : "text-red-600 bg-red-50 border border-red-200"
                      }`}
                    >
                      {isCompleted ? "Thành công" : tx.status === "PENDING" ? "Chờ xử lý" : "Thất bại"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
