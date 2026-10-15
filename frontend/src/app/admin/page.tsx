"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Layers,
  AlertTriangle,
  Users,
  CreditCard,
  CheckCircle2,
  TrendingUp,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Sliders,
  FileCheck,
  Building2,
  ChevronRight,
  BadgeCheck,
  ShieldCheck,
  ArrowUpRight,
  UserCheck,
  Copy,
  Search,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminStatsQuery,
  useGetAdminListingsQuery,
  useGetAdminReportsQuery,
  useGetAdminTransactionsQuery,
  useUpdateListingModerationMutation,
} from "@/store/api/adminApi";
import { toast } from "sonner";

// Từ điển cắt nghĩa ngắn gọn, chuẩn màu sắc Design System cho các lý do khiếu nại
const REPORT_BADGE_MAP: Record<
  string,
  { label: string; className: string; isSevere: boolean }
> = {
  SCAM: {
    label: "Nghi vấn lừa đảo",
    className: "bg-rose-50 text-rose-700 border-rose-200",
    isSevere: true,
  },
  FAKE_LISTING: {
    label: "Phòng ảo / Lừa đảo",
    className: "bg-rose-50 text-rose-700 border-rose-200",
    isSevere: true,
  },
  FAKE_PHOTOS: {
    label: "Hình ảnh giả mạo",
    className: "bg-purple-50 text-purple-700 border-purple-200",
    isSevere: true,
  },
  WRONG_INFO: {
    label: "Sai thông tin phòng",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    isSevere: false,
  },
  WRONG_ADDRESS: {
    label: "Sai địa chỉ",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    isSevere: false,
  },
  DUPLICATED: {
    label: "Tin trùng lặp",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    isSevere: false,
  },
  DUPLICATE: {
    label: "Tin trùng lặp",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    isSevere: false,
  },
  UNREACHABLE: {
    label: "Không liên lạc được",
    className: "bg-orange-50 text-orange-700 border-orange-200",
    isSevere: false,
  },
  ALREADY_RENTED: {
    label: "Đã cho thuê",
    className: "bg-slate-100 text-slate-700 border-slate-200",
    isSevere: false,
  },
  EXPIRED: {
    label: "Đã hết phòng",
    className: "bg-slate-100 text-slate-700 border-slate-200",
    isSevere: false,
  },
  MAP_ERROR: {
    label: "Lỗi vị trí bản đồ",
    className: "bg-sky-50 text-sky-700 border-sky-200",
    isSevere: false,
  },
  OTHER: {
    label: "Lý do khác",
    className: "bg-slate-100 text-slate-700 border-slate-200",
    isSevere: false,
  },
};

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<"listings" | "reports" | null>(null);
  const [txSearch, setTxSearch] = useState("");

  const {
    data: stats,
    refetch: refetchStats,
    isFetching: isStatsFetching,
  } = useGetAdminStatsQuery();

  const {
    data: pendingListings,
    isLoading: isListingsLoading,
    refetch: refetchListings,
  } = useGetAdminListingsQuery({
    status: "PENDING",
    limit: 6,
  });

  const {
    data: pendingReports,
    isLoading: isReportsLoading,
    refetch: refetchReports,
  } = useGetAdminReportsQuery({
    status: "PENDING",
    limit: 6,
  });

  const {
    data: transactionsData,
    isLoading: isTxLoading,
    refetch: refetchTx,
  } = useGetAdminTransactionsQuery({
    limit: 8,
  });

  const [updateListing, { isLoading: isUpdating }] = useUpdateListingModerationMutation();

  const handleRefreshAll = () => {
    refetchStats();
    refetchListings();
    refetchReports();
    refetchTx();
    toast.success("Đã làm mới dữ liệu điều hành toàn sàn");
  };

  const handleQuickApprove = async (id: string, title: string) => {
    try {
      await updateListing({ id, status: "PUBLISHED" }).unwrap();
      toast.success(`Đã phê duyệt tin đăng: ${title}`);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể phê duyệt tin");
    }
  };

  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    toast.success(`Đã sao chép mã giao dịch: ${code}`);
  };

  const pendingListingCount = stats?.pendingListings || 0;
  const pendingReportCount = stats?.pendingReports || 0;
  const totalPendingTasks = pendingListingCount + pendingReportCount;

  // Tự động ưu tiên tab có việc cần xử lý gấp nhất
  const resolvedTab = useMemo(() => {
    if (activeTab !== null) return activeTab;
    if (pendingListingCount > 0) return "listings";
    if (pendingReportCount > 0) return "reports";
    return "listings";
  }, [activeTab, pendingListingCount, pendingReportCount]);

  // Lọc giao dịch PayOS theo từ khóa
  const filteredTransactions = useMemo(() => {
    const list = transactionsData?.items || [];
    if (!txSearch.trim()) return list.slice(0, 6);
    const q = txSearch.toLowerCase();
    return list.filter(
      (t) =>
        t.referenceCode?.toLowerCase().includes(q) ||
        t.userName?.toLowerCase().includes(q) ||
        t.userEmail?.toLowerCase().includes(q) ||
        t.userPhone?.toLowerCase().includes(q)
    );
  }, [transactionsData, txSearch]);

  // Dữ liệu thực tế phân bổ VIP, Kiểm định & Thành viên
  const totalListings = stats?.totalListings || 0;
  const vipDiamond = stats?.vipDiamondCount || 0;
  const vipGold = stats?.vipGoldCount || 0;
  const vipSilver = stats?.vipSilverCount || 0;
  const normalTin = stats?.normalCount || 0;
  const verifiedCount = stats?.verifiedListings || 0;

  const totalUsers = stats?.totalUsers || 0;
  const landlordsCount = stats?.landlordsCount || 0;
  const tenantsCount = stats?.tenantsCount || 0;

  const pctDiamond = totalListings > 0 ? Math.round((vipDiamond / totalListings) * 100) : 0;
  const pctGold = totalListings > 0 ? Math.round((vipGold / totalListings) * 100) : 0;
  const pctSilver = totalListings > 0 ? Math.round((vipSilver / totalListings) * 100) : 0;
  const pctNormal = totalListings > 0 ? Math.round((normalTin / totalListings) * 100) : 0;
  const pctVerified = totalListings > 0 ? Math.round((verifiedCount / totalListings) * 1000) / 10 : 0;

  const pctLandlords = totalUsers > 0 ? Math.round((landlordsCount / totalUsers) * 100) : 0;
  const pctTenants = totalUsers > 0 ? Math.round((tenantsCount / totalUsers) * 100) : 0;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* 1. Header tinh gọn, đồng bộ với các trang admin */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Tổng quan điều hành
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi tình hình kiểm duyệt tin, xử lý khiếu nại và giao dịch trên nền tảng
          </p>
        </div>

        {/* Action Buttons with Dynamic CTA */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={handleRefreshAll}
            disabled={isStatsFetching}
            className="inline-flex h-8 items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-3 rounded-md border border-slate-200 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            title="Cập nhật số liệu mới nhất"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isStatsFetching ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </button>

          <Link
            href="/admin/cau-hinh"
            className="inline-flex h-8 items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-3 rounded-md border border-slate-200 shadow-xs transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-slate-500" />
            <span>Cấu hình VIP</span>
          </Link>

          {/* Dynamic CTA: Chỉ đỏ khi có tin chờ duyệt, nếu bằng 0 chuyển sang màu trung tính để tránh báo động giả */}
          <Link
            href="/admin/tin-dang?status=PENDING"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer border",
              pendingListingCount > 0
                ? "bg-[#e03c31] hover:bg-[#c82b21] text-white border-transparent shadow-xs"
                : "bg-slate-100 hover:bg-slate-200/70 text-slate-600 border-slate-200"
            )}
          >
            <FileCheck className="w-3.5 h-3.5" />
            <span>Hàng đợi duyệt ({pendingListingCount})</span>
          </Link>
        </div>
      </div>

      {/* 2. Cảnh báo việc tồn đọng (chỉ hiện khi có tin hoặc khiếu nại cần xử lý) */}
      {totalPendingTasks > 0 && (
        <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-3 sm:px-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-amber-900">
                Tác vụ đang chờ Admin xử lý
              </p>
              <p className="text-xs text-amber-800/90 mt-0.5">
                Đang có{" "}
                {pendingListingCount > 0 && (
                  <><strong>{pendingListingCount} tin đăng mới</strong> cần kiểm duyệt</>
                )}
                {pendingListingCount > 0 && pendingReportCount > 0 && " và "}
                {pendingReportCount > 0 && (
                  <><strong>{pendingReportCount} khiếu nại</strong> cần xác minh giải quyết</>
                )}
                .
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {pendingListingCount > 0 && (
              <Link
                href="/admin/tin-dang?status=PENDING"
                className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-3 py-1.5 rounded-md transition-colors shadow-xs"
              >
                Kiểm duyệt tin
              </Link>
            )}
            {pendingReportCount > 0 && (
              <Link
                href="/admin/khieu-nai?status=PENDING"
                className="bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300 font-semibold text-xs px-3 py-1.5 rounded-md transition-colors"
              >
                Xem khiếu nại
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 3. 4 THẺ CHỈ SỐ QUẢN TRỊ TRỌNG TÂM */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Tài chính */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="text-xs text-slate-500 font-medium">Tài chính & Dòng tiền</p>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {formatCurrency(stats?.totalRevenue || 0)}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Tổng nạp: <strong className="text-slate-800 font-semibold">{formatCurrency(stats?.totalDeposited || 0)}</strong>
            </span>
            <Link
              href="/admin/tai-chinh"
              className="text-emerald-700 font-semibold hover:underline flex items-center"
            >
              Chi tiết <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>
        </div>

        {/* Metric 2: Hàng đợi duyệt tin */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="text-xs text-slate-500 font-medium">Hàng đợi kiểm duyệt</p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {stats?.pendingListings || 0}
                </h3>
                <span className="text-xs text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                  chờ duyệt
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Đang hiển thị: <strong className="text-blue-600 font-semibold">{stats?.publishedListings || 0} tin</strong>
            </span>
            <Link
              href="/admin/tin-dang?status=PENDING"
              className="text-[#e03c31] font-semibold hover:underline flex items-center"
            >
              Xử lý <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>
        </div>

        {/* Metric 3: Khiếu nại vi phạm */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="text-xs text-slate-500 font-medium">Tố cáo & Khiếu nại</p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {stats?.pendingReports || 0}
                </h3>
                <span className="text-xs text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                  cần xử lý
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Tổng ghi nhận: <strong className="text-slate-800 font-semibold">{stats?.totalReports || 0} vụ</strong>
            </span>
            <Link
              href="/admin/khieu-nai"
              className="text-rose-700 font-semibold hover:underline flex items-center"
            >
              Xử lý <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>
        </div>

        {/* Metric 4: Người dùng */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="text-xs text-slate-500 font-medium">Thành viên sàn</p>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {stats?.totalUsers || 0}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {stats?.landlordsCount || 0} chủ trọ • {stats?.tenantsCount || 0} khách
            </span>
            <Link
              href="/admin/nguoi-dung"
              className="text-blue-700 font-semibold hover:underline flex items-center"
            >
              Quản trị <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* 4. KHU VỰC VẬN HÀNH CHÍNH (FEED KIỂM DUYỆT & THỐNG KÊ CHI TIẾT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* CỘT TRÁI (8 CỘT): Danh sách tác vụ cần phê duyệt & xử lý */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            {/* Header Tabs chuyển đổi mượt mà */}
            <div className="border-b border-slate-200 bg-slate-50/70 p-3 sm:px-4 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                <button
                  onClick={() => setActiveTab("listings")}
                  className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    resolvedTab === "listings"
                      ? "bg-slate-900 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Tin chờ duyệt ({pendingListingCount})
                </button>
                <button
                  onClick={() => setActiveTab("reports")}
                  className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    resolvedTab === "reports"
                      ? "bg-slate-900 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Tố cáo vi phạm ({pendingReportCount})
                </button>
              </div>

              <Link
                href={
                  resolvedTab === "listings"
                    ? "/admin/tin-dang"
                    : "/admin/khieu-nai"
                }
                className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center gap-1"
              >
                <span>Xem toàn bộ</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* TAB 1: TIN CHỜ KIỂM DUYỆT */}
            {resolvedTab === "listings" && (
              <div className="p-3 sm:p-4">
                {isListingsLoading ? (
                  <div className="h-60 flex items-center justify-center text-xs text-slate-400">
                    Đang tải danh sách tin chờ duyệt...
                  </div>
                ) : !pendingListings?.items?.length ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <p className="font-bold text-slate-800 text-sm">Hàng đợi kiểm duyệt trống</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Tất cả tin đăng phòng trọ mới đều đã được kiểm tra chất lượng và phê duyệt.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {pendingListings.items.map((listing) => {
                      const coverImage = listing.images?.find((img) => img.isCover)?.imageUrl || listing.images?.[0]?.imageUrl;
                      const district = listing.room?.property?.district || "Toàn quốc";
                      const ward = listing.room?.property?.ward || "";

                      return (
                        <div
                          key={listing.id}
                          className="py-3 px-2 rounded-lg hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {/* Room Thumbnail */}
                            <div className="w-16 h-16 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 relative">
                              {coverImage ? (
                                <img
                                  src={coverImage}
                                  alt={listing.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                  <Building2 className="w-6 h-6" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-rose-600 text-xs sm:text-sm">
                                  {formatCurrency(listing.rentalPrice)}/tháng
                                </span>
                                <span className="text-slate-300">•</span>
                                <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-xs font-medium">
                                  {ward ? `${ward}, ${district}` : district}
                                </span>
                                {listing.isVerified && (
                                  <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs font-semibold border border-blue-200">
                                    <BadgeCheck className="w-3.5 h-3.5 text-blue-600" />
                                    Tích Xanh
                                  </span>
                                )}
                              </div>

                              <p className="font-semibold text-slate-900 text-xs sm:text-sm line-clamp-1">
                                {listing.title}
                              </p>

                              <p className="text-xs text-slate-500">
                                Đăng bởi: <strong className="text-slate-700 font-medium">{listing.poster.fullName}</strong>
                                {listing.poster.phoneNumber?.number && ` (${listing.poster.phoneNumber.number})`}
                                <span className="text-slate-300 mx-1.5">•</span>
                                <span>{new Date(listing.createdAt).toLocaleDateString("vi-VN")}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <button
                              onClick={() => handleQuickApprove(listing.id, listing.title)}
                              disabled={isUpdating}
                              className="h-8 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-60"
                              title="Duyệt nhanh tin đăng"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Duyệt</span>
                            </button>

                            <Link
                              href="/admin/tin-dang"
                              className="h-8 px-3 rounded-md bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs border border-slate-200 flex items-center transition-colors shadow-xs"
                            >
                              Thẩm định
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: KHIẾU NẠI & TỐ CÁO (Nâng cấp giao diện theo gợi ý) */}
            {resolvedTab === "reports" && (
              <div className="p-3 sm:p-4">
                {isReportsLoading ? (
                  <div className="h-60 flex items-center justify-center text-xs text-slate-400">
                    Đang tải danh sách khiếu nại...
                  </div>
                ) : !pendingReports?.items?.length ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <p className="font-bold text-slate-800 text-sm">Không có khiếu nại vi phạm</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Môi trường phòng trọ và dữ liệu đăng tin hiện tại đang an toàn, minh bạch.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingReports.items.map((report) => {
                      const badge = REPORT_BADGE_MAP[report.reason] || {
                        label: report.reason || "Khiếu nại",
                        className: "bg-slate-100 text-slate-700 border-slate-200",
                        isSevere: false,
                      };

                      return (
                        <div
                          key={report.id}
                          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-slate-300 hover:bg-slate-50/50 transition-all text-xs"
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            {/* Icon trạng thái đồng bộ màu theo mức độ nghiêm trọng */}
                            <div
                              className={cn(
                                "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border",
                                badge.isSevere
                                  ? "bg-rose-50 border-rose-100 text-rose-600"
                                  : "bg-amber-50 border-amber-100 text-amber-600"
                              )}
                            >
                              <ShieldAlert className="size-4" />
                            </div>

                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold", badge.className)}>
                                  {badge.label}
                                </span>
                                <span className="text-xs text-slate-400">
                                  {new Date(report.createdAt).toLocaleDateString("vi-VN")}
                                </span>
                              </div>

                              <h4 className="truncate text-xs sm:text-sm font-semibold text-slate-900">
                                {report.listing?.title || `Tin #${report.listingId.slice(-8)}`}
                              </h4>

                              <p className="truncate text-xs text-slate-500">
                                Người báo cáo: <span className="font-semibold text-slate-700">{report.reporter?.fullName || "Khách thuê"}</span>
                                {report.description && ` — "${report.description}"`}
                              </p>
                            </div>
                          </div>

                          <Link
                            href="/admin/khieu-nai"
                            className="shrink-0 self-end sm:self-center inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 group-hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer shadow-xs"
                          >
                            <span>Xử lý khiếu nại</span>
                            <ArrowRight className="size-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* CỘT PHẢI (4 CỘT): 3 Khối Thống kê hữu ích & Tinh gọn (Đã bỏ khối Lối tắt thừa) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Khối 1: Phân bổ Gói VIP */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Cơ cấu Gói VIP Sàn
              </h3>
              <Link
                href="/admin/cau-hinh"
                className="text-xs text-[#e03c31] font-semibold hover:underline"
              >
                Cấu hình giá
              </Link>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-semibold text-rose-700">VIP Kim Cương</span>
                  <span className="text-slate-500 font-medium">{pctDiamond}% tin</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-rose-600 rounded-full" style={{ width: `${pctDiamond}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-semibold text-amber-700">VIP Vàng</span>
                  <span className="text-slate-500 font-medium">{pctGold}% tin</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pctGold}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-semibold text-blue-700">VIP Bạc</span>
                  <span className="text-slate-500 font-medium">{pctSilver}% tin</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pctSilver}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-600">Tin Thường</span>
                  <span className="text-slate-500 font-medium">{pctNormal}% tin</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-slate-400 rounded-full" style={{ width: `${pctNormal}%` }} />
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400 pt-1 leading-relaxed">
              * Gói VIP Kim Cương được hiển thị ưu tiên hàng đầu trong các kết quả tìm kiếm.
            </p>
          </div>

          {/* Khối 2: Độ tin cậy & Tích Xanh */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <BadgeCheck className="w-4 h-4 text-blue-600" />
              Độ tin cậy & Tích Xanh
            </h3>

            <div className="bg-blue-50/70 border border-blue-100 rounded-lg p-3 text-xs text-blue-900 space-y-1">
              <p className="font-semibold text-xs">{pctVerified}% tin đã được xác thực</p>
              <p className="text-xs text-blue-800/80 leading-relaxed">
                {verifiedCount} / {totalListings} tin được nhân sự Trọ Mate kiểm tra thực địa hoặc xác minh qua sổ đỏ / CCCD chủ nhà.
              </p>
            </div>

            <Link
              href="/admin/tin-dang"
              className="inline-flex items-center justify-center w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md font-semibold text-xs transition-colors"
            >
              Xem danh sách tin đã cấp Tích Xanh
            </Link>
          </div>

          {/* Khối 3: Thống kê cơ cấu người dùng (Thay thế hoàn toàn khối Lối tắt thừa) */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                Cơ cấu Thành viên sàn
              </h3>
              <Link
                href="/admin/nguoi-dung"
                className="text-xs text-[#e03c31] font-semibold hover:underline"
              >
                Quản lý
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                <span className="text-slate-400 block mb-0.5">Chủ trọ</span>
                <span className="font-bold text-slate-800 text-sm">{landlordsCount}</span>
                <span className="text-slate-400 text-xs ml-1">({pctLandlords}%)</span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                <span className="text-slate-400 block mb-0.5">Khách tìm trọ</span>
                <span className="font-bold text-slate-800 text-sm">{tenantsCount}</span>
                <span className="text-slate-400 text-xs ml-1">({pctTenants}%)</span>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Tổng cộng {totalUsers} tài khoản đang đăng ký và sử dụng dịch vụ trên nền tảng Trọ Mate.
            </p>
          </div>
        </div>
      </div>

      {/* 5. GIAO DỊCH NẠP TIỀN PAYOS GẦN ĐÂY (Nâng cấp bộ lọc nhanh, hover dòng, nút copy mã) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:px-5 border-b border-slate-100 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              Giao dịch nạp tiền PayOS gần đây
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nhật ký biến động dòng tiền nạp tự động vào ví từ chủ trọ và khách thuê
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Ô tìm kiếm/lọc nhanh mã GD */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Lọc mã MEM-..., email..."
                className="h-8 w-44 sm:w-56 rounded-md border border-slate-200 bg-[#f8fafc] pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-300 focus:bg-white focus:outline-none transition-all"
              />
            </div>

            <Link
              href="/admin/tai-chinh"
              className="inline-flex h-8 items-center gap-1 text-xs font-semibold text-[#e03c31] hover:underline shrink-0"
            >
              <span>Đối soát chi tiết</span>
              <ChevronRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {isTxLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Đang tải danh sách giao dịch...
            </div>
          ) : !filteredTransactions?.length ? (
            <div className="py-8 text-center text-xs text-slate-500">
              {txSearch ? "Không tìm thấy giao dịch phù hợp với từ khóa tìm kiếm." : "Chưa có giao dịch nạp tiền nào được ghi nhận gần đây."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-3 pl-2">Mã tham chiếu / Thời gian</th>
                    <th className="py-3">Người nạp</th>
                    <th className="py-3">Phương thức</th>
                    <th className="py-3 text-right">Số tiền nạp</th>
                    <th className="py-3 pr-2 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="group hover:bg-[#f8fafc] transition-colors"
                    >
                      {/* Cột Mã GD + Nút Copy */}
                      <td className="py-3.5 pl-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-900">
                            {tx.referenceCode}
                          </span>
                          <button
                            onClick={() => handleCopyCode(tx.referenceCode)}
                            title="Sao chép mã giao dịch"
                            className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-all cursor-pointer"
                          >
                            <Copy className="size-3" />
                          </button>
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

                      {/* Cột Người nạp */}
                      <td className="py-3.5">
                        <div className="font-semibold text-slate-900">
                          {tx.userName || "Người dùng"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {tx.userEmail || tx.userPhone || "—"}
                        </div>
                      </td>

                      {/* Cột Phương thức */}
                      <td className="py-3.5">
                        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {tx.paymentMethod === "QR_PAYMENT" ? "PayOS QR" : tx.paymentMethod || "Chuyển khoản"}
                        </span>
                      </td>

                      {/* Cột Số tiền nạp */}
                      <td className="py-3.5 text-right font-bold text-emerald-600">
                        +{formatCurrency(tx.amount)}
                      </td>

                      {/* Cột Trạng thái */}
                      <td className="py-3.5 pr-2 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold",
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
