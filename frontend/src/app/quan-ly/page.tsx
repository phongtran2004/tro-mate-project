"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Eye,
  Users,
  Layers,
  Clock,
  Phone,
  MessageSquare,
  ArrowUpRight,
  PlusCircle,
  ExternalLink,
  Copy,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
  User,
  Loader2,
  Video,
  Zap,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLeads } from "@/context/LeadContext";
import { useSocket } from "@/context/SocketContext";
import { LeadStatus } from "@/types/lead";
import { useGetMyListingsQuery, useGetMyListingStatsQuery } from "@/store/api/listingApi";
import { formatCurrency, formatPrice } from "@/lib/utils";
import { toast } from "sonner";
import { ZaloIcon } from "@/components/common/ZaloIcon";
import DashboardPromoBanner from "@/components/dashboard/DashboardPromoBanner";
import DashboardAnalyticsCharts from "@/components/dashboard/DashboardAnalyticsCharts";
import { PushListingModal } from "@/components/dashboard/PushListingModal";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { RenterDashboard } from "@/components/dashboard/RenterDashboard";
import { EXPIRING_SOON_DAYS, isExpiringSoon } from "@/components/dashboard/ListingManager";
import { isLeadInRange } from "@/components/dashboard/LeadManager";
import { RangeFilter } from "@/components/dashboard/RangeFilter";
import { useAccountMode } from "@/hooks/useAccountMode";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { parseRange, rangeLabel } from "@/lib/dateRange";

export default function DashboardOverviewPage() {
  // Bộ lọc thời gian đọc từ URL (useSearchParams) nên trang cần nằm trong Suspense
  return (
    <Suspense
      fallback={
        <div className="py-24 flex items-center justify-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải trang tổng quan...
        </div>
      }
    >
      <DashboardOverview />
    </Suspense>
  );
}

function DashboardOverview() {
  const { user, wallet, isAuthenticated } = useAuth();
  const { leads, updateLeadStatus, isLoading: isLeadsLoading } = useLeads();
  const { isConnected } = useSocket();

  const [isAlertDismissed, setIsAlertDismissed] = useState(false);
  const [isOnboardingCollapsed, setIsOnboardingCollapsed] = useState(false);
  const [isOnboardingDismissed, setIsOnboardingDismissed] = useState(false);
  const [pushModalTarget, setPushModalTarget] = useState<{ id: string; title: string } | null>(null);
  // Mốc thời gian chốt khi mở trang để con số "khách mới" ổn định giữa các lần vẽ
  const [openedAt] = useState(() => Date.now());
  // Khoảng thời gian của các thẻ chỉ số, biểu đồ và danh sách khách mới (?range=, mặc định 7 ngày qua)
  const filters = useQueryFilters();
  const range = parseRange(filters.get("range"), "7d");
  const rangeText = rangeLabel(range);

  // Lấy tin đăng thực tế của chủ trọ từ API backend (kèm auto-refetch)
  const { mode } = useAccountMode();
  const {
    data: apiMyListings,
    isLoading: isListingsLoading,
    refetch: refetchListings,
    fulfilledTimeStamp: listingsFetchedAt,
  } = useGetMyListingsQuery(
    undefined,
    {
      skip: !isAuthenticated,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );

  // Lượt xem, lịch hẹn và chuỗi theo ngày của khoảng đang chọn (tính ở máy chủ theo giờ Việt Nam)
  const { data: stats, isFetching: isStatsLoading } = useGetMyListingStatsQuery(range, {
    skip: !isAuthenticated || mode !== "LANDLORD",
    refetchOnFocus: true,
  });

  // Số dư ví thực tế
  const balance = wallet?.mainBalance ?? 0;

  // Dữ liệu tin đăng thực tế từ API
  const displayListings = useMemo(() => {
    return apiMyListings?.items || [];
  }, [apiMyListings]);

  // Dữ liệu khách hàng thực tế từ API
  const displayLeads = useMemo(() => {
    return leads || [];
  }, [leads]);

  // Các chỉ số tính toán từ dữ liệu thật
  const totalViews = displayListings.reduce((acc, curr) => acc + (curr.performance?.views || 0), 0);
  const totalLeads = displayLeads.length;
  const activeListingsCount = displayListings.filter((l) => l.status === "PUBLISHED").length;
  // Khách liên hệ lần đầu trong khoảng đang chọn, mới nhất trước (cùng điều kiện với bộ lọc ?range= của trang khách hàng)
  const leadsInRange = useMemo(
    () =>
      displayLeads
        .filter((lead) => isLeadInRange(lead, range, openedAt))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [displayLeads, range, openedAt],
  );
  const newLeadsInRange = leadsInRange.length;
  const leadsHref = `/quan-ly/khach-hang?range=${range}`;
  const publishedListings = displayListings.filter((l) => l.status === "PUBLISHED");

  // Đếm tin đang hiển thị sắp hết hạn trong 3 ngày tới (cùng điều kiện với bộ lọc ?expiring=3d)
  const expiringListingsCount = displayListings.filter((l) => isExpiringSoon(l, listingsFetchedAt ?? 0)).length;

  // Kiểm tra cảnh báo số dư ví
  const isLowBalance = balance < 50000;

  // Lộ trình 3 bước cho chủ trọ (tính trên trạng thái thực tế)
  const step1Done = balance > 0;
  const step2Done = activeListingsCount > 0;
  const step3Done = totalLeads > 0;
  const completedSteps = (step1Done ? 1 : 0) + (step2Done ? 1 : 0) + (step3Done ? 1 : 0);
  const progressPercent = Math.round((completedSteps / 3) * 100);
  // Chỉ hiển thị khi chưa hoàn thành cả 3 bước và chưa bị tắt
  const showOnboarding = completedSteps < 3 && !isOnboardingDismissed;

  const handleCopyPhone = (phone: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    toast.success(`Đã sao chép số điện thoại: ${phone}`);
  };


  const getLeadStatusBadge = (status?: string) => {
    switch (status) {
      case "NEW":
        return "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100";
      case "CONTACTED":
        return "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100";
      case "APPOINTMENT":
        return "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100";
      case "RENTED":
        return "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100";
      case "REJECTED":
        return "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200";
      default:
        return "bg-blue-50 text-blue-700 border-blue-200";
    }
  };

  // Tài khoản chưa từng đăng tin (kể cả nháp, đã ẩn, hết hạn) và chưa có khách: trang tổng quan của người đi thuê.
  // Dùng chung quy tắc với thanh điều hướng; chờ có dữ liệu mới vẽ để không nháy giao diện chủ trọ cho người thuê.
  if (mode === "LOADING") {
    return (
      <div className="py-24 flex items-center justify-center text-xs text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải trang tổng quan...
      </div>
    );
  }
  if (mode === "RENTER") return <RenterDashboard />;

  return (
    <div className="space-y-5">
      {/* Cảnh báo số dư ví thấp (Low Balance Alert) */}
      {isLowBalance && !isAlertDismissed && (
        <div className="bg-amber-50 border border-amber-200/90 rounded-xl p-3 sm:px-4 text-xs flex items-center justify-between gap-3 text-amber-900 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <p className="truncate">
              <span className="font-bold">Số dư ví thấp:</span> Hiện còn{" "}
              <span className="font-bold text-[#e03c31]">{formatCurrency(balance)}</span>. Hãy nạp thêm để đảm bảo dịch vụ tự động đẩy tin không bị gián đoạn.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/bang-gia"
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition-colors shadow-xs"
            >
              Nạp tiền ngay
            </Link>
            <button
              onClick={() => setIsAlertDismissed(true)}
              title="Đóng thông báo"
              className="p-1 hover:bg-amber-100 rounded text-amber-600 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 1. Welcome Banner - Giữ tone màu đỏ thương hiệu của Trọ Mate nhưng thiết kế tinh gọn, vừa mắt */}
      <div className="bg-[#b91c1c] rounded-xl p-5 sm:p-6 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="inline-flex items-center bg-red-900/70 text-amber-300 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-amber-300/30">
              Trung tâm Quản trị Chủ trọ
            </span>
            <span className="text-red-200 text-xs hidden sm:inline">•</span>
            <span className="text-red-100 text-xs">
              {newLeadsInRange > 0
                ? `${newLeadsInRange} khách mới · ${rangeText}`
                : activeListingsCount > 0
                  ? `${activeListingsCount} tin đăng đang hoạt động`
                  : "Sẵn sàng đăng tin và kết nối khách thuê"}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Xin chào, {user?.fullName || "Chủ trọ"} 👋
          </h1>
          <p className="text-xs text-red-100 mt-1">
            Chào mừng bạn quay lại hệ thống quản lý phòng trọ Trọ Mate.
          </p>
        </div>

        <Link
          href="/dang-tin"
          className="inline-flex items-center justify-center gap-2 bg-white text-[#e03c31] hover:bg-slate-50 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-lg shadow-xs transition-colors self-start sm:self-auto shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Đăng tin phòng mới</span>
        </Link>
      </div>

      {/* Banner dịch vụ quảng bá xoay vòng (Đã điều chỉnh nội dung & tốc độ êm ái) */}
      <DashboardPromoBanner />

      {/* Lộ trình 3 bước khởi đầu nhanh cho chủ trọ (Onboarding Guide) - Chỉ hiển thị khi chưa xong 3 bước */}
      {showOnboarding && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-4.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-bold text-xs sm:text-sm text-slate-900">
                  Lộ trình khởi đầu nhanh cùng Trọ Mate (3 bước để có khách thuê)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Đã hoàn thành {completedSteps}/3 bước ({progressPercent}%)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsOnboardingCollapsed(!isOnboardingCollapsed)}
                className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 font-medium transition-colors cursor-pointer"
              >
                <span>{isOnboardingCollapsed ? "Mở rộng" : "Thu gọn"}</span>
                {isOnboardingCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setIsOnboardingDismissed(true)}
                title="Ẩn lộ trình"
                className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Thanh tiến độ */}
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {!isOnboardingCollapsed && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
              {/* Bước 1 */}
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${step1Done ? "bg-emerald-50/50 border-emerald-200/70" : "bg-slate-50 border-slate-200"
                  }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${step1Done ? "text-emerald-600" : "text-slate-300"}`}
                />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-[11px]">1. Kích hoạt ví & Nạp tiền</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {step1Done ? "Ví đã sẵn sàng hoạt động" : "Nạp tối thiểu 20k để đẩy tin"}
                  </p>
                </div>
              </div>

              {/* Bước 2 */}
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${step2Done ? "bg-emerald-50/50 border-emerald-200/70" : "bg-slate-50 border-slate-200"
                  }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${step2Done ? "text-emerald-600" : "text-slate-300"}`}
                />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-[11px]">2. Đăng bài phòng trọ</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {step2Done ? `${activeListingsCount} tin đang hoạt động` : "Tạo bài viết thu hút bằng AI"}
                  </p>
                </div>
              </div>

              {/* Bước 3 */}
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${step3Done ? "bg-emerald-50/50 border-emerald-200/70" : "bg-slate-50 border-slate-200"
                  }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${step3Done ? "text-emerald-600" : "text-slate-300"}`}
                />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-[11px]">3. Nhận cuộc gọi & chốt phòng</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {step3Done ? `${totalLeads} khách hàng quan tâm` : "Sẵn sàng đón khách xem phòng"}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Hàng 4 Thẻ Thống Kê - Cập nhật Realtime qua WebSocket */}
      {/* <div className="flex items-center justify-between pb-0.5">
        <h2 className="text-xs sm:text-sm font-bold text-slate-800 tracking-tight">
          Hiệu quả hoạt động tin đăng
        </h2>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white border border-slate-200 shadow-2xs">
          <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400"}`} />
          <span className={isConnected ? "text-emerald-700 font-bold" : "text-slate-500 font-medium"}>
            {isConnected ? "Realtime đang bật" : "Đang kết nối..."}
          </span>
        </div>
      </div> */}
      {/* Bộ lọc thời gian: thẻ "Lượt xem tin", "Khách hàng quan tâm mới", danh sách khách mới và biểu đồ tính theo khoảng này */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h2 className="text-xs sm:text-sm font-bold text-slate-800 tracking-tight">Hiệu quả hoạt động tin đăng</h2>
        <RangeFilter value={range} onChange={(value) => filters.set({ range: value === "7d" ? null : value })} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          href={`/quan-ly/tin-dang?sort=views&range=${range}`}
          icon={Eye}
          tone="red"
          label="Lượt xem tin"
          value={stats && stats.range === range ? stats.views : "…"}
          scope={rangeText}
          hint={
            stats?.viewsBasis === "viewCount"
              ? "Cộng dồn mọi tin · xếp theo lượt xem"
              : "Lượt mở trang chi tiết · xếp theo lượt xem"
          }
        />
        <KpiCard
          href={leadsHref}
          icon={Users}
          tone="blue"
          label="Khách hàng quan tâm mới"
          value={newLeadsInRange}
          scope={rangeText}
          hint={range === "all" ? undefined : `Tổng ${totalLeads} từ trước tới nay`}
        />
        <KpiCard
          href="/quan-ly/tin-dang?status=PUBLISHED"
          icon={Layers}
          tone="green"
          label="Tin đang hiển thị"
          value={activeListingsCount}
          scope="Hiện tại"
        />
        <KpiCard
          href={`/quan-ly/tin-dang?status=PUBLISHED&expiring=${EXPIRING_SOON_DAYS}d`}
          icon={Clock}
          tone="purple"
          label="Tin sắp hết hạn"
          value={expiringListingsCount}
          scope={`Trong ${EXPIRING_SOON_DAYS} ngày tới`}
          hint={expiringListingsCount > 0 ? "Cần gia hạn" : undefined}
        />
      </div>

      {/* 3. Lưới 2 Cột Thao Tác Thực Tế - Áp dụng cấu trúc card p-5 sm:p-6, border-slate-200, item p-3 bg-slate-50 của UI cũ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
        {/* CỘT TRÁI: Khách hàng mới liên hệ */}
        <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-1.5">
              Khách hàng mới liên hệ
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{rangeText}</span>
            </h2>
            <Link
              href={leadsHref}
              className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center"
            >
              Xem tất cả <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>

          {isLeadsLoading ? (
            <div className="h-[220px] flex flex-col items-center justify-center py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-200">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400 mb-2" />
              <p className="text-slate-500">Đang tải danh sách khách hàng...</p>
            </div>
          ) : leadsInRange.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-200">
              <Users className="w-7 h-7 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">
                {displayLeads.length === 0 ? "Chưa có khách hàng liên hệ mới" : `Không có khách mới · ${rangeText}`}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {displayLeads.length === 0
                  ? "Khách liên hệ hoặc nhắn tin qua tin đăng sẽ xuất hiện tại đây"
                  : "Chọn khoảng thời gian dài hơn ở bộ lọc phía trên để xem khách cũ hơn"}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {leadsInRange.slice(0, 3).map((lead) => {
                const cleanPhone = (lead.phoneNumber || "").replace(/[^0-9]/g, "");
                const zaloUrl = `https://zalo.me/${cleanPhone.replace(/^0/, "84")}`;

                return (
                  <div
                    key={lead.id}
                    className="h-[68px] max-sm:h-auto max-sm:flex-wrap max-sm:gap-y-2 p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 max-sm:basis-full">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                        <User className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate leading-snug">{lead.customerName}</p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {lead.phoneNumber} · {lead.listingTitle || "Phòng trọ cho thuê"}
                        </p>
                      </div>
                    </div>

                    {/* Nút hành động nhanh - Cố định kích thước để thẳng hàng tuyệt đối */}
                    <div className="flex items-center gap-1.5 shrink-0 max-sm:ml-auto">
                      <button
                        onClick={(e) => handleCopyPhone(lead.phoneNumber, e)}
                        title="Sao chép SĐT"
                        className="h-7 w-[78px] rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200 flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3 text-slate-400" />
                        <span>Sao chép</span>
                      </button>
                      <a
                        href={`tel:${cleanPhone}`}
                        title="Gọi ngay"
                        onClick={() => {
                          if (lead.status === "NEW") {
                            updateLeadStatus(lead.id, "CONTACTED");
                          }
                        }}
                        className="h-7 w-7 rounded-lg bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 hover:border-emerald-300 border border-slate-200 flex items-center justify-center transition-colors shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={zaloUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Nhắn tin Zalo"
                        onClick={() => {
                          if (lead.status === "NEW") {
                            updateLeadStatus(lead.id, "CONTACTED");
                          }
                        }}
                        className="h-7 w-7 rounded-lg bg-white hover:bg-blue-50 text-slate-600 hover:border-blue-300 border border-slate-200 flex items-center justify-center transition-colors shrink-0"
                      >
                        <ZaloIcon size={16} />
                      </a>
                      <select
                        value={lead.status || "NEW"}
                        onChange={(e) => updateLeadStatus(lead.id, e.target.value as LeadStatus)}
                        title="Nhấp để đổi trạng thái khách hàng"
                        className={`h-7 w-[96px] rounded-lg border text-[10px] font-bold tracking-tight text-center shrink-0 cursor-pointer appearance-none transition-colors px-1 ${getLeadStatusBadge(
                          lead.status
                        )}`}
                      >
                        <option value="NEW">Mới liên hệ</option>
                        <option value="CONTACTED">Đã tư vấn</option>
                        <option value="APPOINTMENT">Đã hẹn xem</option>
                        <option value="RENTED">Đã chốt thuê</option>
                        <option value="REJECTED">Hủy / Từ chối</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* CỘT PHẢI: Tin đăng đang hoạt động */}
        <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-slate-900">Tin đăng đang hoạt động</h2>
            <Link
              href="/quan-ly/tin-dang"
              className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center"
            >
              Quản lý tin <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>

          {isListingsLoading ? (
            <div className="h-[220px] flex flex-col items-center justify-center py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-200">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400 mb-2" />
              <p className="text-slate-500">Đang tải danh sách bài đăng...</p>
            </div>
          ) : publishedListings.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-200">
              <Layers className="w-7 h-7 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">Chưa có tin nào đang hiển thị</p>
              <p className="text-[11px] text-slate-400 mt-0.5 mb-2.5">
                Đăng tin để tiếp cận sinh viên và người đi làm đang tìm phòng
              </p>
              <Link
                href="/dang-tin"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] text-white font-semibold text-xs transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Đăng tin ngay
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {publishedListings.slice(0, 3).map((item) => {
                const coverImage =
                  (typeof item.images?.[0] === "string" ? item.images[0] : (item.images?.[0] as any)?.imageUrl) ||
                  "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=300&q=80";

                const daysLeft = item.expiresAt
                  ? Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / (1000 * 3600 * 24))
                  : null;

                return (
                  <div
                    key={item.id}
                    className="h-[68px] max-sm:h-auto max-sm:flex-wrap max-sm:gap-y-2 p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 max-sm:basis-full">
                      <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
                        <Image
                          src={coverImage}
                          alt={item.title}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                        {item.videoUrl && (
                          <div className="absolute bottom-0 right-0 bg-rose-600 text-white p-0.5 rounded-tl shadow-xs">
                            <Video className="w-2.5 h-2.5 fill-white" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="font-bold text-slate-900 truncate leading-snug">{item.title}</p>
                          {item.isSpotlight && (
                            <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#e03c31] text-white">
                              <Zap className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                              Đang đẩy tin
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[11px] flex-wrap">
                          <span className="font-bold text-[#e03c31]">
                            {formatPrice(item.price?.monthly || 0)}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500 flex items-center gap-0.5">
                            <Eye className="w-3 h-3 text-slate-400" />
                            {item.performance?.views || 0} lượt xem
                          </span>
                          {daysLeft !== null && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${daysLeft <= 3
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                  }`}
                              >
                                {daysLeft <= 0 ? "Hết hạn hôm nay" : `Còn ${daysLeft} ngày`}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Nút hành động - Cố định kích thước để thẳng hàng tuyệt đối */}
                    <div className="flex items-center gap-1.5 shrink-0 max-sm:ml-auto">
                      <Link
                        href={`/phong-tro/${item.slug}`}
                        target="_blank"
                        title="Xem trang hiển thị thực tế"
                        className="h-7 w-[64px] rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200 transition-colors flex items-center justify-center gap-1 shrink-0"
                      >
                        <span>Xem</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>
                      <button
                        onClick={() => setPushModalTarget({ id: item.id, title: item.title })}
                        title={item.isSpotlight ? "Gia hạn thêm 60 phút Spotlight" : "Đẩy tin lên đầu trang Spotlight"}
                        className={`h-7 px-2.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                          item.isSpotlight
                            ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300"
                            : "bg-red-50 hover:bg-red-100 text-[#e03c31] border-red-200"
                        }`}
                      >
                        <Zap className={`w-3 h-3 ${item.isSpotlight ? "fill-amber-600 text-amber-600" : "text-[#e03c31]"}`} />
                        <span>{item.isSpotlight ? "Gia hạn" : "Đẩy tin"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 4. Khối Biểu đồ Phân tích & Xu hướng tương tác hằng ngày */}
      <DashboardAnalyticsCharts
        isEmpty={displayListings.length === 0 && displayLeads.length === 0}
        totalViews={totalViews}
        totalLeads={totalLeads}
        range={range}
        stats={stats && stats.range === range ? stats : undefined}
        isStatsLoading={isStatsLoading}
        leads={leadsInRange}
        leadsHref={leadsHref}
      />

      {/* Push Listing Modal */}
      {pushModalTarget && (
        <PushListingModal
          isOpen={!!pushModalTarget}
          onClose={() => setPushModalTarget(null)}
          listingId={pushModalTarget.id}
          listingTitle={pushModalTarget.title}
          onPushSuccess={() => {
            refetchListings();
          }}
        />
      )}
    </div>
  );
}
