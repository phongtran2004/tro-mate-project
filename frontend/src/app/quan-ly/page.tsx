"use client";

import React, { useMemo, useState } from "react";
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
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useListings } from "@/context/ListingContext";
import { useLeads } from "@/context/LeadContext";
import { useGetMyListingsQuery } from "@/store/api/listingApi";
import { formatCurrency, formatPrice } from "@/lib/utils";
import { toast } from "sonner";
import DashboardPromoBanner from "@/components/dashboard/DashboardPromoBanner";
import DashboardAnalyticsCharts from "@/components/dashboard/DashboardAnalyticsCharts";

const SAMPLE_DEMO_LISTINGS = [
  {
    id: "demo-listing-1",
    slug: "phong-tro-cao-cap-full-noi-that-ban-cong-bach-khoa",
    title: "Phòng trọ Studio ban công thoáng mát, full tiện nghi - Gần ĐH Bách Khoa",
    price: { monthly: 3800000 },
    images: ["https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=600&q=80"],
    status: "PUBLISHED",
    performance: { views: 420, leadsCount: 5, savedCount: 18 },
    expiresAt: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "demo-listing-2",
    slug: "can-ho-mini-studio-tach-bep-may-giat-rieng-cau-giay",
    title: "Căn hộ mini Studio tách bếp, máy giặt riêng, giờ giấc tự do - Cầu Giấy",
    price: { monthly: 4500000 },
    images: ["https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80"],
    status: "PUBLISHED",
    performance: { views: 650, leadsCount: 8, savedCount: 32 },
    expiresAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "demo-listing-3",
    slug: "sleepbox-ktx-cao-cap-bao-tron-goi-dien-nuoc-binh-thanh",
    title: "Sleepbox / KTX cao cấp bao trọn gói điện nước máy lạnh - Bình Thạnh",
    price: { monthly: 1600000 },
    images: ["https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80"],
    status: "PUBLISHED",
    performance: { views: 210, leadsCount: 3, savedCount: 9 },
    expiresAt: new Date(Date.now() + 18 * 24 * 3600 * 1000).toISOString(),
  },
];

const SAMPLE_DEMO_LEADS = [
  {
    id: "lead-demo-1",
    customerName: "Nguyễn Văn An",
    phoneNumber: "0982345678",
    listingTitle: "Phòng trọ Studio ban công thoáng mát - ĐH Bách Khoa",
    status: "MỚI",
    createdAt: new Date().toISOString(),
  },
  {
    id: "lead-demo-2",
    customerName: "Trần Thị Bích Ngọc",
    phoneNumber: "0913456789",
    listingTitle: "Căn hộ mini Studio tách bếp, máy giặt riêng - Cầu Giấy",
    status: "ĐÃ GỌI",
    createdAt: new Date().toISOString(),
  },
  {
    id: "lead-demo-3",
    customerName: "Lê Hoàng Minh",
    phoneNumber: "0978901234",
    listingTitle: "Sleepbox / KTX cao cấp bao trọn gói điện nước",
    status: "HẸN XEM",
    createdAt: new Date().toISOString(),
  },
];

export default function DashboardOverviewPage() {
  const { user, wallet, isAuthenticated } = useAuth();
  const { userListings } = useListings();
  const { leads, updateLeadStatus } = useLeads();

  const [isAlertDismissed, setIsAlertDismissed] = useState(false);
  const [isOnboardingCollapsed, setIsOnboardingCollapsed] = useState(false);
  const [isOnboardingDismissed, setIsOnboardingDismissed] = useState(false);
  const [demoLeads, setDemoLeads] = useState(SAMPLE_DEMO_LEADS);
  const [viewMode, setViewMode] = useState<"empty" | "active">("empty");

  // Lấy tin đăng thực tế của chủ trọ từ API
  const { data: apiMyListings } = useGetMyListingsQuery(
    undefined,
    { skip: !isAuthenticated }
  );

  const effectiveBalance = viewMode === "empty" ? 0 : (wallet?.mainBalance ?? 180000);

  const displayListings = useMemo(() => {
    if (viewMode === "empty") return [];
    if (apiMyListings?.items && apiMyListings.items.length > 0) {
      return apiMyListings.items;
    }
    if (userListings && userListings.length > 0) {
      return userListings;
    }
    return SAMPLE_DEMO_LISTINGS as any[];
  }, [viewMode, apiMyListings, userListings]);

  const displayLeads = useMemo(() => {
    if (viewMode === "empty") return [];
    if (leads && leads.length > 0) {
      return leads;
    }
    return demoLeads;
  }, [viewMode, leads, demoLeads]);

  // Các chỉ số tính toán
  const totalViews = displayListings.reduce((acc, curr) => acc + (curr.performance?.views || 0), 0);
  const totalLeads = displayLeads.length;
  const activeListingsCount = displayListings.filter((l) => l.status === "PUBLISHED").length;

  // Đếm tin sắp hết hạn trong 3 ngày tới hoặc đã quá hạn
  const expiringListingsCount = displayListings.filter((l) => {
    if (!l.expiresAt) return false;
    const diffDays = (new Date(l.expiresAt).getTime() - Date.now()) / (1000 * 3600 * 24);
    return diffDays <= 3;
  }).length;

  // Kiểm tra cảnh báo số dư ví
  const isLowBalance = effectiveBalance < 50000;

  // Lộ trình 3 bước cho chủ trọ
  const step1Done = effectiveBalance > 0;
  const step2Done = activeListingsCount > 0;
  const step3Done = totalLeads > 0;
  const completedSteps = (step1Done ? 1 : 0) + (step2Done ? 1 : 0) + (step3Done ? 1 : 0);
  const progressPercent = Math.round((completedSteps / 3) * 100);
  const showOnboarding = completedSteps < 3 && !isOnboardingDismissed;

  const handleCopyPhone = (phone: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    toast.success(`Đã sao chép số điện thoại: ${phone}`);
  };

  const getLeadStatusDisplay = (rawStatus?: string) => {
    switch (rawStatus) {
      case "NEW":
      case "MỚI":
        return "MỚI";
      case "CONTACTED":
      case "ĐÃ GỌI":
        return "ĐÃ GỌI";
      case "APPOINTMENT":
      case "HẸN XEM":
        return "HẸN XEM";
      case "RENTED":
      case "ĐÃ THUÊ":
        return "ĐÃ THUÊ";
      default:
        return rawStatus || "MỚI";
    }
  };

  const handleStatusChange = (leadId: string, newStatusText: string, silentToast = false) => {
    if (leads && leads.length > 0) {
      let mappedStatus: any = "NEW";
      if (newStatusText === "ĐÃ GỌI") mappedStatus = "CONTACTED";
      else if (newStatusText === "HẸN XEM") mappedStatus = "APPOINTMENT";
      else if (newStatusText === "ĐÃ THUÊ") mappedStatus = "RENTED";
      updateLeadStatus(leadId, mappedStatus);
    } else {
      setDemoLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, status: newStatusText } : l))
      );
    }
    if (!silentToast) {
      toast.success(`Cập nhật trạng thái khách hàng sang: ${newStatusText}`);
    }
  };

  // Tự động chuyển khách MỚI sang ĐÃ GỌI khi chủ trọ gọi điện hoặc nhắn Zalo
  const handleContactClick = (leadId: string, currentStatus?: string) => {
    const statusDisplay = getLeadStatusDisplay(currentStatus);
    if (statusDisplay === "MỚI") {
      handleStatusChange(leadId, "ĐÃ GỌI", true);
      toast.info("Đã tự động chuyển trạng thái khách sang: ĐÃ GỌI");
    }
  };

  const getLeadStatusBadge = (status: string) => {
    switch (status) {
      case "MỚI":
      case "NEW":
        return "bg-emerald-50 text-emerald-800 border-emerald-200/90";
      case "ĐÃ GỌI":
      case "CONTACTED":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "HẸN XEM":
      case "APPOINTMENT":
        return "bg-amber-50 text-amber-800 border-amber-200/90";
      case "ĐÃ THUÊ":
      case "RENTED":
        return "bg-purple-50 text-purple-800 border-purple-200/90";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  return (
    <div className="space-y-5">
      {/* Thanh chuyển chế độ xem thử nghiệm: Chủ trọ mới vs Đã có hoạt động */}
      <div className="flex items-center justify-between flex-wrap gap-2.5 bg-white p-2.5 sm:px-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <p className="text-xs text-slate-600 font-medium">
            Chế độ xem mẫu:{" "}
            <span className="font-bold text-slate-900">
              {viewMode === "empty" ? "Chủ trọ mới (Chưa làm gì hết)" : "Chủ trọ đã có hoạt động"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
          <button
            onClick={() => setViewMode("empty")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              viewMode === "empty"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Chưa làm gì (Mới toanh)
          </button>
          <button
            onClick={() => setViewMode("active")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              viewMode === "active"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Đã có tin & khách
          </button>
        </div>
      </div>

      {/* Cảnh báo số dư ví thấp (Low Balance Alert) */}
      {isLowBalance && !isAlertDismissed && (
        <div className="bg-amber-50 border border-amber-200/90 rounded-xl p-3 sm:px-4 text-xs flex items-center justify-between gap-3 text-amber-900 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <p className="truncate">
              <span className="font-bold">Số dư ví thấp:</span> Hiện còn{" "}
              <span className="font-bold text-[#e03c31]">{formatCurrency(effectiveBalance)}</span>. Hãy nạp thêm để đảm bảo dịch vụ tự động đẩy tin không bị gián đoạn.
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
              {totalLeads > 0
                ? `${totalLeads} khách hàng quan tâm mới`
                : "Tất cả tin đăng đang hoạt động bình thường"}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Xin chào, {user?.fullName || "Trần Phong"} 👋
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
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                  step1Done ? "bg-emerald-50/50 border-emerald-200/70" : "bg-slate-50 border-slate-200"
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
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                  step2Done ? "bg-emerald-50/50 border-emerald-200/70" : "bg-slate-50 border-slate-200"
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
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                  step3Done ? "bg-emerald-50/50 border-emerald-200/70" : "bg-slate-50 border-slate-200"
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

      {/* 2. Hàng 4 Thẻ Thống Kê - Đồng bộ 4 màu sắc Đỏ - Xanh dương - Xanh lá - Tím của UI cũ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Thẻ 1: Tổng lượt xem tin (Tone Đỏ thương hiệu) */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng lượt xem tin</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{totalViews.toLocaleString("vi-VN")}</p>
            <span className="text-[10px] text-emerald-600 font-semibold">+18.5% so với tuần trước</span>
          </div>
        </div>

        {/* Thẻ 2: Khách hàng quan tâm (Tone Xanh dương) */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Khách hàng quan tâm</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{totalLeads}</p>
            <span className="text-[10px] text-blue-600 font-semibold">
              {totalLeads > 0 ? "2 khách mới hôm nay" : "Chưa có khách mới"}
            </span>
          </div>
        </div>

        {/* Thẻ 3: Tin đang hiển thị (Tone Xanh lá) */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tin đang hiển thị</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{activeListingsCount}</p>
            <span className="text-[10px] text-slate-400">100% hoạt động</span>
          </div>
        </div>

        {/* Thẻ 4: Tin sắp hết hạn (Tone Tím - kế thừa ô Phòng thực tế của UI cũ) */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tin sắp hết hạn</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{expiringListingsCount}</p>
            <span className="text-[10px] text-purple-600 font-semibold">
              {expiringListingsCount > 0 ? "Cần gia hạn trong 3 ngày" : "Không có tin quá hạn"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Lưới 2 Cột Thao Tác Thực Tế - Áp dụng cấu trúc card p-5 sm:p-6, border-slate-200, item p-3 bg-slate-50 của UI cũ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
        {/* CỘT TRÁI: Khách hàng mới liên hệ */}
        <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-slate-900">Khách hàng mới liên hệ</h2>
            <Link
              href="/quan-ly/khach-hang"
              className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center"
            >
              Xem tất cả <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>

          {displayLeads.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-200">
              <Users className="w-7 h-7 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">Chưa có khách hàng liên hệ mới</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Khách liên hệ hoặc nhắn tin qua tin đăng sẽ xuất hiện tại đây
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {displayLeads.slice(0, 3).map((lead) => {
                const cleanPhone = lead.phoneNumber.replace(/[^0-9]/g, "");
                const zaloUrl = `https://zalo.me/${cleanPhone.replace(/^0/, "84")}`;

                return (
                  <div
                    key={lead.id}
                    className="h-[68px] p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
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
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={(e) => handleCopyPhone(lead.phoneNumber, e)}
                        title="Sao chép SĐT"
                        className="h-7 w-[82px] rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3 text-slate-400" />
                        <span>Sao chép</span>
                      </button>
                      <a
                        href={`tel:${cleanPhone}`}
                        onClick={() => handleContactClick(lead.id, lead.status)}
                        title="Gọi ngay"
                        className="h-7 w-7 rounded-lg bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 hover:border-emerald-300 border border-slate-200 flex items-center justify-center transition-colors shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={zaloUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleContactClick(lead.id, lead.status)}
                        title="Chat Zalo"
                        className="h-7 w-7 rounded-lg bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-600 hover:border-blue-300 border border-slate-200 flex items-center justify-center transition-colors shrink-0"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </a>
                      <select
                        value={getLeadStatusDisplay(lead.status)}
                        onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                        title="Nhấp để đổi trạng thái khách hàng"
                        className={`h-7 w-[72px] rounded-lg border text-[10px] font-bold tracking-wide text-center shrink-0 cursor-pointer appearance-none transition-colors px-1 ${getLeadStatusBadge(
                          lead.status || "MỚI"
                        )}`}
                      >
                        <option value="MỚI">MỚI</option>
                        <option value="ĐÃ GỌI">ĐÃ GỌI</option>
                        <option value="HẸN XEM">HẸN XEM</option>
                        <option value="ĐÃ THUÊ">ĐÃ THUÊ</option>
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

          {displayListings.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-200">
              <Layers className="w-7 h-7 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">Bạn chưa có bài đăng nào</p>
              <p className="text-[11px] text-slate-400 mt-0.5 mb-2.5">
                Đăng tin để tiếp cận hơn 50.000+ người đang tìm phòng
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
              {displayListings.slice(0, 3).map((item) => {
                const coverImage =
                  (typeof item.images?.[0] === "string" ? item.images[0] : (item.images?.[0] as any)?.imageUrl) ||
                  "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=300&q=80";

                const daysLeft = item.expiresAt
                  ? Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / (1000 * 3600 * 24))
                  : null;

                const isExpired = daysLeft !== null && daysLeft <= 0;

                return (
                  <div
                    key={item.id}
                    className="h-[68px] p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
                        <Image
                          src={coverImage}
                          alt={item.title}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate leading-snug">{item.title}</p>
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
                                className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${
                                  daysLeft < 0
                                    ? "bg-red-50 text-red-700 border-red-200"
                                    : daysLeft === 0
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : daysLeft <= 3
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                              >
                                {daysLeft < 0
                                  ? "Đã hết hạn"
                                  : daysLeft === 0
                                  ? "Hết hạn hôm nay"
                                  : `Còn ${daysLeft} ngày`}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Nút hành động - Cố định kích thước để thẳng hàng tuyệt đối */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        href={`/phong-tro/${item.slug}`}
                        target="_blank"
                        title="Xem trang hiển thị thực tế"
                        className="h-7 w-[64px] rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200 transition-colors flex items-center justify-center gap-1 shrink-0"
                      >
                        <span>Xem</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>
                      {isExpired ? (
                        <Link
                          href="/quan-ly/tin-dang"
                          title="Gia hạn để bài viết hiển thị lại"
                          className="h-7 w-[64px] rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[11px] flex items-center justify-center transition-colors shrink-0"
                        >
                          Gia hạn
                        </Link>
                      ) : (
                        <Link
                          href="/quan-ly/tin-dang"
                          title="Đẩy tin lên đầu trang"
                          className="h-7 w-[64px] rounded-lg bg-red-50 hover:bg-red-100 text-[#e03c31] border border-red-200 font-bold text-[11px] flex items-center justify-center transition-colors shrink-0"
                        >
                          Đẩy tin
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 4. Khối Biểu đồ Phân tích & Xu hướng tương tác hằng ngày */}
      <DashboardAnalyticsCharts isEmpty={displayListings.length === 0} />
    </div>
  );
}
