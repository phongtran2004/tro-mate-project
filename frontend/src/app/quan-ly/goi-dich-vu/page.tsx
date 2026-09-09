"use client";

import React from "react";
import Link from "next/link";
import { Gift, Ticket, History } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { MOCK_TRANSACTIONS } from "@/data/mockPackages";
import { formatCurrency } from "@/lib/utils";

export default function MembershipManagementPage() {
  const { wallet } = useAuth();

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
          <p className="text-xs text-slate-500 font-medium">Tài khoản chính (Tin đăng)</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900">{formatCurrency(wallet.mainBalance)}</p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Tài khoản khuyến mãi</p>
          <p className="text-xl sm:text-2xl font-bold text-[#e03c31]">{formatCurrency(wallet.promoBalance)}</p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Số tài khoản định danh</p>
          <p className="text-base sm:text-lg font-mono font-bold text-slate-800">{wallet.virtualAccountNumber}</p>
        </div>
      </div>

      {/* Available Vouchers Strip */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Ticket className="w-4 h-4 text-[#e03c31]" />
          <span>Kho Vouchers Ưu Đãi Hiện Có</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-3.5 bg-red-50/60 rounded-xl border border-red-200 text-xs space-y-1">
            <span className="bg-[#e03c31] text-white text-[10px] font-bold px-2 py-0.5 rounded">
              Còn 15 voucher
            </span>
            <p className="font-bold text-xs sm:text-sm text-slate-900 pt-1">Giảm 35.000 đ / Tin Thường</p>
            <p className="text-[11px] text-slate-500">Hạn sử dụng: 30 ngày</p>
          </div>

          <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-200 text-xs space-y-1">
            <span className="bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded">
              Còn 15 voucher
            </span>
            <p className="font-bold text-xs sm:text-sm text-slate-900 pt-1">Giảm 10.000 đ / Lần Đẩy Tin</p>
            <p className="text-[11px] text-slate-500">Tăng x1.5 lượt xem tin đăng</p>
          </div>

          <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200 text-xs space-y-1">
            <span className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">
              Còn 1 voucher
            </span>
            <p className="font-bold text-xs sm:text-sm text-slate-900 pt-1">Giảm 400.000 đ / Gói VIP Vàng</p>
            <p className="text-[11px] text-slate-500">Tăng x15 lượt tiếp cận khách hàng</p>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <span>Lịch sử giao dịch ví</span>
        </h2>

        <div className="divide-y divide-slate-100 text-xs">
          {MOCK_TRANSACTIONS.map((tx) => (
            <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-bold text-slate-900 text-xs sm:text-sm">{tx.description}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Mã GD: #{tx.id} · {new Date(tx.createdAt).toLocaleDateString("vi-VN")}</p>
              </div>
              <div className="text-right">
                <p className={`font-bold text-xs sm:text-sm ${tx.amount > 0 ? "text-emerald-600" : "text-slate-900"}`}>
                  {tx.amount > 0 ? `+${formatCurrency(tx.amount)}` : formatCurrency(tx.amount)}
                </p>
                <span className="text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-semibold">
                  Thành công
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
