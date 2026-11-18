"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Layers,
  Users,
  CreditCard,
  CheckCircle2,
  TrendingUp,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
  BadgeCheck,
  ShieldCheck,
  Copy,
  Wallet,
  Building2,
  QrCode,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminStatsQuery,
  useGetAdminReportsQuery,
  useGetAdminTransactionsQuery,
} from "@/store/api/adminApi";
import { toast } from "sonner";

// Từ điển cắt nghĩa ngắn gọn, chuẩn màu sắc Design System cho các lý do khiếu nại
const REPORT_BADGE_MAP: Record<
  string,
  { label: string; className: string; isSevere: boolean }
> = {
  SCAM: {
    label: "Nghi vấn lừa đảo",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  FAKE_LISTING: {
    label: "Phòng ảo / Lừa đảo",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  FAKE_PHOTOS: {
    label: "Hình ảnh giả mạo",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  WRONG_INFO: {
    label: "Sai thông tin phòng",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  WRONG_ADDRESS: {
    label: "Sai địa chỉ",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  DUPLICATED: {
    label: "Tin trùng lặp",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  DUPLICATE: {
    label: "Tin trùng lặp",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  UNREACHABLE: {
    label: "Không liên lạc được",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  ALREADY_RENTED: {
    label: "Đã cho thuê",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  EXPIRED: {
    label: "Đã hết phòng",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  MAP_ERROR: {
    label: "Lỗi vị trí bản đồ",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
  OTHER: {
    label: "Lý do khác",
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
    isSevere: false,
  },
};

export default function AdminDashboardPage() {
  const {
    data: stats,
    refetch: refetchStats,
    isFetching: isStatsFetching,
  } = useGetAdminStatsQuery();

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
    limit: 5,
  });

  const handleRefreshAll = () => {
    refetchStats();
    refetchReports();
    refetchTx();
    toast.success("Đã làm mới dữ liệu điều hành toàn sàn");
  };

  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    toast.success(`Đã sao chép mã giao dịch: ${code}`);
  };

  const recentTransactions = useMemo(() => {
    return (transactionsData?.items || []).slice(0, 5);
  }, [transactionsData]);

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
      {/* 1. Header đồng bộ các trang quản trị */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Tổng quan hệ thống
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi số liệu tăng trưởng, biến động phòng trọ và khiếu nại phát sinh trên toàn hệ thống.
          </p>
        </div>
        <button
          onClick={handleRefreshAll}
          disabled={isStatsFetching}
          className="inline-flex h-8 items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-3 rounded-md border border-slate-200 shadow-xs transition-colors cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-auto"
          title="Cập nhật số liệu mới nhất"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isStatsFetching ? "animate-spin" : ""}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* 2. 4 THẺ CHỈ SỐ QUẢN TRỊ TRỌNG TÂM - ĐỒNG BỘ TEMPLATE TRỌ MATE */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Thẻ 1: Doanh thu */}
        <Link
          href="/admin/tai-chinh"
          className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5 hover:border-slate-300 transition-all block group"
        >
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center shrink-0 group-hover:bg-slate-200/60 transition-colors">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 font-medium">Doanh thu dịch vụ</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{formatCurrency(stats?.totalRevenue || 0)}</p>
            <span className="text-[11px] font-medium text-slate-500">
              Nạp PayOS: {formatCurrency(stats?.totalDeposited || 0)}
            </span>
          </div>
        </Link>

        {/* Thẻ 2: Tin đang hiển thị */}
        <Link
          href="/admin/tin-dang"
          className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5 hover:border-slate-300 transition-all block group"
        >
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center shrink-0 group-hover:bg-slate-200/60 transition-colors">
            <Layers className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 font-medium">Tin đang hiển thị</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{(stats?.publishedListings || 0).toLocaleString("vi-VN")}</p>
            <span className="text-[11px] font-medium text-slate-500">
              Tổng toàn sàn: {(stats?.totalListings || 0).toLocaleString("vi-VN")} tin
            </span>
          </div>
        </Link>

        {/* Thẻ 3: Khiếu nại chờ xử lý */}
        <Link
          href="/admin/khieu-nai"
          className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5 hover:border-slate-300 transition-all block group"
        >
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center shrink-0 group-hover:bg-slate-200/60 transition-colors">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 font-medium">Khiếu nại chờ xử lý</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{(stats?.pendingReports || 0).toLocaleString("vi-VN")}</p>
            <span className="text-[11px] font-medium text-slate-500">
              Đã giải quyết: {(stats?.resolvedReports || 0).toLocaleString("vi-VN")} vụ
            </span>
          </div>
        </Link>

        {/* Thẻ 4: Thành viên */}
        <Link
          href="/admin/nguoi-dung"
          className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5 hover:border-slate-300 transition-all block group"
        >
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center shrink-0 group-hover:bg-slate-200/60 transition-colors">
            <Users className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 font-medium">Thành viên hệ thống</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{(stats?.totalUsers || 0).toLocaleString("vi-VN")}</p>
            <span className="text-[11px] font-medium text-slate-500">
              {(stats?.landlordsCount || 0).toLocaleString("vi-VN")} chủ trọ · {(stats?.tenantsCount || 0).toLocaleString("vi-VN")} khách thuê
            </span>
          </div>
        </Link>
      </div>

      {/* 3. KHU VỰC VẬN HÀNH CHÍNH (FEED KHIẾU NẠI & THỐNG KÊ CHI TIẾT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* CỘT TRÁI (8 CỘT): Danh sách Khiếu nại mới nhất cần xử lý */}
        <div className="lg:col-span-8 flex flex-col">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex-1 flex flex-col">
            {/* Header đồng bộ chuẩn Template Trọ Mate */}
            <div className="border-b border-slate-200 bg-slate-50/70 p-3.5 sm:px-4 flex items-center justify-between">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900">
                Khiếu nại mới nhất cần xử lý
              </h2>
              <Link
                href="/admin/khieu-nai"
                className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center gap-1"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Danh sách khiếu nại gọn nhẹ */}
            <div className="p-4 flex-1 flex flex-col justify-between">
              {isReportsLoading ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Đang tải danh sách khiếu nại...
                </div>
              ) : !pendingReports?.items?.length ? (
                <div className="py-10 flex flex-col items-center justify-center text-center my-auto">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <p className="font-bold text-slate-800 text-xs">Không có khiếu nại vi phạm tồn đọng</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hệ thống đang hoạt động an toàn và minh bạch.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pendingReports.items.map((report) => {
                    const badge = REPORT_BADGE_MAP[report.reason] || {
                      label: report.reason || "Khiếu nại",
                      className: "bg-slate-100 text-slate-700 border-slate-200",
                      isSevere: false,
                    };

                    return (
                      <div
                        key={report.id}
                        className="py-3 sm:py-3.5 hover:bg-slate-50/80 px-2.5 rounded-lg transition-colors text-xs group"
                      >
                        {/* Hàng 1: Badge + Tên bài đăng + Nút Xử lý (cùng hàng flex items-center, cân đối chuẩn 100% trên toàn bộ các dòng) */}
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span
                              className={cn(
                                "inline-flex items-center justify-center w-[136px] shrink-0 rounded-md border py-0.5 text-[10.5px] font-semibold text-center whitespace-nowrap shadow-2xs",
                                badge.className
                              )}
                              title={badge.label}
                            >
                              {badge.label}
                            </span>
                            <Link
                              href={`/admin/khieu-nai?reportId=${report.id}`}
                              className="font-semibold text-slate-900 hover:text-[#e03c31] truncate text-xs sm:text-sm transition-colors"
                              title={`Xử lý khiếu nại cho tin: ${report.listing?.title || report.listingId}`}
                            >
                              {report.listing?.title || `Tin #${report.listingId.slice(-8)}`}
                            </Link>
                          </div>

                          <Link
                            href={`/admin/khieu-nai?reportId=${report.id}`}
                            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#e03c31] bg-white hover:bg-slate-50 border border-slate-200 hover:border-red-200 shadow-2xs transition-all cursor-pointer"
                            title="Chuyển đến xử lý khiếu nại này"
                          >
                            <span>Xử lý</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 text-slate-400 group-hover:text-[#e03c31]" />
                          </Link>
                        </div>

                        {/* Hàng 2: Thông tin người báo cáo */}
                        <div className="text-[11px] text-slate-400 truncate mt-1 pl-0.5">
                          Báo cáo bởi: <span className="font-medium text-slate-600">{report.reporter?.fullName || "Khách thuê"}</span> · {new Date(report.createdAt).toLocaleDateString("vi-VN")}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CỘT PHẢI (4 CỘT): 2 Khối Thống kê co giãn bằng chiều cao cột trái */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Khối 1: Phân bổ Gói VIP */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="font-bold text-sm text-slate-900">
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
                    <span className="text-slate-500 font-medium">{vipDiamond} tin · {pctDiamond}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-600 rounded-full" style={{ width: `${pctDiamond}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-semibold text-amber-700">VIP Vàng</span>
                    <span className="text-slate-500 font-medium">{vipGold} tin · {pctGold}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pctGold}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700">VIP Bạc</span>
                    <span className="text-slate-500 font-medium">{vipSilver} tin · {pctSilver}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-slate-500 rounded-full" style={{ width: `${pctSilver}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-600">Tin Thường</span>
                    <span className="text-slate-500 font-medium">{normalTin} tin · {pctNormal}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-slate-400 rounded-full" style={{ width: `${pctNormal}%` }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Thống kê tổng hợp số tin VIP */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Tổng tin kích hoạt VIP:</span>
              <span className="font-bold text-slate-900">
                {(vipDiamond + vipGold + vipSilver).toLocaleString("vi-VN")} tin ({Math.round(((vipDiamond + vipGold + vipSilver) / (totalListings || 1)) * 100)}%)
              </span>
            </div>
          </div>

          {/* Khối 2: Độ tin cậy & Xác thực tin đăng */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs flex-1 flex flex-col justify-between">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <BadgeCheck className="w-4 h-4 text-emerald-600" />
                  Độ tin cậy & Xác thực tin đăng
                </h3>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                  {pctVerified}% đạt chuẩn
                </span>
              </div>

              {/* Thanh tiến độ xác thực */}
              <div className="space-y-1.5">
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pctVerified}%` }} />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Tiến độ xác thực toàn sàn</span>
                  <span className="font-medium text-slate-600">{verifiedCount}/{totalListings} tin</span>
                </div>
              </div>

              {/* 2 Thẻ Mini Thống Kê Xác Thực */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-100/90">
                  <span className="text-[11px] text-emerald-800 font-medium block">Tin đã xác thực</span>
                  <span className="text-base font-bold text-emerald-700">{verifiedCount.toLocaleString("vi-VN")}</span>
                  <span className="text-[10px] text-emerald-600 block mt-0.5">Xác minh chính chủ / CCCD</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] text-slate-600 font-medium block">Chưa xác thực</span>
                  <span className="text-base font-bold text-slate-800">{Math.max(0, totalListings - verifiedCount).toLocaleString("vi-VN")}</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Tin chưa gửi hồ sơ chính chủ</span>
                </div>
              </div>
            </div>

            {(stats?.pendingVerificationsCount || 0) > 0 ? (
              <Link
                href="/admin/tin-dang?verified=PENDING"
                className="mt-3.5 inline-flex items-center justify-center w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-semibold text-xs transition-colors shadow-2xs gap-1.5"
              >
                <ShieldCheck className="size-3.5" />
                <span>Xác thực {stats?.pendingVerificationsCount} tin đăng đang chờ duyệt</span>
              </Link>
            ) : (
              <Link
                href="/admin/tin-dang?verified=VERIFIED"
                className="mt-3.5 inline-flex items-center justify-center w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md font-semibold text-xs transition-colors"
              >
                Xem danh sách tin đăng đã xác thực
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 5. BIẾN ĐỘNG GIAO DỊCH GẦN ĐÂY */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:px-5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-xs sm:text-sm text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-slate-500" />
              Biến động giao dịch gần đây
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              5 giao dịch mới nhất ghi nhận trên toàn hệ thống
            </p>
          </div>

          <Link
            href="/admin/tai-chinh"
            className="inline-flex h-8 items-center gap-1 text-xs font-semibold text-[#e03c31] hover:underline shrink-0"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="p-4 sm:p-5">
          {isTxLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Đang tải danh sách giao dịch...
            </div>
          ) : !recentTransactions?.length ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Chưa có biến động giao dịch nào được ghi nhận gần đây.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                    <th className="py-3 pl-2">Mã GD / Thời gian</th>
                    <th className="py-3">Thành viên</th>
                    <th className="py-3">Loại giao dịch</th>
                    <th className="py-3">Phương thức</th>
                    <th className="py-3 text-right">Biến động</th>
                    <th className="py-3 pr-2 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentTransactions.map((tx) => {
                    const isNegative =
                      tx.type === "WITHDRAWAL" ||
                      tx.type === "MEMBERSHIP_PAYMENT" ||
                      tx.type === "LISTING_PACKAGE_PAYMENT";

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
                      <tr
                        key={tx.id}
                        className="group hover:bg-[#f8fafc] transition-colors"
                      >
                        {/* Cột Mã GD + Nút Copy */}
                        <td className="py-3.5 pl-2 whitespace-nowrap">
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

                        {/* Cột Thành viên */}
                        <td className="py-3.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {tx.userName || "Người dùng"}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {tx.userEmail || tx.userPhone || "—"}
                          </div>
                        </td>

                        {/* Cột Loại giao dịch */}
                        <td className="py-3.5 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center justify-center w-[130px] rounded-md border py-0.5 text-[11px] font-semibold text-center whitespace-nowrap shadow-2xs",
                              typeBadge
                            )}
                          >
                            {typeLabel}
                          </span>
                        </td>

                        {/* Cột Phương thức (icon + text gọn gàng, thanh lịch) */}
                        <td className="py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 text-slate-600 font-medium text-xs">
                            <MethodIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{methodLabel}</span>
                          </div>
                        </td>

                        {/* Cột Biến động số tiền */}
                        <td className={cn(
                          "py-3.5 text-right font-bold whitespace-nowrap",
                          isNegative ? "text-rose-600" : "text-emerald-600"
                        )}>
                          {isNegative ? `-${formatCurrency(tx.amount)}` : `+${formatCurrency(tx.amount)}`}
                        </td>

                        {/* Cột Trạng thái */}
                        <td className="py-3.5 pr-2 text-right whitespace-nowrap">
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
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
