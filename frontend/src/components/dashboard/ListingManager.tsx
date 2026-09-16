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
  ExternalLink,
  Crown,
  Gem,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { useListings } from "@/context/ListingContext";
import { useAuth } from "@/context/AuthContext";
import {
  useGetMyListingsQuery,
  useDeleteListingMutation,
  useUpdateListingMutation,
} from "@/store/api/listingApi";
import { ListingStatus, VIPTier } from "@/types/listing";
import { formatCurrency, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { toast } from "sonner";
import { UpgradeVipModal } from "./UpgradeVipModal";
import { PushListingModal } from "./PushListingModal";
import { VerifyListingModal } from "./VerifyListingModal";
import { AutoRepostModal } from "./AutoRepostModal";
import { DeleteConfirmModal } from "./DeleteConfirmModal";
import { HideConfirmModal } from "./HideConfirmModal";
import { RelistModal } from "./RelistModal";

export function ListingManager() {
  const { user, isAuthenticated } = useAuth();
  const { userListings, pushListing, toggleListingStatus, deleteListing } = useListings();
  const { data: apiMyListings, isLoading: isMyListingsLoading, refetch } = useGetMyListingsQuery(
    undefined,
    { skip: !isAuthenticated }
  );
  const [deleteListingApi] = useDeleteListingMutation();
  const [updateListingApi] = useUpdateListingMutation();

  const [activeTab, setActiveTab] = useState<ListingStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // Modal targets (Clean separation of concerns)
  const [pushModalTarget, setPushModalTarget] = useState<{ id: string; title: string } | null>(null);
  const [upgradeModalTarget, setUpgradeModalTarget] = useState<{ id: string; title: string; currentTier: string } | null>(null);
  const [verifyModalTarget, setVerifyModalTarget] = useState<{ id: string; title: string } | null>(null);
  const [autoRepostTarget, setAutoRepostTarget] = useState<{
    id: string;
    title: string;
    enabled: boolean;
    count: number | null;
    expiresAt: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hideTarget, setHideTarget] = useState<{ id: string; title: string } | null>(null);
  const [isHiding, setIsHiding] = useState(false);
  const [relistTarget, setRelistTarget] = useState<{ id: string; title: string } | null>(null);
  const [sortBy, setSortBy] = useState<string>("NEWEST");

  // Manage landlord's real listings strictly from DB API for this authenticated user
  const landlordListings = React.useMemo(() => {
    if (isAuthenticated) {
      return apiMyListings?.items || [];
    }
    return user?.id ? userListings.filter((item) => item.landlord.id === user.id) : [];
  }, [apiMyListings, userListings, user?.id, isAuthenticated]);

  // Filter and sort listings
  const filteredListings = React.useMemo(() => {
    const list = landlordListings.filter((item) => {
      const matchStatus = activeTab === "ALL" || item.status === activeTab;
      const matchQuery =
        !searchQuery ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase());
      return matchStatus && matchQuery;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "PRICE_ASC":
          return (a.price?.monthly || 0) - (b.price?.monthly || 0);
        case "PRICE_DESC":
          return (b.price?.monthly || 0) - (a.price?.monthly || 0);
        case "MOST_VIEWED":
          return (b.performance?.views || 0) - (a.performance?.views || 0);
        case "NEWEST":
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [landlordListings, activeTab, searchQuery, sortBy]);

  const handleOpenPushModal = (listingId: string, listingTitle: string) => {
    setPushModalTarget({ id: listingId, title: listingTitle });
  };

  const handleOpenUpgradeModal = (listingId: string, listingTitle: string, currentTier: string) => {
    setUpgradeModalTarget({ id: listingId, title: listingTitle, currentTier });
  };

  const handleHideConfirm = async () => {
    if (!hideTarget) return;
    setIsHiding(true);
    try {
      await updateListingApi({ id: hideTarget.id, body: { status: "HIDDEN" } }).unwrap();
      toast.success("Đã hạ tin thành công");
      setHideTarget(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể hạ tin. Vui lòng thử lại.");
    } finally {
      setIsHiding(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteListingApi(deleteTarget.id).unwrap();
      toast.success("Đã xóa tin đăng thành công!");
      setDeleteTarget(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể xóa tin đăng. Vui lòng thử lại.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportExcel = () => {
    toast.success("Đã xuất danh sách tin đăng ra tệp Excel (.xlsx)");
  };

  const tabsConfig: { id: ListingStatus; label: string; count: number }[] = [
    { id: "ALL", label: "Tất cả", count: landlordListings.length },
    { id: "PUBLISHED", label: "Đang hiển thị", count: landlordListings.filter((l) => l.status === "PUBLISHED").length },
    { id: "EXPIRED", label: "Hết hạn", count: landlordListings.filter((l) => l.status === "EXPIRED").length },
    { id: "PENDING", label: "Chờ duyệt", count: landlordListings.filter((l) => l.status === "PENDING").length },
    { id: "DRAFT", label: "Nháp", count: landlordListings.filter((l) => l.status === "DRAFT").length },
    { id: "REJECTED", label: "Không duyệt", count: landlordListings.filter((l) => l.status === "REJECTED").length },
    { id: "HIDDEN", label: "Đã hạ", count: landlordListings.filter((l) => l.status === "HIDDEN").length },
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
            value={sortBy}
            options={[
              { label: "Mới nhất", value: "NEWEST" },
              { label: "Lượt xem nhiều nhất", value: "MOST_VIEWED" },
              { label: "Giá tăng dần", value: "PRICE_ASC" },
              { label: "Giá giảm dần", value: "PRICE_DESC" },
            ]}
            onChange={(val) => setSortBy(val)}
            variant="filter-white"
            className="w-44"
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
                      src={
                        item.images[0] && !item.images[0].startsWith("blob:")
                          ? item.images[0]
                          : "/logo.jpg"
                      }
                      alt={item.title}
                      fill
                      className="object-cover"
                      unoptimized={item.images[0]?.startsWith("http")}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/logo.jpg";
                      }}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${item.status === "PUBLISHED"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : item.status === "EXPIRED"
                              ? "bg-rose-50 text-rose-800 border border-rose-200"
                              : item.status === "PENDING"
                                ? "bg-blue-50 text-blue-800 border border-blue-200"
                                : item.status === "DRAFT"
                                  ? "bg-slate-100 text-slate-700 border border-slate-200"
                                  : item.status === "REJECTED"
                                    ? "bg-red-50 text-red-800 border border-red-200"
                                    : item.status === "HIDDEN"
                                      ? "bg-slate-800 text-white"
                                      : "bg-slate-100 text-slate-700"
                          }`}
                      >
                        {item.status === "PUBLISHED" && "Đang hiển thị"}
                        {item.status === "EXPIRED" && "Đã hết hạn"}
                        {item.status === "PENDING" && "Chờ duyệt"}
                        {item.status === "DRAFT" && "Nháp"}
                        {item.status === "REJECTED" && "Không duyệt"}
                        {item.status === "HIDDEN" && "Đã hạ"}
                      </span>

                      {/* VIP Badges */}
                      {item.vipTier === "VIP_DIAMOND" && (
                        <span className="inline-flex items-center gap-1 bg-gradient-to-r from-red-600 to-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                          <Gem className="w-3 h-3 text-white" />
                          VIP KIM CƯƠNG
                        </span>
                      )}
                      {item.vipTier === "VIP_GOLD" && (
                        <span className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-500 to-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                          <Crown className="w-3 h-3 text-white" />
                          VIP VÀNG
                        </span>
                      )}
                      {item.vipTier === "VIP_SILVER" && (
                        <span className="inline-flex items-center gap-1 bg-gradient-to-r from-slate-600 to-slate-700 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                          <ShieldCheck className="w-3 h-3 text-white" />
                          VIP BẠC
                        </span>
                      )}

                      {/* Verified Badge */}
                      {item.isVerified && (
                        <span className="inline-flex items-center gap-1 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                          <CheckCircle2 className="w-3 h-3 text-white" />
                          ĐÃ XÁC THỰC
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
                      <span>Ngày đăng: <strong className="text-slate-700">{new Date(item.createdAt).toLocaleDateString('vi-VN')}</strong></span>
                      <span>Hết hạn: <strong className="text-slate-700">{new Date(item.expiresAt).toLocaleDateString('vi-VN')}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Right side: Performance ranking & View/Lead stats */}
                <div className="lg:w-96 flex flex-col justify-between pt-3 lg:pt-0 lg:pl-4 border-t lg:border-t-0 lg:border-l border-slate-100">
                  {/* Ranking indicator bar */}
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                      <span>
                        {item.vipTier === "VIP_DIAMOND" && "Trang 1 · Top 1 đầu trang"}
                        {item.vipTier === "VIP_GOLD" && "Trang 1 · Vị trí nổi bật"}
                        {item.vipTier === "VIP_SILVER" && "Trang 2 · Vị trí ưu tiên"}
                        {(!item.vipTier || item.vipTier === "NORMAL") && "Trang danh sách thường"}
                      </span>
                      <Link href={`/phong-tro/${item.slug}`} className="text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
                        Xem trên web <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    {/* Visual meter bar */}
                    <div className="w-full bg-slate-200 h-1.5 rounded-full my-1.5 overflow-hidden flex">
                      {item.vipTier === "VIP_DIAMOND" ? (
                        <div className="bg-red-500 w-full h-full" />
                      ) : item.vipTier === "VIP_GOLD" ? (
                        <div className="bg-amber-500 w-4/5 h-full" />
                      ) : item.vipTier === "VIP_SILVER" ? (
                        <div className="bg-blue-500 w-3/5 h-full" />
                      ) : (
                        <div className="bg-slate-400 w-1/3 h-full" />
                      )}
                    </div>
                    <span className={`text-[10px] font-medium ${item.vipTier === "VIP_DIAMOND"
                        ? "text-red-600"
                        : item.vipTier === "VIP_GOLD"
                          ? "text-amber-600"
                          : item.vipTier === "VIP_SILVER"
                            ? "text-blue-600"
                            : "text-slate-500"
                      }`}>
                      {item.vipTier === "VIP_DIAMOND" && "🌟 Đang ưu tiên vị trí cao nhất trên toàn hệ thống"}
                      {item.vipTier === "VIP_GOLD" && "✨ Ưu tiên hiển thị nổi bật trên trang 1 tìm kiếm"}
                      {item.vipTier === "VIP_SILVER" && "⚡ Ưu tiên tiếp cận trước các bài đăng thường"}
                      {(!item.vipTier || item.vipTier === "NORMAL") && "💡 Nâng cấp VIP hoặc Đẩy tin để đưa phòng lên trang đầu"}
                    </span>
                  </div>

                  {/* Views & Leads count */}
                  <div className="flex items-center justify-around py-2 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Eye className="w-4 h-4 text-slate-400" />
                      <span>Xem tin: <strong className="text-slate-900 font-bold">{item.performance?.views || 0}</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Users className="w-4 h-4 text-slate-400" />
                      <span>Khách hàng: <strong className="text-slate-900 font-bold">{item.performance?.leadsCount || 0}</strong></span>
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

                  {/* Upgrade VIP Button - HIDE IF ALREADY VIP_DIAMOND */}
                  {item.vipTier !== "VIP_DIAMOND" && (
                    <button
                      onClick={() => handleOpenUpgradeModal(item.id, item.title, item.vipTier)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-amber-400 hover:bg-amber-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
                      <span>Nâng cấp VIP</span>
                      <span className="text-[10px] text-slate-500">X30 lượt liên hệ</span>
                    </button>
                  )}

                  {/* Verify listing button - HIDE IF ALREADY VERIFIED */}
                  {!item.isVerified && (
                    <button
                      onClick={() => setVerifyModalTarget({ id: item.id, title: item.title })}
                      className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Gửi hồ sơ xác minh</span>
                      <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1 rounded font-bold">Tăng uy tín</span>
                    </button>
                  )}

                  {/* Auto renew toggle */}
                  <button
                    onClick={() => setAutoRepostTarget({
                      id: item.id,
                      title: item.title,
                      enabled: item.autoRepostEnabled || false,
                      count: item.autoRepostCount || null,
                      expiresAt: item.expiresAt,
                    })}
                    className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${item.autoRepostEnabled && item.autoRepostCount
                        ? "border-blue-300 bg-blue-50 text-blue-700"
                        : "border-slate-300 hover:bg-slate-50 text-slate-600"
                      } text-xs`}
                  >
                    <Repeat className={`w-3.5 h-3.5 ${item.autoRepostEnabled && item.autoRepostCount ? "text-blue-600" : "text-slate-400"}`} />
                    <span>
                      {item.autoRepostEnabled && item.autoRepostCount
                        ? `Tự động đăng lại: ${item.autoRepostCount} lần`
                        : "Tự động đăng lại: Chưa bật"}
                    </span>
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
                        {item.status === "PUBLISHED" ? (
                          <button
                            onClick={() => {
                              setHideTarget({ id: item.id, title: item.title });
                              setMenuOpenId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-amber-50 font-medium text-slate-700 text-left cursor-pointer"
                          >
                            <ArrowDownCircle className="w-3.5 h-3.5" /> Hạ tin
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setRelistTarget({ id: item.id, title: item.title });
                              setMenuOpenId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 font-medium text-emerald-700 text-left cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Đăng lại
                          </button>
                        )}
                        {(item.status === "HIDDEN" || item.status === "EXPIRED") ? (
                          <button
                            onClick={() => {
                              setDeleteTarget({ id: item.id, title: item.title });
                              setMenuOpenId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 font-medium text-rose-600 text-left cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Xóa tin
                          </button>
                        ) : (
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-medium text-slate-400 text-left cursor-not-allowed opacity-60">
                            <Trash2 className="w-3.5 h-3.5" /> Xóa tin
                            <span className="text-[9px] text-slate-400"></span>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Decoupled Sub-components for Push & VIP Upgrade */}
      {pushModalTarget && (
        <PushListingModal
          isOpen={!!pushModalTarget}
          onClose={() => setPushModalTarget(null)}
          listingId={pushModalTarget.id}
          listingTitle={pushModalTarget.title}
          onPushSuccess={() => {
            pushListing(pushModalTarget.id);
            refetch();
          }}
        />
      )}

      {upgradeModalTarget && (
        <UpgradeVipModal
          isOpen={!!upgradeModalTarget}
          onClose={() => setUpgradeModalTarget(null)}
          listingId={upgradeModalTarget.id}
          listingTitle={upgradeModalTarget.title}
          currentTier={upgradeModalTarget.currentTier as any}
          onUpgradeSuccess={() => {
            refetch();
          }}
        />
      )}

      {verifyModalTarget && (
        <VerifyListingModal
          isOpen={!!verifyModalTarget}
          onClose={() => setVerifyModalTarget(null)}
          listingId={verifyModalTarget.id}
          listingTitle={verifyModalTarget.title}
          onSuccess={() => {
            refetch();
          }}
        />
      )}

      {autoRepostTarget && (
        <AutoRepostModal
          isOpen={!!autoRepostTarget}
          onClose={() => setAutoRepostTarget(null)}
          listingId={autoRepostTarget.id}
          listingTitle={autoRepostTarget.title}
          currentEnabled={autoRepostTarget.enabled}
          currentCount={autoRepostTarget.count}
          expiresAt={autoRepostTarget.expiresAt}
          onSuccess={() => {
            refetch();
          }}
        />
      )}

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        isLoading={isDeleting}
        listingTitle={deleteTarget?.title}
      />

      <HideConfirmModal
        isOpen={!!hideTarget}
        onClose={() => setHideTarget(null)}
        onConfirm={handleHideConfirm}
        isLoading={isHiding}
        listingTitle={hideTarget?.title}
      />

      {relistTarget && (
        <RelistModal
          isOpen={!!relistTarget}
          onClose={() => setRelistTarget(null)}
          listingId={relistTarget.id}
          listingTitle={relistTarget.title}
          onSuccess={() => {
            refetch();
          }}
        />
      )}
    </div>
  );
}
