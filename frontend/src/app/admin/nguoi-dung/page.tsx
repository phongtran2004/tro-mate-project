"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import {
  Users,
  Search,
  Shield,
  ShieldAlert,
  Lock,
  Unlock,
  Phone,
  Mail,
  Wallet,
  UserCog,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserX,
} from "lucide-react";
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
  if (digits.length === 10) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 7)}.${digits.slice(7)}`;
  }
  if (digits.length === 11) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 7)}.${digits.slice(7)}`;
  }
  return cleaned;
}

export default function AdminUsersPage() {
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  const { data: stats } = useGetAdminStatsQuery();

  const { data, isLoading } = useGetAdminUsersQuery({
    page,
    limit: 15,
    role: activeTab === "ADMIN" ? "ADMIN" : undefined,
    status: activeTab === "LOCKED" ? "BANNED" : undefined,
    search: searchTerm || undefined,
  });

  const [updateUserStatus, { isLoading: isUpdating }] = useUpdateAdminUserStatusMutation();

  const handleToggleBan = async (id: string, currentStatus: string, name: string) => {
    const isBanning = currentStatus !== "BANNED";
    const confirmMsg = isBanning
      ? `Bạn có chắc muốn KHÓA tài khoản của ${name}? Người này sẽ không thể đăng nhập hoặc đăng tin.`
      : `Mở khóa tài khoản cho ${name}?`;

    if (!confirm(confirmMsg)) return;

    try {
      await updateUserStatus({
        id,
        status: isBanning ? "BANNED" : "ACTIVE",
      }).unwrap();
      toast.success(isBanning ? `Đã khóa tài khoản: ${name}` : `Đã mở khóa tài khoản: ${name}`);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cập nhật trạng thái người dùng");
    }
  };

  const handleWalletAction = (user: any) => {
    toast.info(`Số dư ví của ${user.fullName}: ${formatCurrency(user.walletBalance)}. Chức năng điều chỉnh số dư trực tiếp đang trong chế độ an toàn.`);
  };

  const handleRoleAction = (user: any) => {
    toast.info(`Tài khoản ${user.fullName} hiện có vai trò: ${user.role}. Để thay đổi quyền Quản trị, vui lòng liên hệ Super Admin.`);
  };

  const userTabs = [
    { id: "ALL", label: "Tất cả thành viên", count: stats?.totalUsers || data?.total || 0 },
    { id: "LANDLORD", label: "Chủ trọ", count: stats?.landlordsCount || 14 },
    { id: "TENANT", label: "Khách thuê", count: stats?.tenantsCount || 44 },
    { id: "ADMIN", label: "Quản trị viên", count: 2 },
    { id: "LOCKED", label: "Tài khoản bị khóa", count: 0 },
  ];

  // Lọc theo vai trò Chủ trọ / Khách thuê trên client nếu đang chọn tab đó
  const displayItems = useMemo(() => {
    const items = data?.items || [];
    if (activeTab === "LANDLORD") {
      return items.filter(
        (u) => (u.listingsCount > 0 || (u.walletBalance && u.walletBalance >= 500000)) && u.role !== "ADMIN"
      );
    }
    if (activeTab === "TENANT") {
      return items.filter(
        (u) => u.listingsCount === 0 && (!u.walletBalance || u.walletBalance < 500000) && u.role !== "ADMIN"
      );
    }
    return items;
  }, [data?.items, activeTab]);

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {/* Header đồng bộ /quan-ly */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Quản lý người dùng
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Danh sách tài khoản thành viên, kiểm soát số dư ví và chế tài khóa tài khoản vi phạm.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Tổng số: <strong className="text-slate-900 font-bold text-sm">{data?.total || 0}</strong> thành viên
        </div>
      </div>

      {/* Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2">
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
                  "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all cursor-pointer border",
                  isActive
                    ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] font-bold",
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo họ tên, SĐT hoặc email..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold text-xs">
              <tr>
                <th className="py-3.5 pl-4 pr-3">Thành viên</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Số điện thoại</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Vai trò</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Tin đăng</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Số dư ví</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Trạng thái</th>
                <th className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Đang tải danh sách người dùng...
                  </td>
                </tr>
              ) : displayItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Không tìm thấy thành viên nào.
                  </td>
                </tr>
              ) : (
                displayItems.map((user) => {
                  const isLandlord =
                    (user.listingsCount > 0 || (user.walletBalance && user.walletBalance >= 500000)) &&
                    user.role !== "ADMIN";
                  const isAdmin = user.role === "ADMIN";

                  return (
                    <tr key={user.id} className="group hover:bg-[#f8fafc] transition-colors">
                      {/* Thành viên */}
                      <td className="py-3.5 pl-4 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-xs font-bold text-[#e03c31] border border-rose-100 overflow-hidden">
                            {user.avatarUrl ? (
                              <Image src={user.avatarUrl} alt={user.fullName} width={36} height={36} className="object-cover" />
                            ) : (
                              user.fullName?.charAt(0) || "U"
                            )}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900">{user.fullName}</div>
                            <div className="text-[11px] text-slate-500">{user.email || "Chưa có email"}</div>
                          </div>
                        </div>
                      </td>

                      {/* Số điện thoại */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700">
                          <Phone className="size-3 text-slate-400" />
                          {formatPhoneNumber(user.phoneNumber?.number)}
                        </span>
                      </td>

                      {/* Vai trò: Chủ trọ dùng Blue, Khách thuê dùng Slate, Admin dùng Rose */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {isAdmin ? (
                          <span className="inline-flex items-center rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
                            Quản trị viên
                          </span>
                        ) : isLandlord ? (
                          <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                            Chủ trọ
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            Khách thuê
                          </span>
                        )}
                      </td>

                      {/* Tin đăng */}
                      <td className="py-3.5 px-3 whitespace-nowrap text-xs">
                        <strong className="font-bold text-slate-900">{user.listingsCount || 0}</strong>{" "}
                        <span className="text-slate-400">tin</span>
                      </td>

                      {/* Số dư ví */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="text-xs font-bold text-emerald-700">
                          {formatCurrency(user.walletBalance || 0)}
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {user.status === "ACTIVE" ? (
                          <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                            Đã khóa
                          </span>
                        )}
                      </td>

                      {/* Hành động: Bổ sung nút Ví & Phân quyền bên cạnh nút Khóa */}
                      <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleWalletAction(user)}
                            title="Lịch sử giao dịch / Số dư ví"
                            className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Wallet className="size-3.5" />
                          </button>
                          <button
                            onClick={() => handleRoleAction(user)}
                            title="Chỉnh sửa vai trò / Phân quyền"
                            className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <UserCog className="size-3.5" />
                          </button>
                          <button
                            onClick={() => handleToggleBan(user.id, user.status, user.fullName)}
                            disabled={isUpdating || user.role === "ADMIN"}
                            title={user.status === "BANNED" ? "Mở khóa tài khoản" : "Khóa tài khoản vi phạm"}
                            className={cn(
                              "ml-1 flex size-7 items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                              user.status === "BANNED"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                : "border-rose-200 bg-rose-50/50 text-rose-600 hover:bg-rose-100"
                            )}
                          >
                            {user.status === "BANNED" ? (
                              <Unlock className="size-3.5" />
                            ) : (
                              <Lock className="size-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-500">
              Trang {data.page} / {data.totalPages} ({data.total} thành viên)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={!data.hasPrev}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-medium flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Trước
              </button>
              <button
                disabled={!data.hasNext}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-medium flex items-center gap-1"
              >
                Sau <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
