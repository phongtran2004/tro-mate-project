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
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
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
      {/* Header đồng bộ /quan-ly */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Tài chính & Dòng tiền
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Giám sát dòng tiền nạp cổng PayOS, doanh thu mua gói VIP và lịch sử giao dịch toàn sàn.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Doanh thu VIP: <strong className="text-emerald-600 font-bold text-sm">{formatCurrency(stats?.totalRevenue || 0)}</strong>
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
            <span className="text-[10px] font-medium text-slate-400">Lợi nhuận ròng của sàn</span>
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
                data?.items?.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Reference & Time */}
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-900 text-xs sm:text-sm">
                        {tx.referenceCode}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(tx.createdAt).toLocaleString("vi-VN")}
                      </div>
                    </td>

                    {/* User */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800 text-xs sm:text-sm">{tx.userName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {tx.userPhone || tx.userEmail}
                      </div>
                    </td>

                    {/* Type */}
                    <td className="py-3.5 px-4">
                      {tx.type === "DEPOSIT" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Nạp tiền ví
                        </span>
                      )}
                      {tx.type === "WITHDRAWAL" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          Rút tiền
                        </span>
                      )}
                      {tx.type === "LISTING_PACKAGE_PAYMENT" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          Gói tin VIP
                        </span>
                      )}
                      {tx.type === "MEMBERSHIP_PAYMENT" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                          Gói Hội viên
                        </span>
                      )}
                    </td>

                    {/* Method */}
                    <td className="py-3.5 px-4">
                      <span className="font-medium text-slate-600">
                        {tx.paymentMethod === "QR_PAYMENT" ? "Quét mã VietQR" : "Chuyển khoản"}
                      </span>
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-4 font-mono">
                      <span
                        className={`font-bold text-xs sm:text-sm ${
                          tx.type === "DEPOSIT"
                            ? "text-emerald-600"
                            : tx.type === "WITHDRAWAL"
                            ? "text-slate-900"
                            : "text-amber-700"
                        }`}
                      >
                        {tx.type === "DEPOSIT" ? "+" : "-"}
                        {formatCurrency(tx.amount)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 text-right">
                      {tx.status === "COMPLETED" && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Thành công</span>
                        </span>
                      )}
                      {tx.status === "PENDING" && (
                        <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full text-[10px] font-semibold">
                          <Clock className="w-3 h-3" />
                          <span>Chờ xử lý</span>
                        </span>
                      )}
                      {tx.status === "FAILED" && (
                        <span className="inline-flex items-center gap-1 text-rose-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full text-[10px] font-semibold">
                          <XCircle className="w-3 h-3" />
                          <span>Thất bại</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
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
