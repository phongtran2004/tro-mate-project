"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Layers,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  ShieldOff,
  Eye,
  EyeOff,
  AlertCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Crown,
  Gem,
  MoreHorizontal,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminListingsQuery,
  useGetAdminStatsQuery,
  useUpdateListingModerationMutation,
} from "@/store/api/adminApi";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";

const REJECTION_REASONS = [
  "Địa chỉ không có thật hoặc sai vị trí trên bản đồ",
  "Giá ảo (để giá quá thấp để câu khách)",
  "Hình ảnh mờ, dính logo sàn khác hoặc ảnh mạng lừa đảo",
  "Nội dung mô tả sơ sài hoặc chứa thông tin quảng cáo cấm",
  "Phòng đã cho thuê nhưng vẫn để tin",
  "Số điện thoại liên hệ không chính xác hoặc không liên lạc được",
];

function AdminListingsContent() {
  const searchParams = useSearchParams();
  const initialVerified = searchParams.get("verified") || "ALL";
  const initialStatus = searchParams.get("status") || "ALL";
  const initialVip = searchParams.get("vip") || "ALL";
  const initialSearch = searchParams.get("search") || "";

  const [activeTab, setActiveTab] = useState<string>(initialStatus);
  const [vipFilter, setVipFilter] = useState<string>(initialVip);
  const [verifiedFilter, setVerifiedFilter] = useState<string>(initialVerified);
  const [searchTerm, setSearchTerm] = useState<string>(initialSearch);
  const [page, setPage] = useState<number>(1);

  // Sync state if URL search parameters change dynamically
  useEffect(() => {
    const verifiedParam = searchParams.get("verified");
    if (verifiedParam) {
      setVerifiedFilter(verifiedParam);
    }
    const statusParam = searchParams.get("status");
    if (statusParam) {
      setActiveTab(statusParam);
    }
    const vipParam = searchParams.get("vip");
    if (vipParam) {
      setVipFilter(vipParam);
    }
    const searchParam = searchParams.get("search");
    if (searchParam !== null) {
      setSearchTerm(searchParam);
      setPage(1);
    }
  }, [searchParams]);

  // Reject Modal State
  const [rejectTarget, setRejectTarget] = useState<{ id: string; title: string } | null>(null);
  const [hideTarget, setHideTarget] = useState<{ id: string; title: string } | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [customReason, setCustomReason] = useState<string>("");
  const [selectedPresetReason, setSelectedPresetReason] = useState<string>(REJECTION_REASONS[0]);

  const { data: stats, refetch: refetchStats } = useGetAdminStatsQuery();

  const { data, isLoading, refetch: refetchListings } = useGetAdminListingsQuery({
    page,
    limit: 12,
    status: activeTab === "ALL" ? undefined : activeTab,
    vipTier: vipFilter === "ALL" ? undefined : vipFilter,
    isVerified:
      verifiedFilter === "ALL"
        ? undefined
        : verifiedFilter === "VERIFIED"
        ? true
        : false,
    search: searchTerm || undefined,
  });

  const [updateListing, { isLoading: isUpdating }] = useUpdateListingModerationMutation();

  const handleApprove = async (id: string, title: string) => {
    try {
      await updateListing({ id, status: "PUBLISHED" }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã duyệt tin: ${title}`);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể phê duyệt tin");
    }
  };

  const handleToggleVerify = async (id: string, currentStatus: boolean, title: string) => {
    try {
      await updateListing({ id, isVerified: !currentStatus }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(
        !currentStatus
          ? `Đã cấp tích xanh xác thực cho tin: ${title}`
          : `Đã hủy xác thực cho tin: ${title}`
      );
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cập nhật xác thực");
    }
  };

  const handleConfirmHide = async () => {
    if (!hideTarget) return;
    try {
      await updateListing({ id: hideTarget.id, status: "HIDDEN" }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã tạm ẩn tin: ${hideTarget.title}`);
      setHideTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể hạ tin");
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const finalReason = customReason.trim() || selectedPresetReason;

    try {
      await updateListing({
        id: rejectTarget.id,
        status: "REJECTED",
        rejectionReason: finalReason,
      }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã từ chối bài đăng: ${rejectTarget.title}`);
      setRejectTarget(null);
      setCustomReason("");
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể từ chối tin");
    }
  };

  const postTabs = [
    { id: "ALL", label: "Tất cả tin đăng", count: stats?.totalListings || data?.total || 0 },
    { id: "PUBLISHED", label: "Đang hiển thị", count: stats?.publishedListings || 0 },
    { id: "DRAFT", label: "Bản nháp", count: stats?.draftListings || 0 },
    { id: "PENDING", label: "Chờ duyệt", count: stats?.pendingListings || 0, alert: (stats?.pendingListings || 0) > 0 },
    { id: "HIDDEN", label: "Đã tạm ẩn", count: stats?.hiddenListings || 0 },
    { id: "EXPIRED", label: "Đã hết hạn", count: stats?.expiredListings || 0 },
    { id: "REJECTED", label: "Bị từ chối", count: stats?.rejectedListings || 0 },
  ];

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {/* Header đồng bộ /quan-ly */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Quản lý tin đăng
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Phê duyệt bài đăng mới, thẩm định cấp tích xanh xác thực và xử lý vi phạm nội dung toàn sàn.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Tổng số: <strong className="text-slate-900 font-bold text-sm">{data?.total || 0}</strong> tin đăng
        </div>
      </div>

      {/* Tabs có bổ sung Số đếm (Counter Badge) */}
      <div className="flex flex-wrap items-center gap-2">
        {postTabs.map((tab) => {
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
                    : tab.alert && tab.count > 0
                    ? "bg-rose-100 text-rose-700"
                    : "bg-slate-100 text-slate-500"
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search and Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Nhập mã tin, tiêu đề, chủ trọ hoặc số điện thoại..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
          />
        </div>

        <div>
          <select
            value={vipFilter}
            onChange={(e) => {
              setVipFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-700 outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 cursor-pointer"
          >
            <option value="ALL">Mọi hạng VIP</option>
            <option value="VIP_DIAMOND">VIP Kim Cương</option>
            <option value="VIP_GOLD">VIP Vàng</option>
            <option value="VIP_SILVER">VIP Bạc</option>
            <option value="NORMAL">Tin thường</option>
          </select>
        </div>

        <div>
          <select
            value={verifiedFilter}
            onChange={(e) => {
              setVerifiedFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-700 outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 cursor-pointer"
          >
            <option value="ALL">Mọi trạng thái xác thực</option>
            <option value="VERIFIED">Đã xác thực (Tích xanh)</option>
            <option value="UNVERIFIED">Chưa có tích xanh</option>
          </select>
        </div>
      </div>

      {/* Listings Table - Chống rớt dòng 100% với whitespace-nowrap */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto min-h-[360px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold text-xs">
              <tr>
                <th className="py-3.5 pl-4 pr-3">Bài đăng</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Chủ trọ / Liên hệ</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Giá thuê</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Hạng VIP</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Xác thực</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Trạng thái</th>
                <th className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Đang tải dữ liệu tin đăng...
                  </td>
                </tr>
              ) : data?.items?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Không tìm thấy bài đăng nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                data?.items?.map((item, index) => (
                  <tr key={item.id} className="group hover:bg-[#f8fafc] transition-colors">
                    {/* Cột 1: Bài đăng (Giới hạn max-w để nhường chỗ cho các cột badge) */}
                    <td className="py-4 pl-4 pr-3 max-w-[300px]">
                      <div className="flex items-center gap-3">
                        <div className="size-11 shrink-0 rounded-lg bg-slate-100 overflow-hidden relative border border-slate-200">
                          {item.images?.[0]?.imageUrl ? (
                            <Image
                              src={item.images[0].imageUrl}
                              alt={item.title}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
                              Ảnh trống
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/phong-tro/${item.id}`}
                            target="_blank"
                            className="font-bold text-xs text-slate-900 hover:text-[#e03c31] truncate block transition-colors"
                          >
                            {item.title}
                          </Link>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                            <span className="font-mono text-slate-500">#{item.id.slice(-8)}</span>
                            <span>•</span>
                            <span>{item.room?.property?.district || "Hà Nội"}</span>
                            <span>•</span>
                            <span>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</span>
                          </div>
                          {item.rejectionReason && item.status === "REJECTED" && (
                            <p className="mt-0.5 truncate text-[11px] font-medium text-rose-600">
                              Lý do: {item.rejectionReason}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Cột 2: Chủ trọ / Liên hệ */}
                    <td className="py-4 px-3 whitespace-nowrap">
                      <div className="text-xs font-bold text-slate-900">{item.poster.fullName}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {item.poster.phoneNumber?.number || "Chưa có SĐT"}
                      </div>
                    </td>

                    {/* Cột 3: Giá thuê (Đơn giản, sạch sẽ, bỏ dòng cọc thừa) */}
                    <td className="py-4 px-3 whitespace-nowrap">
                      <div className="text-xs font-bold text-slate-900">{formatCurrency(item.rentalPrice)}</div>
                    </td>

                    {/* Cột 4: Hạng VIP */}
                    <td className="py-4 px-3 whitespace-nowrap">
                      {item.vipTier === "VIP_DIAMOND" && (
                        <span className="inline-flex items-center justify-center w-[115px] gap-1 whitespace-nowrap rounded-md border border-rose-200/70 bg-rose-50/60 py-0.5 text-[11px] font-medium text-rose-800 text-center shadow-2xs">
                          <Gem className="size-3 shrink-0 text-rose-600" />
                          <span>VIP Kim Cương</span>
                        </span>
                      )}
                      {item.vipTier === "VIP_GOLD" && (
                        <span className="inline-flex items-center justify-center w-[115px] gap-1 whitespace-nowrap rounded-md border border-amber-200/70 bg-amber-50/60 py-0.5 text-[11px] font-medium text-amber-800 text-center shadow-2xs">
                          <Crown className="size-3 shrink-0 text-amber-600" />
                          <span>VIP Vàng</span>
                        </span>
                      )}
                      {item.vipTier === "VIP_SILVER" && (
                        <span className="inline-flex items-center justify-center w-[115px] gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <ShieldCheck className="size-3 shrink-0 text-slate-500" />
                          <span>VIP Bạc</span>
                        </span>
                      )}
                      {(!item.vipTier || item.vipTier === "NORMAL") && (
                        <span className="inline-flex items-center justify-center w-[115px] whitespace-nowrap rounded-md border border-slate-200/70 bg-slate-50 py-0.5 text-[11px] font-normal text-slate-500 text-center shadow-2xs">
                          Tin Thường
                        </span>
                      )}
                    </td>

                    {/* Cột 5: Xác thực */}
                    <td className="py-4 px-3 whitespace-nowrap">
                      {item.isVerified ? (
                        <span className="inline-flex items-center justify-center w-[100px] gap-1 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 py-0.5 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                          <span>Xác thực</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs pl-8">-</span>
                      )}
                    </td>

                    {/* Cột 6: Trạng thái */}
                    <td className="py-4 px-3 whitespace-nowrap">
                      {item.status === "PUBLISHED" && (
                        <span className="inline-flex items-center justify-center w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 py-0.5 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                          <span>Đang hiển thị</span>
                        </span>
                      )}
                      {item.status === "PENDING" && (
                        <span className="inline-flex items-center justify-center w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-amber-200/80 bg-amber-50/70 py-0.5 text-[11px] font-medium text-amber-700 text-center shadow-2xs">
                          <span className="size-1.5 rounded-full bg-amber-500 shrink-0"></span>
                          <span>Chờ duyệt</span>
                        </span>
                      )}
                      {item.status === "REJECTED" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-rose-200/80 bg-rose-50/70 py-0.5 text-[11px] font-medium text-rose-700 text-center shadow-2xs">
                          Bị từ chối
                        </span>
                      )}
                      {item.status === "HIDDEN" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-600 text-center shadow-2xs">
                          Đã tạm ẩn
                        </span>
                      )}
                      {item.status === "EXPIRED" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-500 text-center shadow-2xs">
                          Đã hết hạn
                        </span>
                      )}
                      {item.status === "DRAFT" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-600 text-center shadow-2xs">
                          Bản nháp
                        </span>
                      )}
                    </td>

                    {/* Cột 7: Hành động - Tối giản, gọn gàng với Xem bài & Menu thao tác 3 chấm */}
                    <td className="py-4 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {/* Xem bài đăng trên sàn */}
                        <a
                          href={`/phong-tro/${item.id}`}
                          target="_blank"
                          title="Xem bài đăng trên sàn tìm phòng"
                          className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 transition-colors shadow-2xs"
                        >
                          <ExternalLink className="size-3.5" />
                        </a>

                        {/* Menu thao tác mở rộng */}
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId(openMenuId === item.id ? null : item.id);
                            }}
                            className={cn(
                              "flex size-7 items-center justify-center rounded-md border transition-colors shadow-2xs cursor-pointer",
                              openMenuId === item.id
                                ? "border-slate-400 bg-slate-100 text-slate-900"
                                : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
                            )}
                            title="Thao tác khác"
                          >
                            <MoreHorizontal className="size-3.5" />
                          </button>

                          {openMenuId === item.id && (
                            <>
                              <div
                                className="fixed inset-0 z-20 cursor-default"
                                onClick={() => setOpenMenuId(null)}
                              />
                              <div
                                className={cn(
                                  "absolute right-0 z-30 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl text-left text-xs divide-y divide-slate-100",
                                  index >= (data?.items?.length ?? 0) - 3
                                    ? "bottom-full mb-1.5"
                                    : "top-full mt-1.5"
                                )}
                              >
                                <div className="space-y-0.5 pb-1">
                                  {/* Phê duyệt nhanh nếu chưa hiển thị */}
                                  {item.status !== "PUBLISHED" && (
                                    <button
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        handleApprove(item.id, item.title);
                                      }}
                                      disabled={isUpdating}
                                      className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                                    >
                                      <CheckCircle2 className="size-3.5 text-slate-400 group-hover:text-slate-600 shrink-0 transition-colors" />
                                      <span>Phê duyệt tin đăng</span>
                                    </button>
                                  )}

                                  {/* Cấp / Hủy xác thực */}
                                  <button
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      handleToggleVerify(item.id, item.isVerified, item.title);
                                    }}
                                    disabled={isUpdating}
                                    className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                                  >
                                    {item.isVerified ? (
                                      <>
                                        <ShieldOff className="size-3.5 text-slate-400 group-hover:text-slate-600 shrink-0 transition-colors" />
                                        <span>Bỏ tích xanh xác thực</span>
                                      </>
                                    ) : (
                                      <>
                                        <ShieldCheck className="size-3.5 text-slate-400 group-hover:text-slate-600 shrink-0 transition-colors" />
                                        <span>Cấp tích xanh xác thực</span>
                                      </>
                                    )}
                                  </button>

                                  {/* Tạm ẩn bài */}
                                  {item.status === "PUBLISHED" && (
                                    <button
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setHideTarget({ id: item.id, title: item.title });
                                      }}
                                      disabled={isUpdating}
                                      className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                                    >
                                      <EyeOff className="size-3.5 text-slate-400 group-hover:text-slate-600 shrink-0 transition-colors" />
                                      <span>Tạm ẩn bài đăng</span>
                                    </button>
                                  )}
                                </div>

                                {/* Nút hạ bài / từ chối vi phạm */}
                                {item.status !== "REJECTED" && (
                                  <div className="pt-1">
                                    <button
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setRejectTarget({ id: item.id, title: item.title });
                                      }}
                                      disabled={isUpdating}
                                      className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                                    >
                                      <XCircle className="size-3.5 text-rose-500 group-hover:text-rose-600 shrink-0 transition-colors" />
                                      <span>Từ chối / Hạ bài vi phạm</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Professional Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-500">
          <div>
            Hiển thị{" "}
            <span className="font-semibold text-slate-700">
              {data && data.total > 0 ? (data.page - 1) * data.limit + 1 : 0}
            </span>{" "}
            -{" "}
            <span className="font-semibold text-slate-700">
              {data ? Math.min(data.page * data.limit, data.total) : 0}
            </span>{" "}
            trên tổng số{" "}
            <span className="font-semibold text-slate-700">{data?.total || 0}</span> tin đăng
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

      {/* Reject Modal */}
      {rejectTarget && (
        <Modal
          isOpen={true}
          onClose={() => setRejectTarget(null)}
          title="Từ chối / Hạ bài đăng vi phạm"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              Bạn đang từ chối duyệt bài: <strong className="text-slate-900">{rejectTarget.title}</strong>
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Chọn lý do vi phạm phổ biến:
              </label>
              <div className="space-y-1.5">
                {REJECTION_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      selectedPresetReason === reason
                        ? "bg-red-50/70 border-red-200 text-red-900 font-medium"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="presetReason"
                      value={reason}
                      checked={selectedPresetReason === reason}
                      onChange={() => setSelectedPresetReason(reason)}
                      className="mt-0.5 accent-[#e03c31]"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hoặc nhập lý do cụ thể khác:
              </label>
              <textarea
                rows={3}
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Nhập lý do chi tiết gửi đến chủ trọ..."
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={isUpdating}
                className="px-3.5 py-1.5 rounded-md bg-[#e03c31] hover:bg-[#c82b21] text-white font-semibold text-xs transition-colors shadow-xs"
              >
                Xác nhận từ chối
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Hide Modal */}
      {hideTarget && (
        <Modal
          isOpen={true}
          onClose={() => setHideTarget(null)}
          title="Tạm ẩn bài đăng khỏi sàn"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Bạn có chắc chắn muốn tạm ẩn bài đăng <strong className="text-slate-900">{hideTarget.title}</strong>?
            </p>
            <p className="text-[11px] text-slate-500 bg-amber-50 border border-amber-200/80 p-2.5 rounded-lg">
              Bài đăng sẽ chuyển sang trạng thái <strong>Đã tạm ẩn</strong> và không còn xuất hiện trên sàn tìm kiếm.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setHideTarget(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmHide}
                disabled={isUpdating}
                className="px-3.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors shadow-xs cursor-pointer"
              >
                Xác nhận tạm ẩn
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function AdminListingsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Đang tải dữ liệu tin đăng...</div>}>
      <AdminListingsContent />
    </Suspense>
  );
}
