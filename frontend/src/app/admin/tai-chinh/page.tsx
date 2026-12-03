"use client";

import React, { Suspense, useState } from "react";
import {
  CreditCard,
  ArrowDownLeft,
  Search,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Building2,
  QrCode,
  X,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminTransactionsQuery,
  useGetAdminStatsQuery,
} from "@/store/api/adminApi";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { RangeFilter } from "@/components/dashboard/RangeFilter";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { parseRange, rangeLabel, RangeKey } from "@/lib/dateRange";

const TYPE_TABS = [
  { key: "ALL", label: "Tất cả giao dịch" },
  { key: "REVENUE", label: "Doanh thu dịch vụ" },
  { key: "DEPOSIT", label: "Nạp tiền vào ví" },
  { key: "WITHDRAWAL", label: "Rút tiền về ngân hàng" },
  { key: "LISTING_PACKAGE_PAYMENT", label: "Thanh toán gói VIP" },
  { key: "MEMBERSHIP_PAYMENT", label: "Thanh toán gói Hội viên" },
];

const STATUS_OPTIONS = [
  { key: "ALL", label: "Mọi trạng thái" },
  { key: "COMPLETED", label: "Thành công" },
  { key: "PENDING", label: "Chờ xử lý" },
  { key: "FAILED", label: "Thất bại" },
];

const CHIP_CLASS =
  "inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-semibold text-slate-700 hover:border-red-200 hover:text-[#e03c31] cursor-pointer";

function AdminFinanceContent() {
  // Khoảng thời gian, loại và trạng thái nằm trên URL để thẻ ở trang tổng quan mở đúng danh sách đã lọc
  const filters = useQueryFilters();
  const range = parseRange(filters.get("range"), "all");
  const typeParam = filters.get("type");
  const typeFilter = TYPE_TABS.some((t) => t.key === typeParam) ? (typeParam as string) : "ALL";
  const statusParam = filters.get("status");
  const statusFilter = STATUS_OPTIONS.some((s) => s.key === statusParam) ? (statusParam as string) : "ALL";
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Đổi bộ lọc thì quay về trang 1 (không cần effect: số trang gắn với bộ lọc hiện tại)
  const filterKey = `${range}|${typeFilter}|${statusFilter}|${searchTerm}`;
  const [pageState, setPageState] = useState<{ key: string; page: number }>({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: Math.max(1, next) });

  const scope = rangeLabel(range);
  const setRange = (next: RangeKey) => filters.set({ range: next === "all" ? null : next });
  const setType = (next: string) => filters.set({ type: next === "ALL" ? null : next });
  const setStatus = (next: string) => filters.set({ status: next === "ALL" ? null : next });

  const { data: stats } = useGetAdminStatsQuery({ range });
  const { data, isLoading } = useGetAdminTransactionsQuery({
    page,
    limit: 15,
    type: typeFilter === "ALL" ? undefined : typeFilter,
    status: statusFilter === "ALL" ? undefined : statusFilter,
    search: searchTerm || undefined,
    range,
  });

  const buildHref = (type: string, status: string) => {
    const q = new URLSearchParams();
    if (range !== "all") q.set("range", range);
    if (type !== "ALL") q.set("type", type);
    if (status !== "ALL") q.set("status", status);
    const query = q.toString();
    return query ? `/admin/tai-chinh?${query}` : "/admin/tai-chinh";
  };

  const typeLabel = TYPE_TABS.find((t) => t.key === typeFilter)?.label ?? "Tất cả giao dịch";
  const statusLabel = STATUS_OPTIONS.find((s) => s.key === statusFilter)?.label ?? "Mọi trạng thái";
  const hasFilter = range !== "all" || typeFilter !== "ALL" || statusFilter !== "ALL" || !!searchTerm;
  const clearAll = () => {
    setSearchTerm("");
    filters.set({ range: null, type: null, status: null });
  };

  return (
    <div className="space-y-4 app-container">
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

      {/* Bộ lọc thời gian: áp cho CẢ 3 thẻ và danh sách giao dịch bên dưới */}
      <RangeFilter value={range} onChange={setRange} />

      {/* 3 thẻ chỉ số - bấm để lọc danh sách đúng con số trên thẻ */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          href={buildHref("DEPOSIT", "COMPLETED")}
          icon={ArrowDownLeft}
          tone="blue"
          label="Tiền nạp vào sàn"
          value={formatCurrency(stats?.deposited ?? 0)}
          scope={scope}
          hint="Nạp PayOS thành công"
        />
        <KpiCard
          href={buildHref("REVENUE", "COMPLETED")}
          icon={TrendingUp}
          tone="green"
          label="Doanh thu dịch vụ"
          value={formatCurrency(stats?.revenue ?? 0)}
          scope={scope}
          hint="Gói Hội viên + gói VIP, thành công"
        />
        <KpiCard
          href={buildHref(typeFilter, statusFilter)}
          icon={CreditCard}
          tone="purple"
          label="Giao dịch khớp bộ lọc"
          value={data?.total ?? 0}
          scope={scope}
          hint={`${typeLabel} · ${statusLabel}`}
        />
      </div>

      {/* Tabs & Search Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Type Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setType(tab.key)}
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
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-700 outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bộ lọc đang áp dụng + tổng tiền của TOÀN BỘ giao dịch khớp bộ lọc (để đối chiếu với thẻ) */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500">
          <strong className="text-slate-900">{(data?.total ?? 0).toLocaleString("vi-VN")}</strong> giao dịch · tổng tiền{" "}
          <strong className="text-slate-900">{formatCurrency(data?.totalAmount ?? 0)}</strong>
        </span>
        {range !== "all" && (
          <button type="button" onClick={() => setRange("all")} className={CHIP_CLASS} title="Bỏ lọc thời gian">
            {scope} <X className="w-3 h-3" />
          </button>
        )}
        {typeFilter !== "ALL" && (
          <button type="button" onClick={() => setType("ALL")} className={CHIP_CLASS} title="Bỏ lọc loại giao dịch">
            {typeLabel} <X className="w-3 h-3" />
          </button>
        )}
        {statusFilter !== "ALL" && (
          <button type="button" onClick={() => setStatus("ALL")} className={CHIP_CLASS} title="Bỏ lọc trạng thái">
            {statusLabel} <X className="w-3 h-3" />
          </button>
        )}
        {hasFilter && (
          <button type="button" onClick={clearAll} className="font-semibold text-[#e03c31] hover:underline cursor-pointer">
            Xóa bộ lọc
          </button>
        )}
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
                  let methodLabel = "PayOS VietQR";
                  let MethodIcon = QrCode;

                  if (tx.type === "WITHDRAWAL") {
                    typeLabel = "Rút tiền ví";
                    methodLabel = "Chuyển khoản NH";
                    MethodIcon = Building2;
                  } else if (
                    tx.type === "MEMBERSHIP_PAYMENT" ||
                    tx.type === "LISTING_PACKAGE_PAYMENT" ||
                    tx.referenceCode?.startsWith("MEM-")
                  ) {
                    typeLabel = "Thanh toán Gói VIP";
                    methodLabel = "Ví nội bộ";
                    MethodIcon = Wallet;
                  } else if (tx.type === "REFUND") {
                    typeLabel = "Hoàn tiền";
                    methodLabel = "Ví nội bộ";
                    MethodIcon = Wallet;
                  }

                  const typeBadge = "bg-slate-100 text-slate-700 border-slate-200/80";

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
                onClick={() => setPage(page - 1)}
                disabled={!data.hasPrev}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(page + 1)}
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

export default function AdminFinancePage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Đang tải dữ liệu tài chính...</div>}>
      <AdminFinanceContent />
    </Suspense>
  );
}
