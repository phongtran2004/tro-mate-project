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
  ChevronDown,
  Sparkles,
  Crown,
  Gem,
  MoreHorizontal,
  Clock,
  FileText,
  Bot,
  History,
  Loader2,
  Video,
  MapPin,
  Home,
  Trash2,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminListingsQuery,
  useGetAdminStatsQuery,
  useUpdateListingModerationMutation,
  useGetListingModerationHistoryQuery,
  useDeleteAdminListingMutation,
  type AdminListing,
} from "@/store/api/adminApi";
import { useGetListingByIdQuery } from "@/store/api/listingApi";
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

const FLAG_VIETNAMESE_MAP: Record<string, string> = {
  PRICE_ANOMALY_TOO_LOW: "Giá thuê bất thường thấp (< 200k/tháng, nghi vấn giá ảo)",
  PRICE_ANOMALY_TOO_HIGH: "Giá thuê quá cao (> 100tr/tháng cho phòng trọ)",
  PRICE_ANOMALY_LOW: "Giá thuê bất thường thấp (< 200k/tháng, nghi vấn giá ảo)",
  PRICE_ANOMALY_HIGH: "Giá thuê quá cao (> 100tr/tháng cho phòng trọ)",
  AREA_TOO_SMALL: "Diện tích phòng quá nhỏ (< 5m²)",
  AREA_TOO_LARGE: "Diện tích phòng quá lớn (> 500m²)",
  CONTENT_TOO_SHORT: "Mô tả bài đăng quá ngắn, sơ sài",
  NO_IMAGES: "Bài đăng chưa có hình ảnh thực tế",
  MISSING_IMAGES: "Bài đăng chưa có hình ảnh thực tế",
  UNRELATED_IMAGE: "Hình ảnh không phù hợp với quy chuẩn đăng tin Trọ Mate",
  UNRELATED_CONTENT: "Hình ảnh không phù hợp với quy chuẩn đăng tin Trọ Mate",
  PROFANITY: "Nội dung chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng",
  SENSITIVE_CONTENT: "Tiêu đề hoặc mô tả chứa từ ngữ nhạy cảm / không phù hợp",
  FRAUD_SCAM: "Dấu hiệu lừa đảo: Yêu cầu chuyển khoản tiền cọc trước",
  SCAM_SUSPICION: "Dấu hiệu lừa đảo: Yêu cầu chuyển khoản tiền cọc trước",
  GAMBLING: "Nội dung quảng cáo cá độ, cờ bạc trực tuyến",
  GAMBLING_SPAM: "Nội dung quảng cáo cá độ, cờ bạc trực tuyến",
  LOAN_SHARK_CONTENT: "Nội dung liên quan đến dịch vụ vay nặng lãi, bốc bát họ",
};

function formatFlagToVietnamese(flag: string): string {
  return (
    FLAG_VIETNAMESE_MAP[flag] ||
    "Thông tin mô tả hoặc hình ảnh chưa tuân thủ đầy đủ quy chuẩn đăng tin Trọ Mate."
  );
}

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
  // Audit Log History Inspection State
  const [historyTarget, setHistoryTarget] = useState<AdminListing | null>(null);
  const { data: historyData, isLoading: isLoadingHistory } = useGetListingModerationHistoryQuery(
    historyTarget?.id || "",
    { skip: !historyTarget }
  );

  // Listing Preview Modal State
  const [previewTarget, setPreviewTarget] = useState<AdminListing | null>(null);
  const [previewMediaIdx, setPreviewMediaIdx] = useState<number>(0);
  const { data: fullPreviewData, isLoading: isLoadingFullPreview } = useGetListingByIdQuery(
    previewTarget?.id || "",
    { skip: !previewTarget }
  );

  // Reject Modal State
  const [rejectTarget, setRejectTarget] = useState<{ id: string; title: string } | null>(null);
  const [hideTarget, setHideTarget] = useState<{ id: string; title: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminListing | null>(null);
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
  const [deleteListing, { isLoading: isDeleting }] = useDeleteAdminListingMutation();

  const isListingDeletable = (status: string) => {
    return status === "REJECTED" || status === "PENDING" || status === "DRAFT";
  };

  const handleDeleteListing = async () => {
    if (!deleteTarget) return;
    try {
      await deleteListing(deleteTarget.id).unwrap();
      await Promise.all([refetchStats(), refetchListings()]);
      toast.success(`Đã xóa vĩnh viễn tin đăng #${deleteTarget.id.slice(-8)}`);
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || "Không thể xóa tin đăng");
    }
  };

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

        <div className="relative">
          <select
            value={vipFilter}
            onChange={(e) => {
              setVipFilter(e.target.value);
              setPage(1);
            }}
            className="w-full pl-3 pr-8 py-2 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-700 outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 cursor-pointer appearance-none"
          >
            <option value="ALL">Mọi hạng VIP</option>
            <option value="VIP_DIAMOND">VIP Kim Cương</option>
            <option value="VIP_GOLD">VIP Vàng</option>
            <option value="VIP_SILVER">VIP Bạc</option>
            <option value="NORMAL">Tin thường</option>
          </select>
          <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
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
                  <th className="py-3.5 pl-6 pr-3 text-left max-w-[320px] w-[320px]">Bài đăng</th>
                  <th className="py-3.5 px-3 text-left whitespace-nowrap">Chủ trọ nộp hồ sơ</th>
                  <th className="py-3.5 px-3 text-left whitespace-nowrap">Hồ sơ / Giấy tờ đính kèm</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">Trạng thái tích xanh</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">Trạng thái tin</th>
                  <th className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">Hành động</th>
                </tr>
              ) : (
                <tr>
                  <th className="py-3.5 pl-6 pr-3 text-left max-w-[320px] w-[320px]">Bài đăng</th>
                  <th className="py-3.5 px-3 text-left whitespace-nowrap">Chủ trọ / Liên hệ</th>
                  <th className="py-3.5 px-3 text-left whitespace-nowrap">Giá thuê</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">Hạng VIP</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">Xác thực</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">Trạng thái</th>
                  <th className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">Hành động</th>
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
                      <td className="py-4 pl-6 pr-3 max-w-[320px]">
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
                          <div className="min-w-0 flex-1 max-w-[250px]">
                            <Link
                              href={`/phong-tro/${item.id}`}
                              target="_blank"
                              className="font-bold text-xs text-slate-900 hover:text-[#e03c31] line-clamp-2 leading-snug block transition-colors"
                              title={item.title}
                            >
                              {item.title}
                            </Link>
                            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 truncate max-w-[240px]">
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
                      <td className="py-4 px-3 text-center whitespace-nowrap">
                        {item.verificationStatus === "PENDING" ? (
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[100px] gap-1 whitespace-nowrap rounded-md border border-amber-200/80 bg-amber-50/70 text-[11px] font-medium text-amber-700 shadow-2xs">
                            <Clock className="size-3 text-amber-500" />
                            <span>Chờ thẩm định</span>
                          </span>
                        ) : item.isVerified || item.verificationStatus === "VERIFIED" ? (
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[100px] gap-1 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 text-[11px] font-medium text-slate-700 shadow-2xs">
                            <CheckCircle2 className="size-3 text-emerald-600" />
                            <span>Đã cấp tích xanh</span>
                          </span>
                        ) : item.verificationStatus === "REJECTED" ? (
                          <div>
                            <span
                              className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[100px] gap-1 whitespace-nowrap rounded-md border border-rose-200/80 bg-rose-50/70 text-[11px] font-medium text-rose-700 shadow-2xs"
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
                          <span className="text-slate-400 text-xs">-</span>
                        )}
                      </td>

                      {/* Cột 5: Trạng thái tin */}
                      <td className="py-4 px-3 text-center whitespace-nowrap">
                        {item.status === "PUBLISHED" ? (
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 text-[11px] font-medium text-slate-700 shadow-2xs">
                            <span className="size-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                            <span>Đang hiển thị</span>
                          </span>
                        ) : item.status === "PENDING" ? (
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-amber-200/80 bg-amber-50/70 text-[11px] font-medium text-amber-700 shadow-2xs">
                            <span className="size-1.5 rounded-full bg-amber-500 shrink-0"></span>
                            <span>Chờ duyệt bài</span>
                          </span>
                        ) : item.status === "REJECTED" ? (
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] whitespace-nowrap rounded-md border border-rose-200/80 bg-rose-50/70 text-[11px] font-medium text-rose-700 shadow-2xs">
                            Bị từ chối tin
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 text-[11px] font-medium text-slate-600 shadow-2xs">
                            {item.status}
                          </span>
                        )}
                      </td>

                      {/* Cột 6: Hành động thẩm định */}
                      <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewTarget(item);
                              setPreviewMediaIdx(0);
                            }}
                            title="Xem trước chi tiết bài đăng (Admin Preview)"
                            className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 transition-colors shadow-2xs cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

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
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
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
                    {/* Cột 1: Bài đăng */}
                    <td className="py-4 pl-6 pr-3 max-w-[320px]">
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
                        <div className="min-w-0 flex-1 max-w-[250px]">
                          <Link
                            href={`/phong-tro/${item.id}`}
                            target="_blank"
                            className="font-bold text-xs text-slate-900 hover:text-[#e03c31] line-clamp-2 leading-snug block transition-colors"
                            title={item.title}
                          >
                            {item.title}
                          </Link>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 truncate max-w-[240px]">
                            <span className="font-mono text-slate-500">#{item.id.slice(-8)}</span>
                            <span>•</span>
                            <span>{item.room?.property?.district || "Hà Nội"}</span>
                            <span>•</span>
                            <span>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</span>
                          </div>
                          {/* Hiển thị lý do từ chối hoặc cảnh báo vi phạm đồng bộ màu đỏ, không icon */}
                          {effectiveRejectionReason && effectiveStatus === "REJECTED" ? (
                            <p
                              className="mt-0.5 truncate text-[11px] font-medium text-rose-600 max-w-[240px]"
                              title={`Lý do: ${effectiveRejectionReason}`}
                            >
                              Lý do: {effectiveRejectionReason}
                            </p>
                          ) : item.aiFlags && item.aiFlags.length > 0 ? (
                            <p
                              className="mt-0.5 truncate text-[11px] font-medium text-rose-600 max-w-[240px]"
                              title={`Lý do: ${formatFlagToVietnamese(item.aiFlags[0])}`}
                            >
                              Lý do: {formatFlagToVietnamese(item.aiFlags[0])}
                            </p>
                          ) : null}

                          {/* AI Moderation & Lịch sử duyệt Badges (Bỏ icon, tối giản) */}
                          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                            {item.aiTrustScore !== undefined && item.aiTrustScore !== null && (
                              <button
                                type="button"
                                onClick={() => setAiTarget(item)}
                                className={cn(
                                  "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer hover:opacity-90 shadow-2xs",
                                  item.aiTrustScore >= 80
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                    : item.aiTrustScore >= 50
                                    ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                                    : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                                )}
                                title="Xem báo cáo thẩm định AI Tro-Mate"
                              >
                                <span>AI: {item.aiTrustScore}/100</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setHistoryTarget(item)}
                              className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all cursor-pointer shadow-2xs"
                              title="Xem toàn bộ lịch sử kiểm duyệt (Audit Log & AI)"
                            >
                              <span>Lịch sử duyệt</span>
                            </button>
                          </div>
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

                    {/* Cột 3: Giá thuê */}
                    <td className="py-4 px-3 whitespace-nowrap">
                      <div className="text-xs font-bold text-slate-900">{formatCurrency(item.rentalPrice)}</div>
                    </td>

                    {/* Cột 4: Hạng VIP */}
                    <td className="py-4 px-3 text-center whitespace-nowrap">
                      {item.vipTier === "VIP_DIAMOND" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[105px] gap-1 whitespace-nowrap rounded-md border border-rose-200/70 bg-rose-50/60 text-[11px] font-medium text-rose-800 text-center shadow-2xs">
                          <Gem className="size-3 shrink-0 text-rose-600" />
                          <span>VIP Kim Cương</span>
                        </span>
                      )}
                      {item.vipTier === "VIP_GOLD" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[105px] gap-1 whitespace-nowrap rounded-md border border-amber-200/70 bg-amber-50/60 text-[11px] font-medium text-amber-800 text-center shadow-2xs">
                          <Crown className="size-3 shrink-0 text-amber-600" />
                          <span>VIP Vàng</span>
                        </span>
                      )}
                      {item.vipTier === "VIP_SILVER" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[105px] gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <ShieldCheck className="size-3 shrink-0 text-slate-500" />
                          <span>VIP Bạc</span>
                        </span>
                      )}
                      {(!item.vipTier || item.vipTier === "NORMAL") && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[105px] whitespace-nowrap rounded-md border border-slate-200/70 bg-slate-50 text-[11px] font-normal text-slate-500 text-center shadow-2xs">
                          Tin Thường
                        </span>
                      )}
                    </td>

                    {/* Cột 5: Xác thực */}
                    <td className="py-4 px-3 text-center whitespace-nowrap">
                      {item.verificationStatus === "PENDING" ? (
                        <button
                          onClick={() => setDossierTarget(item)}
                          className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[85px] whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[11px] font-bold text-amber-800 text-center shadow-2xs cursor-pointer transition-colors"
                          title="Hồ sơ đang chờ duyệt. Bấm để xem chi tiết & thẩm định"
                        >
                          <span>Chờ duyệt</span>
                        </button>
                      ) : item.isVerified || item.verificationStatus === "VERIFIED" ? (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[85px] gap-1 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                          <span>Xác thực</span>
                        </span>
                      ) : item.verificationStatus === "REJECTED" ? (
                        <span
                          className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[85px] gap-1 whitespace-nowrap rounded-md border border-rose-200 bg-rose-50 text-[11px] font-medium text-rose-700 text-center shadow-2xs"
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
                    <td className="py-4 px-3 text-center whitespace-nowrap">
                      {effectiveStatus === "PUBLISHED" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-slate-200/90 bg-slate-50 text-[11px] font-medium text-slate-700 text-center shadow-2xs">
                          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                          <span>Đang hiển thị</span>
                        </span>
                      )}
                      {effectiveStatus === "PENDING" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] gap-1.5 whitespace-nowrap rounded-md border border-amber-200/80 bg-amber-50/70 text-[11px] font-medium text-amber-700 text-center shadow-2xs">
                          <span className="size-1.5 rounded-full bg-amber-500 shrink-0"></span>
                          <span>Chờ duyệt</span>
                        </span>
                      )}
                      {effectiveStatus === "REJECTED" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] whitespace-nowrap rounded-md border border-rose-200/80 bg-rose-50/70 text-[11px] font-medium text-rose-700 text-center shadow-2xs">
                          Bị từ chối
                        </span>
                      )}
                      {effectiveStatus === "HIDDEN" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 text-[11px] font-medium text-slate-600 text-center shadow-2xs">
                          Đã tạm ẩn
                        </span>
                      )}
                      {effectiveStatus === "EXPIRED" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 text-[11px] font-medium text-slate-500 text-center shadow-2xs">
                          Đã hết hạn
                        </span>
                      )}
                      {effectiveStatus === "DRAFT" && (
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 min-w-[95px] whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 text-[11px] font-medium text-slate-600 text-center shadow-2xs">
                          Bản nháp
                        </span>
                      )}
                    </td>

                    {/* Cột 7: Hành động - Tối giản, toàn bộ thao tác trong nút ... */}
                    <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end">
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
                            title="Thao tác"
                          >
                            <MoreHorizontal className="size-4" />
                          </button>

                          {openMenuId === item.id && (
                            <>
                              <div
                                className="fixed inset-0 z-20 cursor-default"
                                onClick={() => setOpenMenuId(null)}
                              />
                              <div
                                className={cn(
                                  "absolute right-0 z-30 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl text-left text-xs divide-y divide-slate-100",
                                  (data?.items?.length ?? 0) > 4 && index >= (data?.items?.length ?? 0) - 2
                                    ? "bottom-full mb-1.5"
                                    : "top-full mt-1.5"
                                )}
                              >
                                <div className="space-y-0.5">
                                  {/* Xem hồ sơ xác minh nếu có */}
                                  {(item.verificationStatus === "PENDING" || item.verificationNote) && (
                                    <button
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setDossierTarget(item);
                                      }}
                                      className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                                    >
                                      <FileText className="size-3.5 text-slate-400 group-hover:text-slate-600 shrink-0 transition-colors" />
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

                                  {/* Nút hạ bài / từ chối vi phạm */}
                                  {item.status !== "REJECTED" && (
                                    <button
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setRejectTarget({ id: item.id, title: item.title });
                                      }}
                                      disabled={isUpdating}
                                      className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                                    >
                                      <XCircle className="size-3.5 text-slate-400 group-hover:text-slate-600 shrink-0 transition-colors" />
                                      <span>Từ chối vi phạm</span>
                                    </button>
                                  )}
                                </div>

                                {/* Nút xóa tin vĩnh viễn (Chỉ giữ màu thùng rác) */}
                                {isListingDeletable(effectiveStatus) && (
                                  <div className="pt-1">
                                    <button
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setDeleteTarget(item);
                                      }}
                                      disabled={isUpdating || isDeleting}
                                      className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="size-3.5 text-rose-500 group-hover:text-rose-600 shrink-0 transition-colors" />
                                      <span>Xóa vĩnh viễn tin đăng</span>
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
                      <span>{formatFlagToVietnamese(flag)}</span>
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

      {/* Moderation History / Audit Log Modal */}
      {historyTarget && (
        <Modal
          isOpen={true}
          onClose={() => setHistoryTarget(null)}
          title="Lịch sử kiểm duyệt & Nhật ký Audit Log"
        >
          <div className="space-y-4 text-xs max-h-[75vh] overflow-y-auto pr-1">
            {/* Header Card */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-bold text-slate-900 text-sm truncate">{historyTarget.title}</h4>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">Mã tin: #{historyTarget.id}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 bg-white border-slate-200 text-slate-800">
                  Trạng thái: {historyTarget.status}
                </span>
              </div>
            </div>

            {/* Timeline content */}
            {isLoadingHistory ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="size-6 animate-spin text-indigo-600" />
                <p className="text-xs">Đang tải nhật ký kiểm duyệt...</p>
              </div>
            ) : !historyData || historyData.histories.length === 0 ? (
              <div className="py-10 text-center text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-200 p-6 space-y-1">
                <History className="size-8 text-slate-400 mx-auto mb-2 opacity-60" />
                <p className="font-semibold text-slate-700">Chưa có nhật ký kiểm duyệt</p>
                <p className="text-[11px] text-slate-400">
                  Mọi thao tác duyệt, từ chối, ẩn hoặc quét AI sẽ được ghi nhận và hiển thị tự động tại đây.
                </p>
              </div>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {historyData.histories.map((h, idx) => {
                  const isApprove = h.action.includes("APPROVE");
                  const isReject = h.action.includes("REJECT");
                  const isHide = h.action === "HIDE";
                  const isSystem = !h.moderator;

                  let actionLabel = "Thao tác kiểm duyệt";
                  if (h.action === "APPROVE") actionLabel = "Phê duyệt tin đăng công khai";
                  else if (h.action === "REJECT") actionLabel = "Từ chối duyệt bài đăng";
                  else if (h.action === "HIDE") actionLabel = "Tạm ẩn bài đăng khỏi sàn";
                  else if (h.action === "RESUBMIT") actionLabel = "Chủ trọ gửi duyệt lại bài";
                  else if (h.action === "SUBMIT_PENDING" || h.action === "SUBMIT_PENDING_VIP")
                    actionLabel = "Khởi tạo tin & hoàn thành quét AI";
                  else if (h.action === "VERIFY_APPROVE") actionLabel = "Cấp tích xanh xác thực";
                  else if (h.action === "VERIFY_REJECT") actionLabel = "Từ chối hồ sơ xác minh";

                  return (
                    <div key={h.id || idx} className="relative">
                      {/* Node point */}
                      <div
                        className={cn(
                          "absolute -left-6 top-1 size-5 rounded-full flex items-center justify-center text-white ring-4 ring-white shadow-2xs",
                          isApprove
                            ? "bg-emerald-500"
                            : isReject
                            ? "bg-rose-500"
                            : isHide
                            ? "bg-slate-500"
                            : isSystem
                            ? "bg-indigo-500"
                            : "bg-amber-500"
                        )}
                      >
                        {isApprove ? (
                          <CheckCircle2 className="size-3" />
                        ) : isReject ? (
                          <XCircle className="size-3" />
                        ) : isSystem ? (
                          <Bot className="size-3" />
                        ) : (
                          <Clock className="size-3" />
                        )}
                      </div>

                      {/* Content Card */}
                      <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2 shadow-2xs hover:border-slate-300 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "font-bold text-xs",
                              isApprove
                                ? "text-emerald-700"
                                : isReject
                                ? "text-rose-700"
                                : isHide
                                ? "text-slate-700"
                                : "text-indigo-700"
                            )}
                          >
                            {actionLabel}
                          </span>
                          <span className="text-[11px] text-slate-400 font-medium">
                            {new Date(h.createdAt).toLocaleString("vi-VN")}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                          <span className="text-slate-400">Người thực hiện:</span>
                          <span className="font-semibold text-slate-800">
                            {h.moderator
                              ? `${h.moderator.fullName} (${h.moderator.email})`
                              : "🤖 Hệ thống AI Trọ Mate (Automated)"}
                          </span>
                        </div>

                        {h.oldStatus && h.newStatus && h.oldStatus !== h.newStatus && (
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="text-slate-400">Trạng thái:</span>
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {h.oldStatus}
                            </span>
                            <span className="text-slate-400">→</span>
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {h.newStatus}
                            </span>
                          </div>
                        )}

                        {h.reason && (
                          <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-xs text-slate-700">
                            <span className="font-semibold text-slate-800">Lý do / Ghi chú: </span>
                            <span>{h.reason}</span>
                          </div>
                        )}

                        {h.aiTrustScore !== null && h.aiTrustScore !== undefined && (
                          <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[11px]">
                            <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                              <Sparkles className="size-3 text-indigo-500" />
                              Điểm AI tại phiên này: {h.aiTrustScore}/100
                            </span>
                            {h.aiFlags && h.aiFlags.length > 0 && (
                              <span className="text-amber-700 font-medium">
                                Cờ vi phạm: {h.aiFlags.join(", ")}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="px-4 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Listing Detail Preview Modal */}
      {previewTarget && (
        <Modal
          isOpen={true}
          onClose={() => setPreviewTarget(null)}
          title="Bản xem trước chi tiết tin đăng (Admin Preview)"
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs max-h-[80vh] overflow-y-auto pr-1">
            {/* Header info */}
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded text-[10px] font-bold border uppercase",
                        previewTarget.status === "PUBLISHED"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : previewTarget.status === "PENDING"
                          ? "bg-amber-50 border-amber-200 text-amber-700"
                          : previewTarget.status === "REJECTED"
                          ? "bg-rose-50 border-rose-200 text-rose-700"
                          : "bg-slate-100 border-slate-200 text-slate-700"
                      )}
                    >
                      {previewTarget.status}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-white">
                      {previewTarget.vipTier}
                    </span>
                    {previewTarget.isVerified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="size-3" />
                        Đã xác minh chính chủ
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm leading-snug">{previewTarget.title}</h3>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">Mã tin: #{previewTarget.id}</p>
                </div>

                <div className="text-right sm:shrink-0">
                  <div className="text-base font-extrabold text-[#e03c31]">
                    {formatCurrency(previewTarget.rentalPrice)}/tháng
                  </div>
                  {previewTarget.deposit > 0 && (
                    <div className="text-[11px] text-slate-500 font-medium">
                      Cọc: {formatCurrency(previewTarget.deposit)}
                    </div>
                  )}
                </div>
              </div>

              {previewTarget.rejectionReason && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  <span className="font-bold">Lý do từ chối: </span>
                  <span>{previewTarget.rejectionReason}</span>
                </div>
              )}
            </div>

            {/* Media Gallery (Images & Video) */}
            {isLoadingFullPreview ? (
              <div className="py-8 text-center text-slate-400">
                <Loader2 className="size-5 animate-spin mx-auto mb-2 text-indigo-600" />
                <p>Đang tải chi tiết hình ảnh & video...</p>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Active Media Viewer */}
                {fullPreviewData?.videoUrl && previewMediaIdx === -1 ? (
                  <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden bg-black flex items-center justify-center">
                    <video
                      src={fullPreviewData.videoUrl}
                      controls
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    {fullPreviewData?.images && fullPreviewData.images.length > 0 ? (
                      <Image
                        src={fullPreviewData.images[previewMediaIdx] || fullPreviewData.images[0]}
                        alt={previewTarget.title}
                        fill
                        className="object-cover"
                      />
                    ) : previewTarget.images && previewTarget.images.length > 0 ? (
                      <Image
                        src={previewTarget.images[0].imageUrl}
                        alt={previewTarget.title}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                        Bài đăng chưa có hình ảnh
                      </div>
                    )}
                  </div>
                )}

                {/* Thumbnails row */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {fullPreviewData?.videoUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewMediaIdx(-1)}
                      className={cn(
                        "relative shrink-0 size-14 rounded-lg overflow-hidden border-2 bg-slate-900 text-white flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer transition-all",
                        previewMediaIdx === -1 ? "border-indigo-600 ring-2 ring-indigo-200" : "border-slate-300 opacity-80"
                      )}
                    >
                      <Video className="size-4 text-rose-500" />
                      <span>Video</span>
                    </button>
                  )}
                  {(fullPreviewData?.images || previewTarget.images?.map((i) => i.imageUrl) || []).map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPreviewMediaIdx(idx)}
                      className={cn(
                        "relative shrink-0 size-14 rounded-lg overflow-hidden border-2 cursor-pointer transition-all bg-slate-100",
                        previewMediaIdx === idx ? "border-indigo-600 ring-2 ring-indigo-200" : "border-slate-200 hover:border-slate-300"
                      )}
                    >
                      <Image src={imgUrl} alt="" fill className="object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Room & Property Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl border border-slate-200/80 bg-white space-y-1.5">
                <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <Home className="size-3.5 text-slate-500" />
                  <span>Thông số phòng & Chi phí</span>
                </h4>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 text-slate-600">
                  <div>
                    <span className="text-slate-400">Diện tích: </span>
                    <strong className="text-slate-800">{fullPreviewData?.area || previewTarget.room?.area || 0} m²</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Số người ở: </span>
                    <strong className="text-slate-800">{fullPreviewData?.capacity || 1} người</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Tiền điện: </span>
                    <strong className="text-slate-800">
                      {fullPreviewData?.price?.electricity ? `${formatCurrency(fullPreviewData.price.electricity)}/kWh` : "Theo giá nhà nước"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Tiền nước: </span>
                    <strong className="text-slate-800">
                      {fullPreviewData?.price?.water ? `${formatCurrency(fullPreviewData.price.water)}/m³` : "Theo giá nhà nước"}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200/80 bg-white space-y-1.5">
                <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-slate-500" />
                  <span>Vị trí & Địa chỉ</span>
                </h4>
                <p className="text-[11px] text-slate-700 leading-snug pt-1">
                  {fullPreviewData?.location?.fullAddress ||
                    `${previewTarget.room?.property?.address || ""}, ${previewTarget.room?.property?.ward || ""}, ${previewTarget.room?.property?.district || ""}, ${previewTarget.room?.property?.province || ""}`}
                </p>
                {fullPreviewData?.location?.rawCoordinates && (
                  <p className="text-[10px] font-mono text-slate-400">
                    GPS: {fullPreviewData.location.rawCoordinates.lat.toFixed(6)}, {fullPreviewData.location.rawCoordinates.lng.toFixed(6)}
                  </p>
                )}
              </div>
            </div>

            {/* AI Moderation Review Box */}
            <div className="p-3.5 rounded-xl border border-indigo-100 bg-indigo-50/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-indigo-600" />
                  Báo cáo AI Tro-Mate Moderation
                </span>
                <span className="font-bold text-xs px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700">
                  Điểm AI: {previewTarget.aiTrustScore ?? 85}/100
                </span>
              </div>
              <p className="text-xs text-slate-700">
                {previewTarget.aiSummary || "Nội dung bài đăng đầy đủ, không phát hiện vi phạm rõ rệt."}
              </p>
              {previewTarget.aiFlags && previewTarget.aiFlags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[11px] text-slate-500 font-medium">Cờ nghi vấn:</span>
                  {previewTarget.aiFlags.map((flag, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 border border-amber-200 text-amber-800">
                      {flag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Description */}
            <div className="p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-1.5">
              <h4 className="font-bold text-slate-900 text-xs">Mô tả chi tiết từ chủ trọ:</h4>
              <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-100 font-sans">
                {previewTarget.description}
              </div>
            </div>

            {/* Amenities list */}
            {fullPreviewData?.amenities && fullPreviewData.amenities.length > 0 && (
              <div className="p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-2">
                <h4 className="font-bold text-slate-900 text-xs">Tiện nghi sẵn có:</h4>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {fullPreviewData.amenities.map((amenity, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                      ✓ {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Poster Contact Card */}
            <div className="p-3 rounded-xl border border-slate-200/80 bg-white flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] text-slate-400">Người đăng tin:</span>
                <div className="font-bold text-xs text-slate-900">{previewTarget.poster.fullName}</div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {previewTarget.poster.phoneNumber?.number || "Chưa có SĐT"} • {previewTarget.poster.email}
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-400">
                Ngày đăng: {new Date(previewTarget.createdAt).toLocaleDateString("vi-VN")}
              </div>
            </div>

            {/* Footer Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-100">
              <a
                href={`/phong-tro/${previewTarget.id}`}
                target="_blank"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors shadow-2xs"
              >
                <ExternalLink className="size-3.5 text-slate-500" />
                <span>Mở xem trên trang sàn (Tab mới)</span>
              </a>

              <div className="flex items-center justify-end gap-2">
                {previewTarget.status !== "PUBLISHED" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleApprove(previewTarget.id, previewTarget.title);
                      setPreviewTarget(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>Phê duyệt tin</span>
                  </button>
                )}

                {previewTarget.status !== "REJECTED" && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewTarget;
                      setPreviewTarget(null);
                      setRejectTarget(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors shadow-2xs cursor-pointer"
                  >
                    <XCircle className="size-3.5" />
                    <span>Từ chối tin</span>
                  </button>
                )}

                {isListingDeletable(previewTarget.status) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewTarget;
                      setPreviewTarget(null);
                      setDeleteTarget(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors shadow-2xs cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Xóa tin này</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPreviewTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal xác nhận xóa vĩnh viễn tin đăng */}
      {deleteTarget && (
        <Modal
          isOpen={Boolean(deleteTarget)}
          onClose={() => !isDeleting && setDeleteTarget(null)}
          title="Xác nhận xóa vĩnh viễn tin đăng"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs">
              <AlertCircle className="size-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-rose-900">
                  Hành động này không thể hoàn tác!
                </p>
                <p className="text-rose-700 leading-relaxed">
                  Hệ thống chỉ cho phép xóa các tin đăng <strong>bị từ chối</strong> hoặc <strong>chưa được đăng lên sàn</strong> (chờ duyệt, bản nháp). Toàn bộ hình ảnh, dữ liệu kiểm duyệt và thông tin tin đăng sẽ bị xóa vĩnh viễn khỏi hệ thống.
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Mã tin đăng:</span>
                <span className="font-mono font-bold text-slate-800">#{deleteTarget.id.slice(-8)}</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-slate-500 shrink-0">Tiêu đề tin:</span>
                <span className="font-semibold text-slate-900 text-right line-clamp-2">{deleteTarget.title}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Trạng thái:</span>
                <span className="font-semibold text-rose-600">
                  {deleteTarget.status === "REJECTED"
                    ? "Bị từ chối"
                    : deleteTarget.status === "PENDING"
                    ? "Chờ duyệt"
                    : "Bản nháp"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Chủ trọ / Liên hệ:</span>
                <span className="text-slate-800 font-medium">{deleteTarget.poster?.fullName}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleDeleteListing}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="size-3.5" />
                    <span>Xóa vĩnh viễn</span>
                  </>
                )}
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
