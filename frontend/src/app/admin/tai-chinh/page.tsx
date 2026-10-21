"use client";

import React, { useState } from "react";
import {
  CreditCard,
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Filter,
  Wallet,
  Building2,
  QrCode,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminTransactionsQuery,
  useGetAdminStatsQuery,
} from "@/store/api/adminApi";

export default function AdminFinancePage() {
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("" );
  const [page, setPage] = useState<number>(1);

  const { data: stats } = useGetAdminStatsQuery();
  const { data, isLoading } = useGetAdminTransactionsQuery({
    page,
    limit: 15,
    type: typeFilter === "ALL" ? undefined : typeFilter,
    status: statusFilter === "ALL" ? undefined : statusFilter,
    search: searchTerm || undefined,
  });

  const typeTabs = [
    { key: "ALL", label: "Tất cả giao dịch" },
    { key: "DEPOSIT", label: "Nạp tiền vào ví" },
    { key: "WITHDRAWAL", label: "Rút tiền về ngân hàng" },
    { key: "LISTING_PACKAGE_PAYMENT", label: "Thanh toán gói VIP" },
    { key: "MEMBERSHIP_PAYMENT", label: "Thanh toán gói Hội viên" },
  ];

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header đồng bộ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Tài chính & Dòng tiền
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Giám sát dòng tiền nạp cổng PayOS, doanh thu mua gói VIP và lịch sử giao dịch toàn sàn.
          </p>
        </div>
      </div>

      {/* 3 Metric Cards - Đồng bộ layout /quan-ly */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Tổng tiền nạp */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng tiền nạp vào sàn</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{formatCurrency(stats?.totalDeposited || 0)}</p>
            <span className="text-[10px] font-medium text-slate-400">Qua cổng PayOS Napas 24/7</span>
          </div>
        </div>

        {/* Card 2: Doanh thu VIP */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Doanh thu Gói VIP</p>
            <p className="text-xl sm:text-2xl font-bold text-amber-600">{formatCurrency(stats?.totalRevenue || 0)}</p>
            <span className="text-[10px] font-medium text-slate-400">Doanh thu tiêu thụ ví nội bộ</span>
          </div>
        </div>

        {/* Card 3: Tổng giao dịch */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng giao dịch ghi nhận</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{data?.total || 0}</p>
            <span className="text-[10px] font-medium text-blue-600 font-semibold">Trên toàn bộ hệ thống</span>
          </div>
        </div>
      </div>

      {/* Tabs & Search Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Type Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {typeTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setTypeFilter(tab.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                typeFilter === tab.key
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Status Filter */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Mã GD, người dùng..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-3 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-700 outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200"
          >
            <option value="ALL">Mọi trạng thái</option>
            <option value="COMPLETED">Thành công</option>
            <option value="PENDING">Chờ xử lý</option>
            <option value="FAILED">Thất bại</option>
          </select>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold text-xs">
              <tr>
                <th className="py-3 px-4">Mã giao dịch / Thời gian</th>
                <th className="py-3 px-4">Khách hàng</th>
                <th className="py-3 px-4">Loại giao dịch</th>
                <th className="py-3 px-4">Phương thức</th>
                <th className="py-3 px-4">Số tiền</th>
                <th className="py-3 px-4 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Đang tải nhật ký giao dịch...
                  </td>
                </tr>
              ) : data?.items?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Không có giao dịch nào phù hợp.
                  </td>
                </tr>
              ) : (
                data?.items?.map((tx) => {
                  let typeLabel = "Nạp tiền ví";
                  let typeBadge = "bg-emerald-50 text-emerald-700 border-emerald-200";
                  let methodLabel = "PayOS VietQR";
                  let MethodIcon = QrCode;

                  if (tx.type === "WITHDRAWAL") {
                    typeLabel = "Rút tiền ví";
                    typeBadge = "bg-rose-50 text-rose-700 border-rose-200";
                    methodLabel = "Chuyển khoản NH";
                    MethodIcon = Building2;
                  } else if (
                    tx.type === "MEMBERSHIP_PAYMENT" ||
                    tx.type === "LISTING_PACKAGE_PAYMENT" ||
                    tx.referenceCode?.startsWith("MEM-")
                  ) {
                    typeLabel = "Thanh toán Gói VIP";
                    typeBadge = "bg-amber-50 text-amber-700 border-amber-200";
                    methodLabel = "Ví nội bộ";
                    MethodIcon = Wallet;
                  } else if (tx.type === "REFUND") {
                    typeLabel = "Hoàn tiền";
                    typeBadge = "bg-blue-50 text-blue-700 border-blue-200";
                    methodLabel = "Ví nội bộ";
                    MethodIcon = Wallet;
                  }

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Reference Code & Date */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 text-xs">
                            {tx.referenceCode}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {new Date(tx.createdAt).toLocaleString("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })}
                          </div>
                        </td>

                        {/* User */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-800 text-xs sm:text-sm">{tx.userName || "Người dùng"}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {tx.userPhone || tx.userEmail || "—"}
                          </div>
                        </td>

                        {/* Type */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center justify-center w-[130px] rounded-md border py-0.5 text-[11px] font-semibold text-center whitespace-nowrap shadow-2xs",
                              typeBadge
                            )}
                          >
                            {typeLabel}
                          </span>
                        </td>

                        {/* Method */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 text-slate-600 font-medium text-xs">
                            <MethodIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{methodLabel}</span>
                          </div>
                        </td>

                        {/* Amount */}
                        <td className="py-4 px-4 font-mono whitespace-nowrap">
                          <span
                            className={`font-bold text-xs sm:text-sm ${
                              tx.type === "DEPOSIT"
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }`}
                          >
                            {tx.type === "DEPOSIT" ? "+" : "-"}
                            {formatCurrency(tx.amount)}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center justify-center w-[90px] rounded-md border py-0.5 text-[11px] font-semibold text-center whitespace-nowrap shadow-2xs",
                              tx.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : tx.status === "PENDING"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            )}
                          >
                            {tx.status === "COMPLETED"
                              ? "Thành công"
                              : tx.status === "PENDING"
                              ? "Chờ xử lý"
                              : "Thất bại"}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {data && data.totalPages > 1 && (
          <div className="p-3.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <div>
              Trang <strong>{data.page}</strong> / <strong>{data.totalPages}</strong> (Tổng {data.total} giao dịch)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!data.hasPrev}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={!data.hasNext}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
