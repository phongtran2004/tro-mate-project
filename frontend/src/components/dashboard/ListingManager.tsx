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
  Zap,
  BarChart2,
  Clock,
  AlertCircle,
  X,
  KeyRound,
  DoorOpen,
} from "lucide-react";
import { useListings } from "@/context/ListingContext";
import { useAuth } from "@/context/AuthContext";
import {
  useGetMyListingsQuery,
  useGetMyListingStatsQuery,
  useDeleteListingMutation,
  useUpdateListingMutation,
  useAnswerAvailabilityMutation,
} from "@/store/api/listingApi";
import { useVacateRoomMutation } from "@/store/api/propertyApi";
import { RentalAction, RentalConfirmModal } from "./RentalConfirmModal";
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
import { TierRankingModal } from "./TierRankingModal";
import { ListingStatusBadge, VipBadge, VerifiedBadge } from "@/components/common/Badge";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { RangeFilter } from "@/components/dashboard/RangeFilter";
import { isRangeKey, rangeLabel } from "@/lib/dateRange";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Số ngày coi là "sắp hết hạn": dùng chung cho thẻ chỉ số ở trang tổng quan và bộ lọc ?expiring=3d. */
export const EXPIRING_SOON_DAYS = 3;

/** Tin đang hiển thị sẽ hết hạn trong EXPIRING_SOON_DAYS ngày tới (cần gia hạn). */
export function isExpiringSoon(listing: { status: string; expiresAt?: string | null }, now: number): boolean {
  if (listing.status !== "PUBLISHED" || !listing.expiresAt) return false;
  const left = new Date(listing.expiresAt).getTime() - now;
  return left >= 0 && left <= EXPIRING_SOON_DAYS * DAY_MS;
}

/** Giá trị ?sort= trên URL ứng với từng cách sắp xếp (mặc định VIP_FIRST không ghi lên URL). */
const SORT_PARAM: Record<string, string> = {
  SPOTLIGHT_FIRST: "spotlight",
  NEWEST: "newest",
  MOST_VIEWED: "views",
  PRICE_ASC: "price-asc",
  PRICE_DESC: "price-desc",
};
const LISTING_TABS: ListingStatus[] = ["ALL", "PUBLISHED", "EXPIRED", "PENDING", "DRAFT", "REJECTED", "HIDDEN"];

function formatSpotlightCountdown(expiresAt?: string | null): string {
  if (!expiresAt) return "";
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "Hết hạn";
  const mins = Math.ceil(diff / (60 * 1000));
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hours}h ${remMins}p` : `${hours} giờ`;
  }
  return `${mins} phút`;
}

export function ListingManager() {
  const { user, isAuthenticated } = useAuth();
  const { userListings, pushListing, toggleListingStatus, deleteListing } = useListings();
  const { data: apiMyListings, isLoading: isMyListingsLoading, refetch, fulfilledTimeStamp } = useGetMyListingsQuery(
    undefined,
    { skip: !isAuthenticated }
  );
  const [deleteListingApi] = useDeleteListingMutation();
  const [updateListingApi] = useUpdateListingMutation();
  const [answerAvailabilityApi] = useAnswerAvailabilityMutation();
  const [vacateRoomApi] = useVacateRoomMutation();
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  // Ghi nhận cho thuê / trả phòng từ một tin: luôn qua hộp xác nhận nêu rõ hệ quả
  const [rentalTarget, setRentalTarget] = useState<{
    id: string;
    title: string;
    roomId?: string;
    action: RentalAction;
  } | null>(null);
  const [isSavingRental, setIsSavingRental] = useState(false);

  const handleAnswerAvailability = async (listingId: string, available: boolean, wasHidden: boolean) => {
    setAnsweringId(listingId);
    try {
      await answerAvailabilityApi({ id: listingId, available }).unwrap();
      toast.success(
        available
          ? wasHidden
            ? "Tin đã hiển thị trở lại"
            : "Đã xác nhận phòng còn trống"
          : "Đã ẩn tin vì phòng đã cho thuê",
      );
      refetch();
    } catch (err: any) {
      toast.error((typeof err?.data?.message === "string" && err.data.message) || "Không thể cập nhật. Vui lòng thử lại.");
    } finally {
      setAnsweringId(null);
    }
  };

  const handleRentalConfirm = async () => {
    if (!rentalTarget) return;
    setIsSavingRental(true);
    try {
      if (rentalTarget.action === "OCCUPY") {
        // "Đã cho thuê" trên tin được máy chủ ghi nhận trên phòng: phòng đang cho thuê, ẩn tin, hủy lịch sắp tới
        await answerAvailabilityApi({ id: rentalTarget.id, available: false }).unwrap();
        toast.success("Đã ghi nhận phòng đang cho thuê và ẩn tin.", {
          description: "Khi khách trả phòng, bấm \"Khách đã trả phòng\" để đăng lại tin.",
        });
        setRentalTarget(null);
      } else if (rentalTarget.roomId) {
        await vacateRoomApi(rentalTarget.roomId).unwrap();
        toast.success("Phòng đã trở lại Còn trống. Bạn có thể đăng lại tin ngay.");
        const { id, title } = rentalTarget;
        setRentalTarget(null);
        setRelistTarget({ id, title });
      }
      refetch();
    } catch (err: any) {
      toast.error((typeof err?.data?.message === "string" && err.data.message) || "Không thể cập nhật tình trạng phòng. Vui lòng thử lại.");
    } finally {
      setIsSavingRental(false);
    }
  };

  // Trạng thái, sắp xếp và bộ lọc "sắp hết hạn" đọc từ URL để thẻ chỉ số ở trang tổng quan mở đúng danh sách đã lọc
  const filters = useQueryFilters();
  const statusParam = filters.get("status") as ListingStatus | null;
  const activeTab: ListingStatus = statusParam && LISTING_TABS.includes(statusParam) ? statusParam : "ALL";
  const setActiveTab = (tab: ListingStatus) => filters.set({ status: tab === "ALL" ? null : tab });
  const sortParam = filters.get("sort");
  const sortBy = Object.keys(SORT_PARAM).find((key) => SORT_PARAM[key] === sortParam) ?? "VIP_FIRST";
  const setSortBy = (value: string) => filters.set({ sort: SORT_PARAM[value] ?? null });
  const expiringOnly = filters.get("expiring") === `${EXPIRING_SOON_DAYS}d`;
  // ?range=: lượt xem tính trong khoảng thời gian (mở từ thẻ "Lượt xem tin" ở trang tổng quan).
  // "Từ trước tới nay" dùng tổng lượt xem cộng dồn có sẵn trên từng tin; khoảng khác lấy số liệu theo khoảng từ máy chủ.
  const rangeParam = filters.get("range");
  const viewsRange = isRangeKey(rangeParam) ? rangeParam : null;
  const { data: rangeStats, isFetching: isRangeStatsLoading } = useGetMyListingStatsQuery(viewsRange ?? "all", {
    skip: !isAuthenticated || !viewsRange || viewsRange === "all",
  });
  const viewsOf = React.useCallback(
    (item: { id: string; performance?: { views?: number } }) =>
      viewsRange && viewsRange !== "all" ? (rangeStats?.perListingViews[item.id] ?? 0) : item.performance?.views || 0,
    [viewsRange, rangeStats],
  );
  // Mốc thời gian là lúc nhận dữ liệu, để danh sách lọc khớp với con số trên thẻ chỉ số
  const now = fulfilledTimeStamp ?? 0;
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // Modal targets (Clean separation of concerns)
  const [pushModalTarget, setPushModalTarget] = useState<{ id: string; title: string } | null>(null);
  const [upgradeModalTarget, setUpgradeModalTarget] = useState<{ id: string; title: string; currentTier: string } | null>(null);
  const [verifyModalTarget, setVerifyModalTarget] = useState<{ id: string; title: string; note?: string | null } | null>(null);
  const [autoRepostTarget, setAutoRepostTarget] = useState<{
    id: string;
    title: string;
    enabled: boolean;
    expiresAt: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hideTarget, setHideTarget] = useState<{ id: string; title: string } | null>(null);
  const [isHiding, setIsHiding] = useState(false);
  const [relistTarget, setRelistTarget] = useState<{ id: string; title: string } | null>(null);
  const [vipFilter, setVipFilter] = useState<string>("ALL");
  const [rankingModalTarget, setRankingModalTarget] = useState<{
    vipTier: VIPTier;
    listingId: string;
    listingTitle: string;
  } | null>(null);

  // Manage landlord's real listings strictly from DB API for this authenticated user
  const landlordListings = React.useMemo(() => {
    if (isAuthenticated) {
      return apiMyListings?.items || [];
    }
    return user?.id ? userListings.filter((item) => item.landlord.id === user.id) : [];
  }, [apiMyListings, userListings, user?.id, isAuthenticated]);

  // Đếm số lượng tin theo từng phân hạng VIP
  const vipCounts = React.useMemo(() => {
    return {
      ALL: landlordListings.length,
      VIP_DIAMOND: landlordListings.filter((l) => l.vipTier === "VIP_DIAMOND").length,
      VIP_GOLD: landlordListings.filter((l) => l.vipTier === "VIP_GOLD").length,
      VIP_SILVER: landlordListings.filter((l) => l.vipTier === "VIP_SILVER").length,
      NORMAL: landlordListings.filter((l) => !l.vipTier || l.vipTier === "NORMAL").length,
      SPOTLIGHT: landlordListings.filter((l) => l.isSpotlight).length,
    };
  }, [landlordListings]);

  // Tin đăng đang bật Spotlight của chủ trọ (nếu có)
  const activeSpotlightListing = React.useMemo(() => {
    return landlordListings.find((item) => item.isSpotlight);
  }, [landlordListings]);

  // Filter and sort listings
  const filteredListings = React.useMemo(() => {
    const VIP_WEIGHT: Record<string, number> = {
      VIP_DIAMOND: 3,
      VIP_GOLD: 2,
      VIP_SILVER: 1,
      NORMAL: 0,
    };

    const list = landlordListings.filter((item) => {
      const matchStatus = activeTab === "ALL" || item.status === activeTab;
      const matchVip =
        vipFilter === "ALL"
          ? true
          : vipFilter === "SPOTLIGHT"
          ? Boolean(item.isSpotlight)
          : vipFilter === "NORMAL"
          ? !item.vipTier || item.vipTier === "NORMAL"
          : item.vipTier === vipFilter;
      const matchQuery =
        !searchQuery ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchExpiring = !expiringOnly || isExpiringSoon(item, now);
      return matchStatus && matchVip && matchQuery && matchExpiring;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "SPOTLIGHT_FIRST": {
          const aSpot = a.isSpotlight ? 1 : 0;
          const bSpot = b.isSpotlight ? 1 : 0;
          if (bSpot !== aSpot) return bSpot - aSpot;
          const tierDiff = (VIP_WEIGHT[b.vipTier || "NORMAL"] || 0) - (VIP_WEIGHT[a.vipTier || "NORMAL"] || 0);
          if (tierDiff !== 0) return tierDiff;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        case "NEWEST":
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case "PRICE_ASC":
          return (a.price?.monthly || 0) - (b.price?.monthly || 0);
        case "PRICE_DESC":
          return (b.price?.monthly || 0) - (a.price?.monthly || 0);
        case "MOST_VIEWED":
          return viewsOf(b) - viewsOf(a);
        case "VIP_FIRST":
        default: {
          // 1. Phân hạng VIP: Kim Cương > Vàng > Bạc > Thường
          const tierDiff = (VIP_WEIGHT[b.vipTier || "NORMAL"] || 0) - (VIP_WEIGHT[a.vipTier || "NORMAL"] || 0);
          if (tierDiff !== 0) return tierDiff;
          // 2. Trong cùng hạng, ưu tiên tin đang đẩy (Spotlight)
          const aSpot = a.isSpotlight ? 1 : 0;
          const bSpot = b.isSpotlight ? 1 : 0;
          if (bSpot !== aSpot) return bSpot - aSpot;
          // 3. Tin có mốc đẩy gần hơn
          const aBoostTime = a.lastRepostedAt ? new Date(a.lastRepostedAt).getTime() : 0;
          const bBoostTime = b.lastRepostedAt ? new Date(b.lastRepostedAt).getTime() : 0;
          if (bBoostTime !== aBoostTime) return bBoostTime - aBoostTime;
          // 4. Tin mới đăng hơn
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
      }
    });
  }, [landlordListings, activeTab, vipFilter, searchQuery, sortBy, expiringOnly, now, viewsOf]);

  // Tổng lượt xem của các tin đang hiển thị trong danh sách (khớp với thẻ "Lượt xem tin" khi không lọc thêm)
  const listedViews = filteredListings.reduce((sum, item) => sum + viewsOf(item), 0);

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
    { id: "DRAFT", label: "Bản nháp", count: landlordListings.filter((l) => l.status === "DRAFT").length },
    { id: "REJECTED", label: "Bị từ chối", count: landlordListings.filter((l) => l.status === "REJECTED").length },
    { id: "HIDDEN", label: "Đã ẩn", count: landlordListings.filter((l) => l.status === "HIDDEN").length },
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

      {/* Bộ lọc mở từ thẻ chỉ số: hiển thị rõ và cho phép bỏ lọc */}
      {(expiringOnly || sortBy === "MOST_VIEWED" || viewsRange) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {expiringOnly && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 font-semibold text-purple-700">
              <Clock className="w-3.5 h-3.5" />
              Đang lọc: tin đang hiển thị sắp hết hạn trong {EXPIRING_SOON_DAYS} ngày ({filteredListings.length})
              <button
                type="button"
                onClick={() => filters.set({ expiring: null })}
                className="ml-0.5 rounded p-0.5 hover:bg-purple-100 cursor-pointer"
                title="Bỏ lọc"
                aria-label="Bỏ lọc tin sắp hết hạn"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {sortBy === "MOST_VIEWED" && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-[#e03c31]">
              <Eye className="w-3.5 h-3.5" />
              Đang sắp xếp: lượt xem nhiều nhất trước
              <button
                type="button"
                onClick={() => filters.set({ sort: null })}
                className="ml-0.5 rounded p-0.5 hover:bg-red-100 cursor-pointer"
                title="Về cách sắp xếp mặc định"
                aria-label="Bỏ sắp xếp theo lượt xem"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {viewsRange && (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                Lượt xem: {rangeLabel(viewsRange)} ·{" "}
                {isRangeStatsLoading ? "đang tải..." : `tổng ${listedViews.toLocaleString("vi-VN")}`}
                <button
                  type="button"
                  onClick={() => filters.set({ range: null })}
                  className="ml-0.5 rounded p-0.5 hover:bg-slate-100 cursor-pointer"
                  title="Về tổng lượt xem từ trước tới nay"
                  aria-label="Bỏ khoảng thời gian của lượt xem"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
              <RangeFilter value={viewsRange} onChange={(value) => filters.set({ range: value })} />
            </>
          )}
        </div>
      )}

      {/* VIP Tier Quick Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs flex-wrap">
        <span className="text-slate-400 font-semibold text-[11px] shrink-0 mr-1">
          Lọc gói:
        </span>
        <button
          onClick={() => setVipFilter("ALL")}
          className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
            vipFilter === "ALL"
              ? "bg-slate-800 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Tất cả ({vipCounts.ALL})
        </button>
        <button
          onClick={() => setVipFilter("VIP_DIAMOND")}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
            vipFilter === "VIP_DIAMOND"
              ? "bg-[#e03c31] text-white shadow-xs"
              : "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
          }`}
        >
          <Gem className={`w-3 h-3 ${vipFilter === "VIP_DIAMOND" ? "text-white" : "text-rose-600"}`} />
          VIP Kim Cương ({vipCounts.VIP_DIAMOND})
        </button>
        <button
          onClick={() => setVipFilter("VIP_GOLD")}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
            vipFilter === "VIP_GOLD"
              ? "bg-amber-600 text-white shadow-xs"
              : "bg-amber-50/80 text-amber-700 border border-amber-200/70 hover:bg-amber-100"
          }`}
        >
          <Crown className={`w-3 h-3 ${vipFilter === "VIP_GOLD" ? "text-white" : "text-amber-600"}`} />
          VIP Vàng ({vipCounts.VIP_GOLD})
        </button>
        <button
          onClick={() => setVipFilter("VIP_SILVER")}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
            vipFilter === "VIP_SILVER"
              ? "bg-slate-700 text-white shadow-xs"
              : "bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200"
          }`}
        >
          <ShieldCheck className={`w-3 h-3 ${vipFilter === "VIP_SILVER" ? "text-white" : "text-slate-600"}`} />
          VIP Bạc ({vipCounts.VIP_SILVER})
        </button>
        <button
          onClick={() => setVipFilter("NORMAL")}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
            vipFilter === "NORMAL"
              ? "bg-slate-600 text-white shadow-xs"
              : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
          }`}
        >
          Tin Thường ({vipCounts.NORMAL})
        </button>
        {vipCounts.SPOTLIGHT > 0 && (
          <button
            onClick={() => setVipFilter("SPOTLIGHT")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
              vipFilter === "SPOTLIGHT"
                ? "bg-[#e03c31] text-white shadow-xs animate-pulse"
                : "bg-red-50 text-[#e03c31] border border-red-200 hover:bg-red-100"
            }`}
          >
            <Zap className={`w-3 h-3 ${vipFilter === "SPOTLIGHT" ? "fill-amber-300 text-amber-300" : "fill-[#e03c31] text-[#e03c31]"}`} />
            Đang Đẩy ({vipCounts.SPOTLIGHT})
          </button>
        )}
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
              { label: "Ưu tiên VIP & Đang đẩy (Mặc định)", value: "VIP_FIRST" },
              { label: "Đang đẩy tin lên đầu", value: "SPOTLIGHT_FIRST" },
              { label: "Mới nhất", value: "NEWEST" },
              { label: "Lượt xem nhiều nhất", value: "MOST_VIEWED" },
              { label: "Giá tăng dần", value: "PRICE_ASC" },
              { label: "Giá giảm dần", value: "PRICE_DESC" },
            ]}
            onChange={(val) => setSortBy(val)}
            variant="filter-white"
            className="w-56"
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
              className={`bg-white rounded-xl border shadow-xs p-4 sm:p-5 transition-all relative ${
                item.isSpotlight
                  ? "border-amber-300 bg-amber-50/15"
                  : "border-slate-200 hover:border-slate-300"
              }`}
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
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <ListingStatusBadge status={item.status} size="xs" />
                      {item.isSpotlight && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#e03c31] text-white shadow-xs">
                          <Zap className="w-3 h-3 fill-amber-300 text-amber-300" />
                          Đang đẩy tin ({formatSpotlightCountdown(item.spotlightExpiresAt)})
                        </span>
                      )}
                      {item.vipTier && item.vipTier !== "NORMAL" && (
                        <VipBadge tier={item.vipTier} size="xs" />
                      )}
                      {item.isVerified && (
                        <VerifiedBadge size="xs" label="Đã xác thực" />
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

                    {/* Câu hỏi định kỳ: phòng còn trống không? */}
                    {item.availabilityAskedAt && (item.status === "PUBLISHED" || item.status === "HIDDEN") && (
                      <div
                        role="group"
                        aria-label={`Xác nhận tình trạng phòng của tin ${item.title}`}
                        className="mt-2.5 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <p className="text-xs text-amber-900">
                          {item.status === "PUBLISHED" ? (
                            <>
                              <strong>Phòng còn trống không?</strong> Nếu chưa có câu trả lời trong vài ngày tới, tin sẽ tạm ẩn để người tìm phòng không liên hệ nhầm.
                            </>
                          ) : (
                            <>
                              <strong>Tin đang tạm ẩn</strong> vì chưa có xác nhận phòng còn trống. Xác nhận để tin hiển thị lại, gói tin và thời hạn được giữ nguyên.
                            </>
                          )}
                        </p>
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            disabled={answeringId === item.id}
                            onClick={() => handleAnswerAvailability(item.id, true, item.status === "HIDDEN")}
                            className="h-8 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                          >
                            Còn trống
                          </button>
                          {item.status === "PUBLISHED" && (
                            <button
                              type="button"
                              disabled={answeringId === item.id}
                              onClick={() => setRentalTarget({ id: item.id, title: item.title, action: "OCCUPY" })}
                              className="h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                            >
                              Đã cho thuê
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Phòng của tin đang có người thuê: tin được ẩn cho tới khi khách trả phòng */}
                    {item.roomStatus === "OCCUPIED" && item.status !== "PUBLISHED" && (
                      <div className="mt-2.5 flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="flex items-center gap-1.5 text-xs text-emerald-900">
                          <KeyRound className="w-3.5 h-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                          <span>
                            <strong>Phòng đang cho thuê</strong>
                            {item.roomOccupiedAt ? ` từ ${new Date(item.roomOccupiedAt).toLocaleDateString("vi-VN")}` : ""}. Tin được ẩn cho tới khi khách trả phòng.
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={() => setRentalTarget({ id: item.id, title: item.title, roomId: item.roomId, action: "VACATE" })}
                          className="h-8 shrink-0 rounded-md border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          Khách đã trả phòng
                        </button>
                      </div>
                    )}

                    {/* Banner hiển thị trạng thái kiểm duyệt */}
                    {item.status === "PENDING" && (
                      <div className="mt-2.5 p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 animate-pulse" />
                        <span><strong>Chờ duyệt:</strong> Ban quản trị đang kiểm duyệt bài đăng trước khi hiển thị công khai.</span>
                      </div>
                    )}
                    {item.status === "REJECTED" && (
                      <div className="mt-2.5 p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 space-y-1">
                        <div className="flex items-start gap-1.5 font-semibold text-rose-900">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>Tin bị từ chối: {item.rejectionReason || "Nội dung hoặc hình ảnh vi phạm tiêu chuẩn kiểm duyệt sàn."}</span>
                        </div>
                        <div className="pl-5 pt-0.5">
                          <Link
                            href={`/dang-tin?editId=${item.id}`}
                            className="text-[11px] font-bold text-rose-700 hover:text-rose-900 hover:underline inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Chỉnh sửa thông tin & Gửi duyệt lại
                          </Link>
                        </div>
                      </div>
                    )}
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
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRankingModalTarget({
                            vipTier: item.vipTier || "NORMAL",
                            listingId: item.id,
                            listingTitle: item.title,
                          })}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 hover:text-amber-900 bg-amber-100/70 hover:bg-amber-100 border border-amber-300/80 px-1.5 py-0.5 rounded transition-colors cursor-pointer"
                          title="Xem danh sách Top 10 tin cùng phân hạng này"
                        >
                          <BarChart2 className="w-3 h-3 text-amber-700" />
                          <span>Top 10 cùng hạng</span>
                        </button>
                        <Link href={`/phong-tro/${item.slug}`} className="text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
                          Xem trên web <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                    {/* Visual meter bar with multi-color gradient progression */}
                    <div className="w-full bg-slate-200/80 h-2 rounded-full my-1.5 overflow-hidden p-[1px] flex">
                      {item.vipTier === "VIP_DIAMOND" ? (
                        <div className="bg-gradient-to-r from-slate-400 via-emerald-500 via-amber-400 to-rose-600 w-full h-full rounded-full transition-all duration-500 shadow-2xs" />
                      ) : item.vipTier === "VIP_GOLD" ? (
                        <div className="bg-gradient-to-r from-slate-400 via-emerald-400 to-amber-500 w-4/5 h-full rounded-full transition-all duration-500" />
                      ) : item.vipTier === "VIP_SILVER" ? (
                        <div className="bg-gradient-to-r from-slate-400 via-sky-400 to-emerald-500 w-3/5 h-full rounded-full transition-all duration-500" />
                      ) : (
                        <div className="bg-gradient-to-r from-slate-300 to-slate-400 w-1/3 h-full rounded-full transition-all duration-500" />
                      )}
                    </div>
                    <span className={`text-[10px] font-medium ${item.vipTier === "VIP_DIAMOND"
                        ? "text-rose-600 font-semibold"
                        : item.vipTier === "VIP_GOLD"
                          ? "text-amber-700 font-semibold"
                          : item.vipTier === "VIP_SILVER"
                            ? "text-emerald-700 font-semibold"
                            : "text-slate-500"
                      }`}>
                      {item.vipTier === "VIP_DIAMOND" && "🌟 Đang ưu tiên vị trí cao nhất trên toàn hệ thống"}
                      {item.vipTier === "VIP_GOLD" && "✨ Ưu tiên hiển thị nổi bật trên trang 1 tìm kiếm"}
                      {item.vipTier === "VIP_SILVER" && "Ưu tiên tiếp cận trước các bài đăng thường"}
                      {(!item.vipTier || item.vipTier === "NORMAL") && "💡 Nâng cấp VIP hoặc Đẩy tin để đưa phòng lên trang đầu"}
                    </span>
                  </div>

                  {/* Views & Leads count */}
                  <div className="flex items-center justify-around py-2 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Eye className="w-4 h-4 text-slate-400" />
                      <span>
                        {viewsRange && viewsRange !== "all" ? `Xem tin (${rangeLabel(viewsRange).toLowerCase()})` : "Xem tin"}:{" "}
                        <strong className="text-slate-900 font-bold">{viewsOf(item)}</strong>
                      </span>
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
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                      item.isSpotlight
                        ? "border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-900"
                        : "border-slate-300 hover:border-red-400 hover:bg-red-50 text-slate-800"
                    }`}
                  >
                    <Zap className={`w-3.5 h-3.5 ${item.isSpotlight ? "fill-amber-500 text-amber-500" : "text-[#e03c31]"}`} />
                    <span>{item.isSpotlight ? "Gia hạn đẩy tin" : "Đẩy tin"}</span>
                    <span className={`${item.isSpotlight ? "bg-amber-600" : "bg-[#e03c31]"} text-white text-[9px] px-1 py-0.2 rounded font-bold`}>
                      {item.isSpotlight ? "Đang chạy" : "Đề xuất"}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {item.isSpotlight ? `Còn ${formatSpotlightCountdown(item.spotlightExpiresAt)}` : "X1.5 lượt xem"}
                    </span>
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
                    <>
                      {item.verificationStatus === "PENDING" ? (
                        <button
                          onClick={() => setVerifyModalTarget({ id: item.id, title: item.title, note: item.verificationNote })}
                          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100/80 text-xs font-semibold text-amber-800 transition-colors cursor-pointer"
                          title="Hồ sơ đang chờ Admin thẩm định. Nhấp để xem hoặc cập nhật thông tin"
                        >
                          <span>Hồ sơ đang chờ duyệt</span>
                          <span className="text-[10px] text-amber-700 bg-amber-200/80 px-1 rounded font-bold">Đang xử lý</span>
                        </button>
                      ) : item.verificationStatus === "REJECTED" ? (
                        <button
                          onClick={() => setVerifyModalTarget({ id: item.id, title: item.title, note: item.verificationNote })}
                          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-800 transition-colors cursor-pointer"
                          title={item.verificationRejectionReason ? `Lý do từ chối: ${item.verificationRejectionReason}` : "Nhấp để nộp lại hồ sơ"}
                        >
                          <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                          <span>Gửi lại hồ sơ</span>
                          <span className="text-[10px] text-rose-700 bg-rose-200/80 px-1 rounded font-bold">Bị từ chối</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => setVerifyModalTarget({ id: item.id, title: item.title, note: item.verificationNote })}
                          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Gửi hồ sơ xác minh</span>
                          <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1 rounded font-bold">Tăng uy tín</span>
                        </button>
                      )}
                    </>
                  )}

                  {/* Auto renew toggle */}
                  <button
                    onClick={() => setAutoRepostTarget({
                      id: item.id,
                      title: item.title,
                      enabled: item.autoRepostEnabled || false,
                      expiresAt: item.expiresAt,
                    })}
                    className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${item.autoRepostEnabled
                        ? "border-blue-300 bg-blue-50 text-blue-700"
                        : "border-slate-300 hover:bg-slate-50 text-slate-600"
                      } text-xs`}
                  >
                    <Repeat className={`w-3.5 h-3.5 ${item.autoRepostEnabled ? "text-blue-600" : "text-slate-400"}`} />
                    <span>
                      {item.autoRepostEnabled
                        ? "Tự động gia hạn: Đã bật"
                        : "Tự động gia hạn: Chưa bật"}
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
                        {item.status === "PUBLISHED" && (
                          <button
                            onClick={() => {
                              setRentalTarget({ id: item.id, title: item.title, action: "OCCUPY" });
                              setMenuOpenId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 font-medium text-emerald-700 text-left cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> Đã cho thuê
                          </button>
                        )}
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
                        ) : item.roomStatus === "OCCUPIED" ? (
                          <button
                            onClick={() => {
                              setRentalTarget({ id: item.id, title: item.title, roomId: item.roomId, action: "VACATE" });
                              setMenuOpenId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-50 font-medium text-sky-700 text-left cursor-pointer"
                          >
                            <DoorOpen className="w-3.5 h-3.5" /> Khách đã trả phòng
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
          initialNote={verifyModalTarget.note}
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

      <RentalConfirmModal
        isOpen={!!rentalTarget}
        action={rentalTarget?.action ?? "OCCUPY"}
        subject={rentalTarget?.title}
        isLoading={isSavingRental}
        onConfirm={handleRentalConfirm}
        onClose={() => setRentalTarget(null)}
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

      {/* Modal xem Top 10 tin cùng phân hạng */}
      {rankingModalTarget && (
        <TierRankingModal
          isOpen={!!rankingModalTarget}
          onClose={() => setRankingModalTarget(null)}
          vipTier={rankingModalTarget.vipTier}
          currentListingId={rankingModalTarget.listingId}
          currentListingTitle={rankingModalTarget.listingTitle}
        />
      )}
    </div>
  );
}
