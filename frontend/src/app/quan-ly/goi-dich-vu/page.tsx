"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Gift,
  Ticket,
  History,
  Inbox,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  Clock,
  Loader2,
  BadgeCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  useGetMyTransactionsQuery,
  useGetWalletMeQuery,
  useGetMyVouchersQuery,
  MembershipVoucher,
} from "@/store/api/billingApi";
import { formatCurrency } from "@/lib/utils";

/**
 * Groups MembershipVouchers by their `amount` value so the UI can show
 * "N voucher còn dùng được" for each denomination, sorted by nearest expiry first.
 */
function groupVouchers(vouchers: MembershipVoucher[]) {
  const map = new Map<
    number,
    { amount: number; active: MembershipVoucher[]; used: MembershipVoucher[] }
  >();

  for (const v of vouchers) {
    if (!map.has(v.amount)) {
      map.set(v.amount, { amount: v.amount, active: [], used: [] });
    }
    const g = map.get(v.amount)!;
    if (v.status === "ACTIVE") {
      g.active.push(v);
    } else {
      g.used.push(v);
    }
  }

  // Sort by nearest expiry within each group
  for (const g of map.values()) {
    g.active.sort(
      (a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime()
    );
  }

  // Return sorted by descending amount (largest first)
  return [...map.values()].sort((a, b) => b.amount - a.amount);
}

const CARD_PALETTES = [
  { bg: "bg-red-50/70", border: "border-red-200", badge: "bg-[#e03c31]", text: "text-[#e03c31]" },
  { bg: "bg-amber-50/70", border: "border-amber-200", badge: "bg-amber-500", text: "text-amber-600" },
  { bg: "bg-emerald-50/70", border: "border-emerald-200", badge: "bg-emerald-600", text: "text-emerald-600" },
  { bg: "bg-violet-50/70", border: "border-violet-200", badge: "bg-violet-600", text: "text-violet-600" },
];

export default function MembershipManagementPage() {
  const { wallet: fallbackWallet, isAuthenticated } = useAuth();

  const { data: walletApi } = useGetWalletMeQuery(undefined, {
    skip: !isAuthenticated,
  });
  const { data: txData, isLoading: isTxLoading } = useGetMyTransactionsQuery(
    { page: 1, limit: 20 },
    { skip: !isAuthenticated }
  );
  const {
    data: rawVouchers = [],
    isLoading: isVouchersLoading,
  } = useGetMyVouchersQuery(undefined, { skip: !isAuthenticated });

  const mainBalance =
    walletApi?.balance !== undefined
      ? walletApi.balance
      : fallbackWallet.mainBalance;
  const transactions = txData?.items || [];

  // All vouchers grouped by amount with active and used sub-arrays
  const voucherGroups = useMemo(() => groupVouchers(rawVouchers), [rawVouchers]);
  const activeVoucherGroups = useMemo(
    () => voucherGroups.filter((g) => g.active.length > 0),
    [voucherGroups]
  );
  const totalActiveVouchers = useMemo(
    () => activeVoucherGroups.reduce((sum, g) => sum + g.active.length, 0),
    [activeVoucherGroups]
  );
  const totalActiveAmount = useMemo(
    () => activeVoucherGroups.reduce((sum, g) => sum + g.amount * g.active.length, 0),
    [activeVoucherGroups]
  );

  return (
    <div className="space-y-5">
      {/* Page header */}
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
          <p className="text-xs text-slate-500 font-medium">
            Tài khoản chính (Ví Trọ Mate)
          </p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900">
            {formatCurrency(mainBalance)}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Voucher đang có hiệu lực</p>
          {isVouchersLoading ? (
            <div className="flex items-center gap-2 pt-1">
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
              <span className="text-xs text-slate-400">Đang tải…</span>
            </div>
          ) : (
            <p className="text-xl sm:text-2xl font-bold text-[#e03c31]">
              {totalActiveVouchers}{" "}
              <span className="text-sm font-semibold">voucher</span>
            </p>
          )}
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">
            Tổng giá trị voucher còn lại
          </p>
          {isVouchersLoading ? (
            <div className="flex items-center gap-2 pt-1">
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
            </div>
          ) : (
            <p className="text-xl sm:text-2xl font-bold text-emerald-600">
              {formatCurrency(totalActiveAmount)}
            </p>
          )}
        </div>
      </div>

      {/* Per-user Membership Vouchers */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#e03c31]" />
            <span>Voucher Hội viên của bạn</span>
          </h2>
          {totalActiveVouchers > 0 && (
            <span className="text-[11px] font-bold bg-red-50 text-[#e03c31] border border-red-200 px-2 py-0.5 rounded-full">
              {totalActiveVouchers} voucher còn dùng được
            </span>
          )}
        </div>

        {isVouchersLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs">Đang tải voucher…</span>
          </div>
        ) : activeVoucherGroups.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <Ticket className="w-10 h-10 text-slate-200 mx-auto" />
            <p className="text-xs font-semibold text-slate-500">
              Bạn chưa có voucher nào
            </p>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Mua gói hội viên VIP Pro hoặc Kim Cương để nhận voucher dịch vụ
              đăng tin miễn phí.
            </p>
            <Link
              href="/bang-gia"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#e03c31] hover:underline mt-1"
            >
              <ArrowUpRight className="w-3 h-3" /> Xem bảng giá
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {activeVoucherGroups.map((group, idx) => {
              const pal = CARD_PALETTES[idx % CARD_PALETTES.length];
              const nearestExpiry = group.active[0]
                ? new Date(group.active[0].expiresAt)
                : null;
              return (
                <div
                  key={group.amount}
                  className={`p-4 ${pal.bg} rounded-xl border ${pal.border} space-y-2.5`}
                >
                  {/* Badge */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`${pal.badge} text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full`}
                    >
                      -{formatCurrency(group.amount)}
                    </span>
                    <span className="text-[10px] font-bold bg-white/70 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">
                      Mỗi voucher dùng 1 lần
                    </span>
                  </div>

                  {/* Amount headline */}
                  <div>
                    <p className={`text-lg font-bold ${pal.text}`}>
                      {formatCurrency(group.amount)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Áp dụng cho gói VIP / đăng tin
                    </p>
                  </div>

                  {/* Remaining count */}
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>
                      Còn{" "}
                      <strong className="text-emerald-600">
                        {group.active.length}
                      </strong>{" "}
                      voucher có thể dùng
                    </span>
                  </div>

                  {/* Nearest expiry */}
                  {nearestExpiry && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Clock className="w-3 h-3" />
                      <span>
                        HSD gần nhất:{" "}
                        {nearestExpiry.toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        )}

        <p className="text-[11px] text-slate-400 border-t border-slate-100 pt-3">
          * Voucher được cấp tự động khi mua gói hội viên trả phí. Mỗi voucher
          dùng được 1 lần và hết hiệu lực khi gói hội viên kết thúc.
        </p>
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
            <p className="text-xs font-semibold text-slate-600">
              Chưa có giao dịch nào
            </p>
            <p className="text-[11px] text-slate-400">
              Lịch sử nạp tiền, thanh toán gói tin đăng sẽ được ghi nhận tại
              đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {transactions.map((tx: any) => {
              const isPositive =
                tx.type === "DEPOSIT" || tx.type === "REFUND";
              const isCompleted = tx.status === "COMPLETED";

              return (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isPositive
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {isPositive ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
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
                    <p
                      className={`font-bold text-xs sm:text-sm ${
                        isPositive ? "text-emerald-600" : "text-slate-900"
                      }`}
                    >
                      {isPositive
                        ? `+${formatCurrency(tx.amount)}`
                        : `-${formatCurrency(tx.amount)}`}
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
                      {isCompleted
                        ? "Thành công"
                        : tx.status === "PENDING"
                        ? "Chờ xử lý"
                        : "Thất bại"}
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
