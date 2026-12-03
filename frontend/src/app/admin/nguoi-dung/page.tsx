"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Users,
  Search,
  Lock,
  Unlock,
  Phone,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  UserCheck,
  X,
} from "lucide-react";
import { RangeFilter } from "@/components/dashboard/RangeFilter";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { parseRange, rangeLabel, RangeKey } from "@/lib/dateRange";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminUsersQuery,
  useGetAdminStatsQuery,
  useUpdateAdminUserStatusMutation,
} from "@/store/api/adminApi";
import { toast } from "sonner";

function formatPhoneNumber(phone?: string | null): string {
  if (!phone || phone.trim() === "") return "Chưa cập nhật";
  const cleaned = phone.trim().replace(/\s+/g, " ");
  if (cleaned.toLowerCase() === "chưa cập nhật" || cleaned.toLowerCase() === "chưa cập  nhật") {
    return "Chưa cập nhật";
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 7)}.${digits.slice(7)}`;
  }
  return cleaned;
}

function AdminUsersContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") || "";
  const initialTab = searchParams.get("tab") || "ALL";

  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [searchTerm, setSearchTerm] = useState<string>(initialSearch);
  const [page, setPage] = useState<number>(1);
  const pageSize = 15;

  useEffect(() => {
    const s = searchParams.get("search");
    if (s !== null) {
      setSearchTerm(s);
      setPage(1);
    }
    const t = searchParams.get("tab");
    if (t) {
      setActiveTab(t);
      setPage(1);
    }
  }, [searchParams]);

  // Lọc theo ngày đăng ký (?range=): thẻ "Thành viên mới" ở trang tổng quan mở trang này với đúng khoảng của thẻ
  const filters = useQueryFilters();
  const range = parseRange(filters.get("range"), "all");
  const isRanged = range !== "all";
  const setRange = (next: RangeKey) => {
    filters.set({ range: next === "all" ? null : next });
    setPage(1);
  };

  const { data: stats, refetch: refetchStats } = useGetAdminStatsQuery({ range });

  const { data, isLoading, refetch: refetchUsers } = useGetAdminUsersQuery({
    page,
    limit: pageSize,
    userType: activeTab === "ALL" ? undefined : activeTab,
    search: searchTerm || undefined,
    range,
  });

  const [updateUserStatus, { isLoading: isUpdating }] = useUpdateAdminUserStatusMutation();

  const handleToggleBan = async (id: string, currentStatus: string, name: string) => {
    const isBanning = currentStatus !== "BANNED";
    const confirmMsg = isBanning
      ? `Bạn có chắc chắn muốn KHÓA tài khoản "${name}"? Người dùng này sẽ bị đình chỉ quyền truy cập sàn.`
      : `Mở khóa tài khoản cho "${name}"?`;

    if (!confirm(confirmMsg)) return;

    try {
      await updateUserStatus({
        id,
        status: isBanning ? "BANNED" : "ACTIVE",
      }).unwrap();
      await Promise.all([refetchStats(), refetchUsers()]);
      toast.success(isBanning ? `Đã khóa tài khoản: ${name}` : `Đã mở khóa tài khoản: ${name}`);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cập nhật trạng thái người dùng");
    }
  };

  // Khi đang lọc theo khoảng, số trên mỗi tab là số thành viên ĐĂNG KÝ trong khoảng (khớp số dòng của tab đó)
  const totalUsers = isRanged ? stats?.newUsers ?? 0 : stats?.totalUsers || data?.total || 0;
  const landlordsCount = (isRanged ? stats?.newLandlords : stats?.landlordsCount) || 0;
  const tenantsCount = (isRanged ? stats?.newTenants : stats?.tenantsCount) || 0;
  const adminsCount = (isRanged ? stats?.newAdmins : stats?.adminsCount) || 0;
  const lockedCount = (isRanged ? stats?.newLockedUsers : stats?.lockedUsersCount) || 0;

  const userTabs = [
    { id: "ALL", label: "Tất cả thành viên", count: totalUsers },
    { id: "LANDLORD", label: "Chủ trọ", count: landlordsCount },
    { id: "TENANT", label: "Khách thuê", count: tenantsCount },
    { id: "ADMIN", label: "Quản trị viên", count: adminsCount },
    { id: "LOCKED", label: "Bị tạm khóa", count: lockedCount },
  ];

  const items = data?.items || [];
  const startItem = data && data.total > 0 ? (data.page - 1) * data.limit + 1 : 0;
  const endItem = data ? Math.min(data.page * data.limit, data.total) : 0;

  return (
    <div className="space-y-4 app-container pb-12">
      {/* Header đồng bộ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Quản lý người dùng
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Danh sách tài khoản thành viên, phân định rõ ràng giữa Chủ trọ thực tế và Khách thuê.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          {isRanged ? "Đăng ký mới" : "Tổng số"}:{" "}
          <strong className="text-slate-900 font-bold text-sm">{totalUsers}</strong> thành viên
          {isRanged && ` · ${rangeLabel(range).toLowerCase()}`}
        </div>
      </div>

      {/* Bộ lọc ngày đăng ký */}
      <div className="flex flex-wrap items-center gap-2">
        <RangeFilter value={range} onChange={setRange} />
        {isRanged && (
          <button
            type="button"
            onClick={() => setRange("all")}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 hover:border-red-200 hover:text-[#e03c31] cursor-pointer"
            title="Bỏ lọc ngày đăng ký"
          >
            Đăng ký: {rangeLabel(range)} <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {userTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all cursor-pointer border",
                  isActive
                    ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.2 text-[10px] font-bold",
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo họ tên, SĐT, email..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-1.5 bg-white text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 pl-4 pr-3">Thành viên</th>
                <th className="py-3 px-3 whitespace-nowrap">Số điện thoại</th>
                <th className="py-3 px-3 whitespace-nowrap">Vai trò</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Quy mô sở hữu</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Số dư ví</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Trạng thái</th>
                <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Đang tải danh sách người dùng...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Không tìm thấy thành viên nào phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((user) => {
                  const isAdmin = user.role === "ADMIN";
                  // Logic chuẩn: Chủ trọ là tài khoản thực sự có Bất động sản hoặc Tin đăng và không phải ADMIN
                  const isLandlord =
                    !isAdmin &&
                    (user.listingsCount > 0 || (user.propertiesCount != null && user.propertiesCount > 0));

                  return (
                    <tr key={user.id} className="group hover:bg-[#f8fafc] transition-colors">
                      {/* Thành viên */}
                      <td className="py-4 pl-4 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 border border-slate-200 overflow-hidden">
                            {user.avatarUrl ? (
                              <Image src={user.avatarUrl} alt={user.fullName} width={32} height={32} className="object-cover" />
                            ) : (
                              user.fullName?.charAt(0) || "U"
                            )}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900">{user.fullName}</div>
                            <div className="text-[11px] text-slate-400">{user.email || "Chưa có email"}</div>
                            {user.createdAt && (
                              <div className="text-[10px] text-slate-400">
                                Tham gia {new Date(user.createdAt).toLocaleDateString("vi-VN")}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Số điện thoại */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700">
                          <Phone className="size-3 text-slate-400" />
                          {formatPhoneNumber(user.phoneNumber?.number)}
                        </span>
                      </td>

                      {/* Vai trò */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        {isAdmin ? (
                          <span className="inline-flex items-center justify-center w-[100px] rounded-md border border-slate-300 bg-slate-800 py-0.5 text-[11px] font-medium text-white text-center whitespace-nowrap shadow-2xs">
                            Quản trị viên
                          </span>
                        ) : isLandlord ? (
                          <span className="inline-flex items-center justify-center w-[100px] rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-800 text-center whitespace-nowrap shadow-2xs">
                            Chủ trọ
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-[100px] rounded-md border border-slate-200/70 bg-slate-50 py-0.5 text-[11px] font-normal text-slate-600 text-center whitespace-nowrap shadow-2xs">
                            Khách thuê
                          </span>
                        )}
                      </td>

                      {/* Quy mô sở hữu */}
                      <td className="py-4 px-3 text-center whitespace-nowrap text-xs">
                        {(user.propertiesCount ?? 0) > 0 || user.listingsCount > 0 ? (
                          <span className="font-semibold text-slate-700">
                            {(user.propertiesCount ?? 0) > 0 ? `${user.propertiesCount} nhà trọ` : ""}
                            {(user.propertiesCount ?? 0) > 0 && user.listingsCount > 0 ? " · " : ""}
                            {user.listingsCount > 0 ? `${user.listingsCount} tin đăng` : ""}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-medium">-</span>
                        )}
                      </td>

                      {/* Số dư ví */}
                      <td className="py-4 px-3 text-right whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-800">
                          {formatCurrency(user.walletBalance || 0)}
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="py-4 px-3 text-center whitespace-nowrap">
                        {user.status === "ACTIVE" ? (
                          <span className="inline-flex items-center justify-center w-[95px] gap-1.5 rounded-md border border-slate-200/80 bg-slate-50 py-0.5 text-[11px] font-medium text-slate-700 text-center whitespace-nowrap shadow-2xs">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-[95px] gap-1.5 rounded-md border border-rose-200/80 bg-rose-50/80 py-0.5 text-[11px] font-medium text-rose-700 text-center whitespace-nowrap shadow-2xs">
                            <span className="size-1.5 rounded-full bg-rose-500" />
                            Đã khóa
                          </span>
                        )}
                      </td>

                      {/* Thao tác (Chỉ giữ lại hành động Khóa/Mở khóa có API thực thi) */}
                      <td className="py-4 pl-3 pr-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => handleToggleBan(user.id, user.status, user.fullName)}
                          disabled={isUpdating || isAdmin}
                          title={
                            isAdmin
                              ? "Không thể khóa tài khoản Quản trị viên"
                              : user.status === "BANNED"
                              ? "Mở khóa tài khoản thành viên này"
                              : "Khóa tài khoản thành viên này"
                          }
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                            user.status === "BANNED"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                          )}
                        >
                          {user.status === "BANNED" ? (
                            <>
                              <Unlock className="size-3 text-emerald-600" />
                              <span>Mở khóa</span>
                            </>
                          ) : (
                            <>
                              <Lock className="size-3 text-slate-400 group-hover:text-rose-500" />
                              <span>Khóa</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Professional Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-500">
          <div>
            Hiển thị{" "}
            <span className="font-semibold text-slate-700">{startItem}</span> -{" "}
            <span className="font-semibold text-slate-700">{endItem}</span> trên tổng số{" "}
            <span className="font-semibold text-slate-700">{data?.total || 0}</span> bản ghi
          </div>

          {data && data.totalPages > 1 && (
            <div className="inline-flex items-center gap-1">
              <button
                disabled={!data.hasPrev}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Trang trước"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="px-2 font-medium text-slate-700">
                {data.page} / {data.totalPages}
              </span>
              <button
                disabled={!data.hasNext}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Trang kế tiếp"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Đang tải danh sách người dùng...</div>}>
      <AdminUsersContent />
    </Suspense>
  );
}
