"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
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
  Clock,
  FileText,
  Bot,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminListingsQuery,
  useGetAdminStatsQuery,
  useUpdateListingModerationMutation,
  type AdminListing,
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

  const [mainMode, setMainMode] = useState<"LISTINGS" | "VERIFICATIONS">(
    initialVerified && initialVerified !== "ALL" ? "VERIFICATIONS" : "LISTINGS"
  );
  const [activeTab, setActiveTab] = useState<string>(initialStatus);
  const [dossierTab, setDossierTab] = useState<string>(
    initialVerified === "PENDING"
      ? "PENDING"
      : initialVerified === "VERIFIED"
      ? "VERIFIED"
      : initialVerified === "REJECTED"
      ? "REJECTED"
      : "ALL"
  );
  const [vipFilter, setVipFilter] = useState<string>(initialVip);
  const [searchTerm, setSearchTerm] = useState<string>(initialSearch);
  const [page, setPage] = useState<number>(1);

  // Sync state if URL search parameters change dynamically
  useEffect(() => {
    const verifiedParam = searchParams.get("verified");
    if (verifiedParam && verifiedParam !== "ALL") {
      setMainMode("VERIFICATIONS");
      setDossierTab(verifiedParam);
    }
    const statusParam = searchParams.get("status");
    if (statusParam) {
      setMainMode("LISTINGS");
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

  // AI Moderation Inspection State
  const [aiTarget, setAiTarget] = useState<AdminListing | null>(null);

  // Reject Modal State
  const [rejectTarget, setRejectTarget] = useState<{ id: string; title: string } | null>(null);
  const [hideTarget, setHideTarget] = useState<{ id: string; title: string } | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [customReason, setCustomReason] = useState<string>("");
  const [selectedPresetReason, setSelectedPresetReason] = useState<string>(REJECTION_REASONS[0]);

  const { data: stats, refetch: refetchStats } = useGetAdminStatsQuery();

  const queryParams = useMemo(() => {
    if (mainMode === "VERIFICATIONS") {
      return {
        page,
        limit: 12,
        vipTier: vipFilter === "ALL" ? undefined : vipFilter,
        verificationStatus: dossierTab === "ALL" ? "ALL_DOSSIERS" : dossierTab,
        search: searchTerm || undefined,
      };
    }
    return {
      page,
      limit: 12,
      status: activeTab === "ALL" ? undefined : activeTab,
      vipTier: vipFilter === "ALL" ? undefined : vipFilter,
      search: searchTerm || undefined,
    };
  }, [mainMode, page, activeTab, dossierTab, vipFilter, searchTerm]);

  const { data, isLoading, refetch: refetchListings } = useGetAdminListingsQuery(queryParams);

  const [dossierTarget, setDossierTarget] = useState<AdminListing | null>(null);
  const [dossierRejectReason, setDossierRejectReason] = useState<string>("");
  const [isRejectingDossier, setIsRejectingDossier] = useState<boolean>(false);

  const [updateListing, { isLoading: isUpdating }] = useUpdateListingModerationMutation();

  // Optimistic UI state cho phản hồi tức thì 0ms khi Admin bấm Duyệt / Từ chối / Ẩn
  const [optimisticListingStatus, setOptimisticListingStatus] = useState<
    Record<string, { status: string; rejectionReason?: string }>
  >({});

  const handleApprove = async (id: string, title: string) => {
    // Phản hồi tức thì 0ms trên UI Admin
    setOptimisticListingStatus((prev) => ({
      ...prev,
      [id]: { status: "PUBLISHED" },
    }));

    try {
      await updateListing({ id, status: "PUBLISHED" }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã duyệt tin: ${title}`);
    } catch (err: any) {
      setOptimisticListingStatus((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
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

  const handleApproveDossier = async (id: string, title: string) => {
    try {
      await updateListing({
        id,
        isVerified: true,
        verificationStatus: "VERIFIED",
      }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã phê duyệt tích xanh xác minh chính chủ cho tin: ${title}`);
      setDossierTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cấp tích xanh");
    }
  };

  const handleRejectDossier = async (id: string, title: string) => {
    try {
      await updateListing({
        id,
        verificationStatus: "REJECTED",
        verificationRejectionReason: dossierRejectReason.trim() || "Hồ sơ giấy tờ chưa đáp ứng tiêu chuẩn xác minh",
      }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã từ chối hồ sơ xác minh cho tin: ${title}`);
      setDossierTarget(null);
      setIsRejectingDossier(false);
      setDossierRejectReason("");
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể từ chối hồ sơ");
    }
  };

  const handleConfirmHide = async () => {
    if (!hideTarget) return;
    const targetId = hideTarget.id;
    const targetTitle = hideTarget.title;

    setOptimisticListingStatus((prev) => ({
      ...prev,
      [targetId]: { status: "HIDDEN" },
    }));
    setHideTarget(null);

    try {
      await updateListing({ id: targetId, status: "HIDDEN" }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã tạm ẩn tin: ${targetTitle}`);
    } catch (err: any) {
      setOptimisticListingStatus((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      toast.error(err?.data?.message || "Không thể hạ tin");
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const finalReason = customReason.trim() || selectedPresetReason;
    const targetId = rejectTarget.id;
    const targetTitle = rejectTarget.title;

    // Phản hồi tức thì 0ms trên UI Admin
    setOptimisticListingStatus((prev) => ({
      ...prev,
      [targetId]: { status: "REJECTED", rejectionReason: finalReason },
    }));
    setRejectTarget(null);
    setCustomReason("");

    try {
      await updateListing({
        id: targetId,
        status: "REJECTED",
        rejectionReason: finalReason,
      }).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã từ chối bài đăng: ${targetTitle}`);
    } catch (err: any) {
      setOptimisticListingStatus((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      toast.error(err?.data?.message || "Không thể từ chối tin");
    }
  };

  const postTabs = [
    { id: "ALL", label: "Tất cả tin đăng", count: stats?.totalListings || 0 },
    { id: "PUBLISHED", label: "Đang hiển thị", count: stats?.publishedListings || 0 },
    { id: "PENDING", label: "Chờ duyệt", count: stats?.pendingListings || 0, alert: (stats?.pendingListings || 0) > 0 },
    { id: "REJECTED", label: "Bị từ chối", count: stats?.rejectedListings || 0 },
    { id: "HIDDEN", label: "Đã tạm ẩn", count: stats?.hiddenListings || 0 },
    { id: "EXPIRED", label: "Đã hết hạn", count: stats?.expiredListings || 0 },
    { id: "DRAFT", label: "Bản nháp", count: stats?.draftListings || 0 },
  ];

  const dossierTabs = [
    { id: "ALL", label: "Tất cả hồ sơ", count: stats?.totalDossiersCount || 0 },
    { id: "PENDING", label: "Chờ thẩm định", count: stats?.pendingVerificationsCount || 0, alert: (stats?.pendingVerificationsCount || 0) > 0 },
    { id: "VERIFIED", label: "Đã cấp tích xanh", count: stats?.verifiedListings || 0 },
    { id: "REJECTED", label: "Bị từ chối hồ sơ", count: stats?.rejectedVerificationsCount || 0 },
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
          Tổng số: <strong className="text-slate-900 font-bold text-sm">{data?.total || 0}</strong> {mainMode === "VERIFICATIONS" ? "hồ sơ" : "tin đăng"}
        </div>
      </div>

      {/* 2 Tab Lớn Điều Hướng: Phong cách Segmented Pill đồng bộ hệ thống */}
      <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
        <button
          onClick={() => {
            setMainMode("LISTINGS");
            setPage(1);
          }}
          className={cn(
            "flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            mainMode === "LISTINGS"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          )}
        >
          <Layers className="size-3.5 text-slate-500" />
          <span>Kiểm duyệt bài đăng</span>
          <span
            className={cn(
              "rounded-full px-1.5 py-0.2 text-[10px] font-bold",
              mainMode === "LISTINGS"
                ? "bg-slate-100 text-slate-700"
                : "bg-slate-200 text-slate-600"
            )}
          >
            {stats?.totalListings || 0}
          </span>
        </button>

        <button
          onClick={() => {
            setMainMode("VERIFICATIONS");
            setPage(1);
          }}
          className={cn(
            "flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            mainMode === "VERIFICATIONS"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          )}
        >
          <ShieldCheck className="size-3.5 text-slate-500" />
          <span>Thẩm định hồ sơ tích xanh</span>
          {(stats?.pendingVerificationsCount || 0) > 0 ? (
            <span className="rounded-full px-1.5 py-0.2 text-[10px] font-bold bg-rose-100 text-rose-700">
              {stats?.pendingVerificationsCount} chờ duyệt
            </span>
          ) : (
            <span
              className={cn(
                "rounded-full px-1.5 py-0.2 text-[10px] font-bold",
                mainMode === "VERIFICATIONS"
                  ? "bg-slate-100 text-slate-700"
                  : "bg-slate-200 text-slate-600"
              )}
            >
              {stats?.totalDossiersCount || 0}
            </span>
          )}
        </button>
      </div>

      {/* Sub Tabs tương ứng với Mode đã chọn */}
      <div className="flex flex-wrap items-center gap-2">
        {mainMode === "LISTINGS" ? (
          postTabs.map((tab) => {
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
          })
        ) : (
          dossierTabs.map((tab) => {
            const isActive = dossierTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setDossierTab(tab.id);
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
          })
        )}
      </div>

      {/* Search and Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="relative sm:col-span-2 md:col-span-3">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={
              mainMode === "VERIFICATIONS"
                ? "Tìm mã tin, tiêu đề, tên chủ trọ hoặc SĐT người nộp hồ sơ..."
                : "Nhập mã tin, tiêu đề, chủ trọ hoặc số điện thoại..."
            }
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
      </div>

      {/* Banner thông báo hồ sơ chờ duyệt nếu có (chỉ hiện khi đang ở tab Kiểm duyệt bài đăng) */}
      {mainMode === "LISTINGS" && (stats?.pendingVerificationsCount || 0) > 0 && (
        <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
          <div className="flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Hệ thống hiện có <strong>{stats?.pendingVerificationsCount}</strong> hồ sơ xin cấp tích xanh chính chủ đang chờ thẩm định.
            </span>
          </div>
          <button
            onClick={() => {
              setMainMode("VERIFICATIONS");
              setDossierTab("PENDING");
              setPage(1);
            }}
            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold text-[11px] transition-colors cursor-pointer shadow-2xs"
          >
            Chuyển sang Thẩm định hồ sơ
          </button>
        </div>
      )}

      {/* Listings Table - Chống rớt dòng 100% với whitespace-nowrap */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto min-h-[360px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold text-xs">
              {mainMode === "VERIFICATIONS" ? (
                <tr>
                  <th className="py-3.5 pl-4 pr-3">Bài đăng</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Chủ trọ nộp hồ sơ</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Hồ sơ / Giấy tờ đính kèm</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Trạng thái tích xanh</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Trạng thái tin</th>
                  <th className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">Hành động</th>
                </tr>
              ) : (
                <tr>
                  <th className="py-3.5 pl-4 pr-3">Bài đăng</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Chủ trọ / Liên hệ</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Giá thuê</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Hạng VIP</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Xác thực</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Trạng thái</th>
                  <th className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">Hành động</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={mainMode === "VERIFICATIONS" ? 6 : 7} className="py-12 text-center text-slate-400">
                    Đang tải dữ liệu {mainMode === "VERIFICATIONS" ? "hồ sơ xác minh..." : "tin đăng..."}
                  </td>
                </tr>
              ) : data?.items?.length === 0 ? (
                <tr>
                  <td colSpan={mainMode === "VERIFICATIONS" ? 6 : 7} className="py-12 text-center text-slate-400">
                    {mainMode === "VERIFICATIONS"
                      ? "Không tìm thấy hồ sơ xác thực nào phù hợp với bộ lọc."
                      : "Không tìm thấy bài đăng nào phù hợp với bộ lọc."}
                  </td>
                </tr>
              ) : (
                data?.items?.map((item, index) => {
                  if (mainMode === "VERIFICATIONS") {
                    return (
                      <tr key={item.id} className="group hover:bg-[#f8fafc] transition-colors">
                      {/* Cột 1: Bài đăng */}
                      <td className="py-4 pl-4 pr-3 max-w-[280px]">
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
                              <span>{formatCurrency(item.rentalPrice)}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Cột 2: Chủ trọ nộp hồ sơ */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="text-xs font-bold text-slate-900">{item.poster.fullName}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {item.poster.phoneNumber?.number || "Chưa có SĐT"}
                        </div>
                        {item.verificationSubmittedAt && (
                          <div className="mt-1 text-[10px] text-slate-500 flex items-center gap-1">
                            <Clock className="size-2.5 text-slate-400" />
                            <span>Nộp: {new Date(item.verificationSubmittedAt).toLocaleDateString("vi-VN")}</span>
                          </div>
                        )}
                      </td>

                      {/* Cột 3: Hồ sơ / Ghi chú đính kèm */}
                      <td className="py-4 px-3 max-w-[240px]">
                        {item.verificationNote ? (
                          <button
                            onClick={() => setDossierTarget(item)}
                            className="text-left group flex items-start gap-1.5 p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer w-full"
                            title="Bấm để xem chi tiết toàn bộ hồ sơ"
                          >
                            <FileText className="size-3.5 text-slate-500 shrink-0 mt-0.5" />
                            <span className="text-[11px] text-slate-700 line-clamp-2 leading-snug">
                              {item.verificationNote}
                            </span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Không có ghi chú</span>
                        )}
                      </td>

                      {/* Cột 4: Kết quả tích xanh */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        {item.verificationStatus === "PENDING" ? (
                          <span className="inline-flex items-center justify-center w-[110px] gap-1 whitespace-nowrap rounded-md border border-amber-200/80 bg-amber-50/70 py-0.5 text-[11px] font-medium text-amber-700 shadow-2xs">
                            <Clock className="size-3 text-amber-500" />
                            <span>Chờ thẩm định</span>
                          </span>
                        ) : item.isVerified || item.verificationStatus === "VERIFIED" ? (
                          <span className="inline-flex items-center justify-center w-[110px] gap-1 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
                            <CheckCircle2 className="size-3 text-emerald-600" />
                            <span>Đã cấp tích xanh</span>
                          </span>
                        ) : item.verificationStatus === "REJECTED" ? (
                          <div>
                            <span
                              className="inline-flex items-center justify-center w-[110px] gap-1 whitespace-nowrap rounded-md border border-rose-200/80 bg-rose-50/70 py-0.5 text-[11px] font-medium text-rose-700 shadow-2xs"
                              title={item.verificationRejectionReason ? `Lý do: ${item.verificationRejectionReason}` : undefined}
                            >
                              <XCircle className="size-3 text-rose-500" />
                              <span>Bị từ chối hồ sơ</span>
                            </span>
                            {item.verificationRejectionReason && (
                              <p className="mt-0.5 text-[10px] font-medium text-rose-600 truncate max-w-[140px]" title={item.verificationRejectionReason}>
                                Lý do: {item.verificationRejectionReason}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs pl-8">-</span>
                        )}
                      </td>

                      {/* Cột 5: Trạng thái tin */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        {item.status === "PUBLISHED" ? (
                          <span className="inline-flex items-center justify-center w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
                            <span className="size-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                            <span>Đang hiển thị</span>
                          </span>
                        ) : item.status === "PENDING" ? (
                          <span className="inline-flex items-center justify-center w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-amber-200/80 bg-amber-50/70 py-0.5 text-[11px] font-medium text-amber-700 shadow-2xs">
                            <span className="size-1.5 rounded-full bg-amber-500 shrink-0"></span>
                            <span>Chờ duyệt bài</span>
                          </span>
                        ) : item.status === "REJECTED" ? (
                          <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-rose-200/80 bg-rose-50/70 py-0.5 text-[11px] font-medium text-rose-700 shadow-2xs">
                            Bị từ chối tin
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
                            {item.status}
                          </span>
                        )}
                      </td>

                      {/* Cột 6: Hành động thẩm định */}
                      <td className="py-4 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={`/phong-tro/${item.id}`}
                            target="_blank"
                            title="Xem bài đăng trên sàn tìm phòng"
                            className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 transition-colors shadow-2xs"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>

                          <button
                            onClick={() => setDossierTarget(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
                          >
                            <FileText className="size-3.5 text-slate-500" />
                            <span>Thẩm định hồ sơ</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  }

                  const effectiveStatus = optimisticListingStatus[item.id]?.status || item.status;
                  const effectiveRejectionReason = optimisticListingStatus[item.id]?.rejectionReason ?? item.rejectionReason;

                  return (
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
                          {effectiveRejectionReason && effectiveStatus === "REJECTED" && (
                            <p className="mt-0.5 truncate text-[11px] font-medium text-rose-600" title={`Lý do từ chối tin: ${effectiveRejectionReason}`}>
                              Lý do: {effectiveRejectionReason}
                            </p>
                          )}

                          {/* AI Moderation Pre-check Badge */}
                          {item.aiTrustScore !== undefined && item.aiTrustScore !== null && (
                            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setAiTarget(item)}
                                className={cn(
                                  "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer hover:opacity-90 shadow-2xs",
                                  item.aiTrustScore >= 80
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                    : item.aiTrustScore >= 50
                                    ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                                    : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                                )}
                                title="Xem báo cáo thẩm định AI Tro-Mate"
                              >
                                <Sparkles className="size-2.5" />
                                <span>AI: {item.aiTrustScore}/100</span>
                              </button>
                              {item.aiFlags && item.aiFlags.length > 0 && (
                                <span
                                  className="text-[10px] text-amber-700 font-medium bg-amber-50/80 border border-amber-200/60 px-1.5 py-0.5 rounded truncate max-w-[190px]"
                                  title={`Vi phạm phát hiện: ${item.aiFlags.join(", ")}`}
                                >
                                  ⚠️ {item.aiFlags[0]}
                                  {item.aiFlags.length > 1 ? ` (+${item.aiFlags.length - 1})` : ""}
                                </span>
                              )}
                            </div>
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
                      {item.verificationStatus === "PENDING" ? (
                        <button
                          onClick={() => setDossierTarget(item)}
                          className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 py-0.5 text-[11px] font-bold text-amber-800 text-center shadow-2xs cursor-pointer transition-colors"
                          title="Hồ sơ đang chờ duyệt. Bấm để xem chi tiết & thẩm định"
                        >
                          <span>Chờ duyệt</span>
                        </button>
                      ) : item.isVerified || item.verificationStatus === "VERIFIED" ? (
                        <span className="inline-flex items-center justify-center w-[100px] gap-1 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 py-0.5 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                          <span>Xác thực</span>
                        </span>
                      ) : item.verificationStatus === "REJECTED" ? (
                        <span
                          className="inline-flex items-center justify-center w-[100px] gap-1 whitespace-nowrap rounded-md border border-rose-200 bg-rose-50 py-0.5 text-[11px] font-medium text-rose-700 text-center shadow-2xs"
                          title={item.verificationRejectionReason ? `Lý do: ${item.verificationRejectionReason}` : undefined}
                        >
                          <XCircle className="size-3 text-rose-500 shrink-0" />
                          <span>Từ chối</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs pl-8">-</span>
                      )}
                    </td>

                    {/* Cột 6: Trạng thái */}
                    <td className="py-4 px-3 whitespace-nowrap">
                      {effectiveStatus === "PUBLISHED" && (
                        <span className="inline-flex items-center justify-center w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 py-0.5 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                          <span>Đang hiển thị</span>
                        </span>
                      )}
                      {effectiveStatus === "PENDING" && (
                        <span className="inline-flex items-center justify-center w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-amber-200/80 bg-amber-50/70 py-0.5 text-[11px] font-medium text-amber-700 text-center shadow-2xs">
                          <span className="size-1.5 rounded-full bg-amber-500 shrink-0"></span>
                          <span>Chờ duyệt</span>
                        </span>
                      )}
                      {effectiveStatus === "REJECTED" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-rose-200/80 bg-rose-50/70 py-0.5 text-[11px] font-medium text-rose-700 text-center shadow-2xs">
                          Bị từ chối
                        </span>
                      )}
                      {effectiveStatus === "HIDDEN" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-600 text-center shadow-2xs">
                          Đã tạm ẩn
                        </span>
                      )}
                      {effectiveStatus === "EXPIRED" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-500 text-center shadow-2xs">
                          Đã hết hạn
                        </span>
                      )}
                      {effectiveStatus === "DRAFT" && (
                        <span className="inline-flex items-center justify-center w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-600 text-center shadow-2xs">
                          Bản nháp
                        </span>
                      )}
                    </td>

                    {/* Cột 7: Hành động - Tối giản, gọn gàng với Xem bài & Menu thao tác 3 chấm */}
                    <td className="py-4 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {/* Nút duyệt nhanh cho tin PENDING (Ẩn ngay khi effectiveStatus đã chuyển sang PUBLISHED/REJECTED) */}
                        {effectiveStatus === "PENDING" && (
                          <div className="inline-flex items-center gap-1 mr-1">
                            <button
                              onClick={() => handleApprove(item.id, item.title)}
                              disabled={isUpdating}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer"
                              title="Duyệt xuất bản bài đăng này ngay"
                            >
                              <CheckCircle2 className="size-3.5" />
                              <span>Duyệt</span>
                            </button>
                            <button
                              onClick={() => setRejectTarget(item)}
                              disabled={isUpdating}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors shadow-2xs cursor-pointer"
                              title="Từ chối bài đăng kèm lý do"
                            >
                              <XCircle className="size-3.5" />
                              <span>Từ chối</span>
                            </button>
                          </div>
                        )}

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
                                  (data?.items?.length ?? 0) > 4 && index >= (data?.items?.length ?? 0) - 2
                                    ? "bottom-full mb-1.5"
                                    : "top-full mt-1.5"
                                )}
                              >
                                <div className="space-y-0.5 pb-1">
                                  {/* Xem hồ sơ xác minh nếu có */}
                                  {(item.verificationStatus === "PENDING" || item.verificationNote) && (
                                    <button
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setDossierTarget(item);
                                      }}
                                      className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-bold text-amber-800 bg-amber-50/50 hover:bg-amber-100/80 transition-colors cursor-pointer"
                                    >
                                      <FileText className="size-3.5 text-amber-600 shrink-0" />
                                      <span>Xem hồ sơ xác minh</span>
                                    </button>
                                  )}

                                  {/* Phê duyệt nhanh nếu chưa hiển thị */}
                                  {effectiveStatus !== "PUBLISHED" && (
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

      {/* Dossier Verification Modal */}
      {dossierTarget && (
        <Modal
          isOpen={true}
          onClose={() => {
            setDossierTarget(null);
            setIsRejectingDossier(false);
            setDossierRejectReason("");
          }}
          title="Thẩm định hồ sơ xác minh chính chủ"
          description={`Tin đăng: ${dossierTarget.title}`}
        >
          <div className="space-y-4 text-xs">
            {/* Thông tin chủ trọ & tin đăng */}
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <p className="text-slate-400 font-medium">Chủ trọ / Người gửi:</p>
                <p className="font-bold text-slate-900 mt-0.5">{dossierTarget.poster.fullName}</p>
                <p className="text-[11px] font-mono text-slate-500">{dossierTarget.poster.phoneNumber?.number || "Chưa có SĐT"}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Thời gian nộp:</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {dossierTarget.verificationSubmittedAt
                    ? new Date(dossierTarget.verificationSubmittedAt).toLocaleString("vi-VN")
                    : "Chưa ghi nhận"}
                </p>
                <p className="text-[11px] text-slate-500">Mã tin: #{dossierTarget.id.slice(-8)}</p>
              </div>
            </div>

            {/* Nội dung hồ sơ / Ghi chú / Link đính kèm */}
            <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Ghi chú / Link tài liệu do chủ trọ cung cấp:</span>
              </div>
              {dossierTarget.verificationNote ? (
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 whitespace-pre-wrap break-words">
                  {dossierTarget.verificationNote.split(/(\s+)/).map((part: string, idx: number) => {
                    if (part.startsWith("http://") || part.startsWith("https://")) {
                      return (
                        <a
                          key={idx}
                          href={part}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 underline font-semibold hover:text-blue-800 inline-flex items-center gap-0.5"
                        >
                          {part} <ExternalLink className="inline size-3" />
                        </a>
                      );
                    }
                    return part;
                  })}
                </div>
              ) : (
                <p className="text-slate-400 italic">Chủ trọ không để lại ghi chú văn bản.</p>
              )}
            </div>

            {/* Form từ chối nếu bấm Từ chối */}
            {isRejectingDossier && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                <label className="block text-xs font-bold text-rose-800">
                  Lý do từ chối hồ sơ xác minh:
                </label>
                <textarea
                  rows={2}
                  value={dossierRejectReason}
                  onChange={(e) => setDossierRejectReason(e.target.value)}
                  placeholder="Ví dụ: Giấy tờ mờ, thiếu CCCD hoặc link Google Drive chưa cấp quyền xem..."
                  className="w-full p-2 bg-white border border-rose-300 rounded-lg text-xs outline-none focus:ring-1 focus:ring-rose-400"
                />
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setDossierTarget(null);
                  setIsRejectingDossier(false);
                  setDossierRejectReason("");
                }}
                className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Đóng
              </button>

              <div className="flex items-center gap-2">
                {!isRejectingDossier ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsRejectingDossier(true)}
                      className="px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors cursor-pointer"
                    >
                      Từ chối hồ sơ
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveDossier(dossierTarget.id, dossierTarget.title)}
                      disabled={isUpdating}
                      className="px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Cấp tích xanh xác thực</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsRejectingDossier(false)}
                      className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-slate-600 text-xs font-semibold cursor-pointer"
                    >
                      Quay lại
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectDossier(dossierTarget.id, dossierTarget.title)}
                      disabled={isUpdating}
                      className="px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer"
                    >
                      Xác nhận từ chối
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* AI Moderation Detail Modal */}
      {aiTarget && (
        <Modal
          isOpen={true}
          onClose={() => setAiTarget(null)}
          title="Báo cáo kiểm duyệt AI (Tro-Mate Moderation AI)"
        >
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-bold text-slate-900 text-sm truncate">{aiTarget.title}</h4>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">Mã tin: #{aiTarget.id}</p>
                </div>
                <div
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-bold shrink-0 flex items-center gap-1 border shadow-2xs",
                    (aiTarget.aiTrustScore ?? 85) >= 80
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : (aiTarget.aiTrustScore ?? 85) >= 50
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-rose-50 text-rose-700 border-rose-200"
                  )}
                >
                  <Sparkles className="size-3" />
                  <span>Điểm tin cậy: {aiTarget.aiTrustScore ?? 85}/100</span>
                </div>
              </div>

              {/* Progress bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 mb-1">
                  <span>Mức độ an toàn nội dung</span>
                  <span className="font-bold">
                    {(aiTarget.aiTrustScore ?? 85) >= 80
                      ? "🟢 An toàn & Đạt chuẩn"
                      : (aiTarget.aiTrustScore ?? 85) >= 50
                      ? "🟡 Cần Admin lưu ý"
                      : "🔴 Rủi ro cao / Bất thường"}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      (aiTarget.aiTrustScore ?? 85) >= 80
                        ? "bg-emerald-500"
                        : (aiTarget.aiTrustScore ?? 85) >= 50
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, aiTarget.aiTrustScore ?? 85))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* AI Summary */}
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-3">
              <div className="flex items-center gap-1.5 font-bold text-indigo-900 mb-1">
                <Bot className="size-3.5 text-indigo-600" />
                <span>Nhận xét từ AI Moderation Engine</span>
              </div>
              <p className="text-slate-700 leading-relaxed text-xs">
                {aiTarget.aiSummary || "Nội dung bài đăng đầy đủ thông tin, giá phòng và địa chỉ hợp lý. Không phát hiện yếu tố vi phạm quy chuẩn cộng đồng."}
              </p>
            </div>

            {/* AI Flags */}
            <div>
              <label className="block font-bold text-slate-800 mb-1.5">
                Các tiêu chí kiểm tra & Cờ phát hiện vi phạm:
              </label>
              {aiTarget.aiFlags && aiTarget.aiFlags.length > 0 ? (
                <div className="space-y-1.5">
                  {aiTarget.aiFlags.map((flag, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-900 text-xs font-medium"
                    >
                      <AlertCircle className="size-3.5 text-amber-600 shrink-0" />
                      <span>{flag}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 text-emerald-800 text-xs font-medium">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>Không phát hiện dấu hiệu vi phạm hoặc rủi ro bất thường.</span>
                </div>
              )}
            </div>

            {/* Quick Actions Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <Link
                href={`/phong-tro/${aiTarget.id}`}
                target="_blank"
                className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 font-semibold"
              >
                <span>Xem tin trên sàn</span>
                <ExternalLink className="size-3" />
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAiTarget(null)}
                  className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = aiTarget;
                    setAiTarget(null);
                    setRejectTarget({ id: t.id, title: t.title });
                  }}
                  className="px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  Từ chối tin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = aiTarget;
                    setAiTarget(null);
                    handleApprove(t.id, t.title);
                  }}
                  disabled={isUpdating}
                  className="px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer flex items-center gap-1"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>Duyệt tin ngay</span>
                </button>
              </div>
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
