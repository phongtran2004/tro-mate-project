"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  Filter,
  FileSpreadsheet,
  FileText,
  Flame,
  TrendingUp,
  Star,
  CheckCircle2,
  Repeat,
  Eye,
  Users,
  MoreVertical,
  Trash2,
  Edit3,
  ArrowDownCircle,
  ExternalLink
} from "lucide-react";
import { useListings } from "@/context/ListingContext";
import { ListingStatus, VIPTier } from "@/types/listing";
import { formatCurrency, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { toast } from "sonner";
import confetti from "canvas-confetti";

export function ListingManager() {
  const { listings, pushListing, upgradeVIPTier, toggleListingStatus, deleteListing } = useListings();
  const [activeTab, setActiveTab] = useState<ListingStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // Push & Upgrade Modal states
  const [actionModal, setActionModal] = useState<{ type: "PUSH" | "UPGRADE"; listingId: string; listingTitle: string } | null>(null);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<VIPTier>("VIP_DIAMOND");

  // Filter listings
  const filteredListings = listings.filter((item) => {
    const matchStatus = activeTab === "ALL" || item.status === activeTab;
    const matchQuery =
      !searchQuery ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchQuery;
  });

  const handleOpenPushModal = (listingId: string, listingTitle: string) => {
    setActionModal({ type: "PUSH", listingId, listingTitle });
    setAppliedVoucher({
      code: "VOUCHER_PUSH_10K",
      title: "Giảm 10.000 đ / Lượt Đẩy Tin",
      description: "Đưa tin đăng lên đầu trang tìm kiếm tức thì",
      discountAmount: 10000,
      remainingCount: 15,
      expiresAt: "30 ngày",
      type: "PUSH",
    });
  };

  const handleOpenUpgradeModal = (listingId: string, listingTitle: string) => {
    setActionModal({ type: "UPGRADE", listingId, listingTitle });
    setAppliedVoucher({
      code: "VOUCHER_VIP_400K",
      title: "Giảm 400.000 đ / Gói VIP Vàng & Kim Cương",
      description: "Áp dụng khi nâng cấp gói VIP hoặc mua hội viên",
      discountAmount: 400000,
      minOrder: 1000000,
      remainingCount: 1,
      expiresAt: "15 ngày",
      type: "VIP",
    });
  };

  const handleConfirmAction = () => {
    if (!actionModal) return;
    if (actionModal.type === "PUSH") {
      pushListing(actionModal.listingId);
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
      toast.success(
        `Đẩy tin thành công!${appliedVoucher ? ` Đã áp dụng voucher ${appliedVoucher.code} (Miễn phí đẩy tin).` : ""}`
      );
    } else {
      upgradeVIPTier(actionModal.listingId, selectedTier);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      toast.success(
        `Nâng cấp ${selectedTier === "VIP_DIAMOND" ? "VIP Kim Cương" : "VIP Vàng"} thành công!${appliedVoucher ? ` Đã áp dụng voucher ${appliedVoucher.code}.` : ""
        }`
      );
    }
    setActionModal(null);
  };

  const handleToggleStatus = (listingId: string, currentStatus: ListingStatus) => {
    const newStatus = currentStatus === "ACTIVE" ? "HIDDEN" : "ACTIVE";
    toggleListingStatus(listingId, newStatus);
    toast.info(`Đã ${newStatus === "ACTIVE" ? "kích hoạt hiển thị" : "hạ ẩn"} tin đăng thành công.`);
  };

  const handleDelete = (listingId: string) => {
    if (confirm("Bạn có chắc chắn muốn xóa tin đăng này?")) {
      deleteListing(listingId);
      toast.success("Đã xóa tin đăng.");
    }
  };

  const handleExportExcel = () => {
    toast.success("Đã xuất danh sách tin đăng ra tệp Excel (.xlsx)");
  };

  const tabsConfig: { id: ListingStatus; label: string; count: number }[] = [
    { id: "ALL", label: "Tất cả", count: listings.length },
    { id: "EXPIRED", label: "Hết hạn", count: 0 },
    { id: "EXPIRING_SOON", label: "Sắp hết hạn", count: 0 },
    { id: "ACTIVE", label: "Đang hiển thị", count: listings.filter((l) => l.status === "ACTIVE").length },
    { id: "PENDING_APPROVAL", label: "Chờ duyệt", count: 0 },
    { id: "PENDING_PAYMENT", label: "Chờ thanh toán", count: 0 },
    { id: "REJECTED", label: "Không duyệt", count: 0 },
    { id: "HIDDEN", label: "Đã hạ", count: listings.filter((l) => l.status === "HIDDEN").length },
  ];

  return (
    <div className="space-y-4">
      {/* Title & Top Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Quản lý tin đăng</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#e03c31] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Xuất file Excel</span>
          </button>
          <span className="text-slate-300">|</span>
          <button className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#e03c31] transition-colors cursor-pointer">
            <FileText className="w-4 h-4 text-slate-500" />
            <span>Tin nháp</span>
          </button>
        </div>
      </div>

      {/* Search Input and Filter Bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Nhập mã tin hoặc tiêu đề tin..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
          />
        </div>
        <Button variant="outline" size="sm" className="shrink-0 text-xs font-semibold">
          <Filter className="w-3.5 h-3.5 mr-1" /> Lọc
        </Button>
      </div>

      {/* Status Tabs Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        {tabsConfig.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${activeTab === t.id
              ? "bg-slate-900 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {/* Promo Banner */}
      <div className="bg-red-50/80 rounded-xl border border-red-200 p-3.5 sm:p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-[#e03c31] mb-1">
          <Flame className="w-4 h-4 text-[#e03c31] fill-current" />
          <span>Khuyến mãi đặc biệt dành cho Chủ nhà mới</span>
        </div>
        <h3 className="font-bold text-xs sm:text-sm text-slate-900">
          🔥 Tặng 10 Voucher Đăng tin Miễn Phí 🔥
        </h3>
        <p className="text-xs text-slate-600 mt-0.5 mb-2.5">
          Áp dụng đối với Tin thường 30 ngày cho tin đăng Phòng trọ, Căn hộ mini. Sử dụng ngay để lấp đầy phòng trống!
        </p>
        <Link
          href="/dang-tin"
          className="inline-flex items-center gap-1.5 bg-[#e03c31] hover:bg-[#c82b21] text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors"
        >
          Đăng tin ngay
        </Link>
      </div>

      {/* Select All Bar */}
      <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={selectedIds.length === filteredListings.length && filteredListings.length > 0}
            onChange={(e) => {
              if (e.target.checked) setSelectedIds(filteredListings.map((l) => l.id));
              else setSelectedIds([]);
            }}
            className="rounded text-[#e03c31] focus:ring-red-500"
          />
          <span className="font-bold text-slate-700">Chọn tất cả</span>
        </label>

        <div className="flex items-center gap-2">
          <span className="shrink-0 font-medium">Sắp xếp:</span>
          <CustomDropdown
            value="NEWEST"
            options={[
              { label: "Mới nhất", value: "NEWEST" },
              { label: "Lượt xem nhiều nhất", value: "MOST_VIEWED" },
              { label: "Giá tăng dần", value: "PRICE_ASC" },
            ]}
            onChange={() => { }}
            variant="filter-white"
            className="w-40"
          />
        </div>
      </div>

      {/* Listing Cards List */}
      <div className="space-y-3.5">
        {filteredListings.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-400">
            <FileText className="w-12 h-12 mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-sm text-slate-600">Không có tin đăng nào trong mục này</p>
            <p className="text-xs text-slate-400 mt-1">Hãy bấm "Đăng tin mới" để bắt đầu cho thuê phòng</p>
          </div>
        ) : (
          filteredListings.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 transition-all hover:border-slate-300 relative"
            >
              <div className="flex flex-col lg:flex-row gap-4 justify-between">
                {/* Left side: Thumbnail & Main info */}
                <div className="flex gap-3.5 sm:gap-4 flex-1">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds([...selectedIds, item.id]);
                      else setSelectedIds(selectedIds.filter((id) => id !== item.id));
                    }}
                    className="mt-1 rounded text-[#e03c31] focus:ring-red-500 shrink-0"
                  />

                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden relative bg-slate-100 shrink-0">
                    <Image
                      src={item.images[0]}
                      alt={item.title}
                      fill
                      className="object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${item.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-700"
                          }`}
                      >
                        {item.status === "ACTIVE" ? "Đang hiển thị" : "Đã hạ"}
                      </span>
                      {item.vipTier === "VIP_DIAMOND" && (
                        <span className="bg-[#e03c31] text-white text-[10px] font-bold px-1.5 py-0.2 rounded">
                          VIP KIM CƯƠNG
                        </span>
                      )}
                    </div>

                    <Link href={`/phong-tro/${item.slug}`} className="block group">
                      <h3 className="font-bold text-sm text-slate-900 group-hover:text-[#e03c31] line-clamp-1">
                        {item.title}
                      </h3>
                    </Link>

                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {item.category === "PHONG_TRO" ? "Cho thuê nhà trọ, phòng trọ" : "Căn hộ mini"} · {item.location.district}, {item.location.province}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mt-2">
                      <span>Mã tin: <strong className="text-slate-700">{item.id.replace("tro-", "#")}</strong></span>
                      <span>Ngày đăng: <strong className="text-slate-700">15/08/2026</strong></span>
                      <span>Hết hạn: <strong className="text-slate-700">30/08/2026 (Còn 5 ngày)</strong></span>
                    </div>
                  </div>
                </div>

                {/* Right side: Performance ranking & View/Lead stats */}
                <div className="lg:w-96 flex flex-col justify-between pt-3 lg:pt-0 lg:pl-4 border-t lg:border-t-0 lg:border-l border-slate-100">
                  {/* Ranking indicator bar */}
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                      <span>Trang {item.performance.rankPosition || 4} · Đứng thứ 2</span>
                      <Link href={`/phong-tro/${item.slug}`} className="text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
                        Xem trên web <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    {/* Visual meter bar */}
                    <div className="w-full bg-slate-200 h-1.5 rounded-full my-1.5 overflow-hidden flex">
                      <div className="bg-emerald-500 w-1/4 h-full" />
                      <div className="bg-amber-400 w-1/3 h-full" />
                      <div className="bg-red-400 w-1/3 h-full" />
                    </div>
                    <span className="text-[10px] text-rose-600 font-medium">
                      ↘ Tụt 56 hạng so với ngày đăng tin
                    </span>
                  </div>

                  {/* Views & Leads count */}
                  <div className="flex items-center justify-around py-2 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Eye className="w-4 h-4 text-slate-400" />
                      <span>Xem tin: <strong className="text-slate-900 font-bold">{item.performance.views}</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Users className="w-4 h-4 text-slate-400" />
                      <span>Khách hàng: <strong className="text-slate-900 font-bold">{item.performance.leadsCount}</strong></span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Push Listing Button */}
                  <button
                    onClick={() => handleOpenPushModal(item.id, item.title)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-red-400 hover:bg-red-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-[#e03c31]" />
                    <span>Đẩy tin</span>
                    <span className="bg-[#e03c31] text-white text-[9px] px-1 py-0.2 rounded font-bold">
                      Đề xuất
                    </span>
                    <span className="text-[10px] text-slate-500">X1.5 lượt xem</span>
                  </button>

                  {/* Upgrade VIP Button */}
                  <button
                    onClick={() => handleOpenUpgradeModal(item.id, item.title)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-amber-400 hover:bg-amber-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
                    <span>Nâng cấp VIP</span>
                    <span className="text-[10px] text-slate-500">X30 lượt liên hệ</span>
                  </button>

                  {/* Verify listing */}
                  <button
                    onClick={() => toast.success("Tin đăng đã đạt chuẩn xác thực thực tế!")}
                    className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-emerald-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Xác thực tin</span>
                    <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1 rounded">Miễn phí</span>
                  </button>

                  {/* Auto renew toggle */}
                  <button
                    onClick={() => toast.info("Đã bật tự động gia hạn khi hết hạn.")}
                    className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs text-slate-600 transition-colors cursor-pointer"
                  >
                    <Repeat className="w-3.5 h-3.5 text-slate-400" />
                    <span>Tự động đăng lại: Chưa bật</span>
                  </button>
                </div>

                {/* 3-dots dropdown menu */}
                <div className="relative">
                  <button
                    onClick={() => setMenuOpenId(menuOpenId === item.id ? null : item.id)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition-colors cursor-pointer"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {menuOpenId === item.id && (
                    <>
                      <div className="fixed inset-0 z-20" onClick={() => setMenuOpenId(null)} />
                      <div className="absolute right-0 bottom-full mb-1 w-44 bg-white rounded-xl shadow-lg border border-slate-200 p-1.5 z-30 text-xs space-y-1">
                        <Link
                          href={`/dang-tin?edit=${item.id}`}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 font-medium text-slate-700"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Chỉnh sửa tin
                        </Link>
                        <button
                          onClick={() => {
                            handleToggleStatus(item.id, item.status);
                            setMenuOpenId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 font-medium text-slate-700 text-left cursor-pointer"
                        >
                          <ArrowDownCircle className="w-3.5 h-3.5" />
                          {item.status === "ACTIVE" ? "Hạ tin" : "Hiển thị lại"}
                        </button>
                        <button
                          onClick={() => {
                            handleDelete(item.id);
                            setMenuOpenId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 font-medium text-rose-600 text-left cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Xóa tin
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Action Modal (Push / Upgrade VIP with Voucher) */}
      <Modal
        isOpen={!!actionModal}
        onClose={() => setActionModal(null)}
        title={actionModal?.type === "PUSH" ? "Đẩy tin đăng lên đầu trang" : "Nâng cấp gói hiển thị VIP"}
        description={actionModal?.listingTitle}
      >
        {actionModal && (
          <div className="space-y-4">
            {actionModal.type === "PUSH" ? (
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Phí đẩy tin chuẩn:</span>
                  <span className="font-bold text-slate-900 line-through">10.000 đ</span>
                </div>
                {appliedVoucher && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Voucher áp dụng ({appliedVoucher.code}):</span>
                    <span>- {formatCurrency(appliedVoucher.discountAmount || 10000)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="font-bold text-slate-900">Chi phí thực tế:</span>
                  <span className="text-base font-bold text-emerald-600">
                    {appliedVoucher ? "0 đ (Miễn phí)" : "10.000 đ"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTier("VIP_DIAMOND")}
                    className={`p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${selectedTier === "VIP_DIAMOND"
                        ? "border-[#e03c31] bg-red-50 text-[#e03c31] font-bold"
                        : "border-slate-200 bg-white text-slate-700"
                      }`}
                  >
                    <p className="font-bold">VIP Kim Cương</p>
                    <p className="text-[11px] font-normal text-slate-500 mt-0.5">Top 1 trang chủ & bản đồ</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTier("VIP_GOLD")}
                    className={`p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${selectedTier === "VIP_GOLD"
                        ? "border-amber-500 bg-amber-50 text-amber-700 font-bold"
                        : "border-slate-200 bg-white text-slate-700"
                      }`}
                  >
                    <p className="font-bold">VIP Vàng</p>
                    <p className="text-[11px] font-normal text-slate-500 mt-0.5">Ưu tiên trang danh mục</p>
                  </button>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Giá nâng cấp:</span>
                    <span className="font-bold text-slate-900 line-through">400.000 đ</span>
                  </div>
                  {appliedVoucher && (
                    <div className="flex justify-between text-emerald-600 font-bold">
                      <span>Voucher áp dụng ({appliedVoucher.code}):</span>
                      <span>- {formatCurrency(appliedVoucher.discountAmount || 400000)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                    <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                    <span className="text-base font-bold text-emerald-600">
                      {appliedVoucher ? "0 đ (Miễn phí)" : "400.000 đ"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Voucher Box */}
            <div className="p-3 rounded-xl border border-dashed border-red-200 bg-red-50/50 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#e03c31]">
                  {appliedVoucher ? appliedVoucher.code : "Chọn Voucher"}
                </span>
                <span className="text-slate-500">
                  {appliedVoucher ? `(${appliedVoucher.title})` : "Áp dụng voucher để miễn phí"}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsVoucherModalOpen(true)}
                className="text-xs border-[#e03c31] text-[#e03c31] hover:bg-red-50"
              >
                {appliedVoucher ? "Đổi mã" : "Chọn voucher"}
              </Button>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" onClick={() => setActionModal(null)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmAction}
                className="bg-[#e03c31] hover:bg-[#c82b21] font-bold"
              >
                Xác nhận thực hiện
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Voucher Selector Modal */}
      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        onSelectVoucher={(v) => setAppliedVoucher(v)}
        selectedVoucherCode={appliedVoucher?.code}
        filterType={actionModal?.type === "PUSH" ? "PUSH" : "VIP"}
      />
    </div>
  );
}
