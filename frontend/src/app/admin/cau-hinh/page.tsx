"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Save,
  Sparkles,
  Layers,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Edit2,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Tag,
  Wifi,
  Wind,
  Refrigerator,
  Waves,
  Bath,
  Flame,
  KeyRound,
  Clock,
  ArrowUpDown,
  Bike,
  Fingerprint,
  Dog,
  SunMedium,
  Utensils,
  Tv,
  BedDouble,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  useGetAdminListingPackagesQuery,
  useUpdateAdminListingPackageMutation,
  useGetAdminAmenitiesQuery,
  useCreateAdminAmenityMutation,
  useUpdateAdminAmenityMutation,
  AdminAmenity,
} from "@/store/api/adminApi";

interface CanonicalPackage {
  id: string; // tier key: NORMAL, VIP_SILVER, VIP_GOLD, VIP_DIAMOND
  tier: "NORMAL" | "VIP_SILVER" | "VIP_GOLD" | "VIP_DIAMOND";
  badge: string;
  badgeStyle: string;
  cardBorder: string;
  level: number;
  title: string;
  description: string;
  unit: string;
  price: number;
  dbId?: string;
}

const CANONICAL_PACKAGES: CanonicalPackage[] = [
  {
    id: "NORMAL",
    tier: "NORMAL",
    badge: "Gói Tin Thường",
    badgeStyle: "bg-slate-100 text-slate-700 border-slate-200",
    cardBorder: "border-slate-200",
    level: 0,
    title: "Gói Tin Thường",
    description: "Gói đăng tin cơ bản miễn phí hiển thị trong danh mục tìm kiếm thông thường",
    unit: "VNĐ / ngày",
    price: 0,
  },
  {
    id: "VIP_SILVER",
    tier: "VIP_SILVER",
    badge: "Gói VIP Bạc",
    badgeStyle: "bg-slate-100 text-slate-700 border-slate-200",
    cardBorder: "border-slate-200",
    level: 1,
    title: "Gói VIP Bạc",
    description: "Huy hiệu Bạc nổi bật, ưu tiên hiển thị cao hơn tin thường (x5 lượt tiếp cận)",
    unit: "VNĐ / ngày",
    price: 5000,
  },
  {
    id: "VIP_GOLD",
    tier: "VIP_GOLD",
    badge: "Gói VIP Vàng",
    badgeStyle: "bg-amber-50 text-amber-700 border-amber-200",
    cardBorder: "border-amber-200",
    level: 2,
    title: "Gói VIP Vàng",
    description: "Huy hiệu Vàng nổi bật, xuất hiện ở nhóm đầu trang quận/huyện (x15 lượt tiếp cận)",
    unit: "VNĐ / ngày",
    price: 15000,
  },
  {
    id: "VIP_DIAMOND",
    tier: "VIP_DIAMOND",
    badge: "Gói VIP Kim Cương",
    badgeStyle: "bg-rose-50 text-rose-700 border-rose-200",
    cardBorder: "border-rose-200",
    level: 3,
    title: "Gói VIP Kim Cương",
    description: "Ghim đầu trang chủ và danh mục, khung viền đỏ nổi bật nhất toàn sàn (x30 lượt tiếp cận)",
    unit: "VNĐ / ngày",
    price: 35000,
  },
];

// Helper icon renderer
function renderAmenityIcon(iconUrl?: string | null) {
  const slug = (iconUrl || "").toLowerCase();
  const cls = "size-4 text-slate-600";
  if (slug.includes("wifi")) return <Wifi className={cls} />;
  if (slug.includes("conditioner") || slug.includes("wind") || slug.includes("dieu-hoa")) return <Wind className={cls} />;
  if (slug.includes("refrigerator") || slug.includes("tu-lanh")) return <Refrigerator className={cls} />;
  if (slug.includes("wash") || slug.includes("giat")) return <Waves className={cls} />;
  if (slug.includes("bath") || slug.includes("wc") || slug.includes("ve-sinh")) return <Bath className={cls} />;
  if (slug.includes("water") || slug.includes("nong-lanh") || slug.includes("flame")) return <Flame className={cls} />;
  if (slug.includes("lock") || slug.includes("khoa")) return <Fingerprint className={cls} />;
  if (slug.includes("camera") || slug.includes("security")) return <ShieldCheck className={cls} />;
  if (slug.includes("elevator") || slug.includes("thang-may")) return <ArrowUpDown className={cls} />;
  if (slug.includes("parking") || slug.includes("bike") || slug.includes("xe")) return <Bike className={cls} />;
  if (slug.includes("bed") || slug.includes("giuong") || slug.includes("mezzanine")) return <BedDouble className={cls} />;
  if (slug.includes("kitchen") || slug.includes("bep")) return <Utensils className={cls} />;
  if (slug.includes("tv") || slug.includes("tivi")) return <Tv className={cls} />;
  if (slug.includes("clock") || slug.includes("gio")) return <Clock className={cls} />;
  if (slug.includes("sun") || slug.includes("ban-cong")) return <SunMedium className={cls} />;
  if (slug.includes("pet") || slug.includes("thu-cung")) return <Dog className={cls} />;
  return <Tag className={cls} />;
}

export default function PricingAndAmenityConfigPage() {
  const [activeTab, setActiveTab] = useState<"PACKAGES" | "AMENITIES">("PACKAGES");

  // --- PACKAGES STATE ---
  const { data: apiPackages, isLoading: isLoadingPackages, refetch: refetchPackages } = useGetAdminListingPackagesQuery();
  const [updatePackage, { isLoading: isUpdatingPackage }] = useUpdateAdminListingPackageMutation();

  const [packages, setPackages] = useState<CanonicalPackage[]>(CANONICAL_PACKAGES);
  const [savedPrices, setSavedPrices] = useState<Record<string, number>>(
    Object.fromEntries(CANONICAL_PACKAGES.map((p) => [p.id, p.price]))
  );

  useEffect(() => {
    if (apiPackages && apiPackages.length > 0) {
      const newSavedPrices: Record<string, number> = {};
      const updated = CANONICAL_PACKAGES.map((pkg) => {
        const match = apiPackages.find(
          (ap: any) =>
            ap.tier === pkg.tier ||
            ap.id === pkg.id ||
            ap.name?.toUpperCase().includes(pkg.tier.replace("VIP_", ""))
        );
        const effectivePrice =
          match && match.dailyPrice != null ? Number(match.dailyPrice) : pkg.price;
        newSavedPrices[pkg.id] = effectivePrice;
        return {
          ...pkg,
          price: effectivePrice,
          level: match?.priorityLevel ?? pkg.level,
          dbId: match?.id,
        };
      });
      setPackages(updated);
      setSavedPrices(newSavedPrices);
    }
  }, [apiPackages]);

  const handlePriceChange = (id: string, rawValue: string) => {
    const numeric = Number(rawValue.replace(/\D/g, ""));
    setPackages((prev) =>
      prev.map((pkg) => (pkg.id === id ? { ...pkg, price: numeric } : pkg))
    );
  };

  const handleSavePackage = async (pkg: CanonicalPackage) => {
    try {
      if (pkg.dbId) {
        await updatePackage({
          id: pkg.dbId,
          dailyPrice: pkg.price,
          priorityLevel: pkg.level,
        }).unwrap();
        await refetchPackages();
      }
      setSavedPrices((prev) => ({ ...prev, [pkg.id]: pkg.price }));
      toast.success(`Đã cập nhật giá ${pkg.title}: ${pkg.price.toLocaleString("vi-VN")} ₫/ngày`);
    } catch (err: any) {
      toast.error(err?.data?.message || `Không thể lưu cấu hình cho ${pkg.title}`);
    }
  };

  // --- AMENITIES STATE ---
  const { data: amenities = [], isLoading: isLoadingAmenities, refetch: refetchAmenities } = useGetAdminAmenitiesQuery({ all: true });
  const [createAmenity, { isLoading: isCreatingAmenity }] = useCreateAdminAmenityMutation();
  const [updateAmenity, { isLoading: isUpdatingAmenity }] = useUpdateAdminAmenityMutation();

  const [amenitySearch, setAmenitySearch] = useState("");
  const [amenityPage, setAmenityPage] = useState(1);
  const AMENITY_PAGE_SIZE = 10;

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAmenity, setEditingAmenity] = useState<AdminAmenity | null>(null);
  const [amenityFormName, setAmenityFormName] = useState("");
  const [amenityFormIcon, setAmenityFormIcon] = useState("");
  const [amenityFormStatus, setAmenityFormStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  const filteredAmenities = useMemo(() => {
    if (!amenitySearch.trim()) return amenities;
    const term = amenitySearch.toLowerCase().trim();
    return amenities.filter(
      (a) =>
        a.name.toLowerCase().includes(term) ||
        (a.iconUrl && a.iconUrl.toLowerCase().includes(term))
    );
  }, [amenities, amenitySearch]);

  const totalAmenityPages = Math.max(1, Math.ceil(filteredAmenities.length / AMENITY_PAGE_SIZE));
  const paginatedAmenities = useMemo(() => {
    const start = (amenityPage - 1) * AMENITY_PAGE_SIZE;
    return filteredAmenities.slice(start, start + AMENITY_PAGE_SIZE);
  }, [filteredAmenities, amenityPage]);

  const openCreateModal = () => {
    setEditingAmenity(null);
    setAmenityFormName("");
    setAmenityFormIcon("");
    setAmenityFormStatus("ACTIVE");
    setIsModalOpen(true);
  };

  const openEditModal = (a: AdminAmenity) => {
    setEditingAmenity(a);
    setAmenityFormName(a.name);
    setAmenityFormIcon(a.iconUrl || "");
    setAmenityFormStatus(a.status);
    setIsModalOpen(true);
  };

  const handleToggleAmenityStatus = async (a: AdminAmenity) => {
    const newStatus = a.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await updateAmenity({ id: a.id, status: newStatus }).unwrap();
      await refetchAmenities();
      toast.success(
        newStatus === "ACTIVE"
          ? `Đã kích hoạt hiển thị tiện ích "${a.name}"`
          : `Đã tạm ẩn tiện ích "${a.name}"`
      );
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cập nhật trạng thái tiện ích");
    }
  };

  const handleSubmitAmenityForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amenityFormName.trim()) {
      toast.error("Vui lòng nhập tên tiện ích");
      return;
    }

    try {
      if (editingAmenity) {
        await updateAmenity({
          id: editingAmenity.id,
          name: amenityFormName.trim(),
          iconUrl: amenityFormIcon.trim() || undefined,
          status: amenityFormStatus,
        }).unwrap();
        toast.success(`Đã cập nhật tiện ích "${amenityFormName.trim()}"`);
      } else {
        await createAmenity({
          name: amenityFormName.trim(),
          iconUrl: amenityFormIcon.trim() || undefined,
        }).unwrap();
        toast.success(`Đã thêm mới tiện ích "${amenityFormName.trim()}"`);
      }
      await refetchAmenities();
      setIsModalOpen(false);
    } catch (err: any) {
      toast.error(err?.data?.message || "Thao tác không thành công");
    }
  };

  return (
    <div className="space-y-6 app-container pb-12">
      {/* Header Tiêu đề trang đồng bộ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Cấu hình Bảng giá & Tiện ích
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Quản lý bảng giá 4 gói VIP niêm yết và danh mục tiện ích phòng trọ trên toàn hệ thống.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
          <button
            onClick={() => setActiveTab("PACKAGES")}
            className={cn(
              "flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all",
              activeTab === "PACKAGES"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <Sparkles className="size-3.5 text-amber-500" />
            <span>Gói tin đăng VIP</span>
          </button>
          <button
            onClick={() => setActiveTab("AMENITIES")}
            className={cn(
              "flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all",
              activeTab === "AMENITIES"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <Layers className="size-3.5 text-blue-500" />
            <span>Danh mục Tiện ích</span>
            <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] font-bold text-slate-700">
              {amenities.length}
            </span>
          </button>
        </div>
      </div>

      {/* ================= TAB 1: GÓI TIN ĐĂNG VIP ================= */}
      {activeTab === "PACKAGES" && (
        <div className="space-y-4">
          <div className="rounded-lg bg-blue-50/60 border border-blue-200/80 px-4 py-3 flex items-center gap-3">
            <Sparkles className="size-4 text-blue-600 shrink-0" />
            <p className="text-xs text-blue-800">
              Hệ thống áp dụng <strong>4 cấp độ hiển thị chuẩn</strong>: Normal (Lvl 0), VIP Silver (Lvl 1), VIP Gold (Lvl 2), VIP Diamond (Lvl 3). Mọi tin đăng sẽ được tự động xếp hạng ưu tiên theo cấp độ tương ứng.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {packages.map((pkg) => {
              const isDirty = pkg.price !== savedPrices[pkg.id];

              return (
                <div
                  key={pkg.id}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border bg-white p-5 transition-all shadow-xs",
                    pkg.cardBorder
                  )}
                >
                  <div>
                    <div className="flex items-center justify-end">
                      <span className="shrink-0 whitespace-nowrap rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        Ưu tiên: Lv{pkg.level}
                      </span>
                    </div>

                    <h3 className="mt-2 text-sm font-bold text-slate-900">
                      {pkg.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 min-h-[42px]">
                      {pkg.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    {pkg.level === 0 || pkg.tier === "NORMAL" ? (
                      <div className="rounded-lg bg-slate-50 p-4 border border-slate-200/80 text-center flex flex-col items-center justify-center min-h-[96px]">
                        <span className="text-xs font-bold text-emerald-600">
                          Miễn phí trọn đời (Mặc định hệ thống)
                        </span>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Áp dụng tự động cho mọi tin đăng mới
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="rounded-lg bg-[#f8fafc] p-3 border border-slate-200/80">
                          <label className="block text-[11px] font-semibold text-slate-500">
                            Đơn giá niêm yết ({pkg.unit}):
                          </label>
                          <div className="mt-1.5 relative flex items-center">
                            <input
                              type="text"
                              value={pkg.price.toLocaleString("vi-VN")}
                              onChange={(e) => handlePriceChange(pkg.id, e.target.value)}
                              className="h-8 w-full rounded-md border border-slate-200 bg-white pl-3 pr-8 text-xs font-bold text-slate-900 focus:border-slate-400 focus:outline-none"
                            />
                            <span className="absolute right-3 text-xs font-semibold text-slate-400">
                              ₫
                            </span>
                          </div>
                        </div>

                        {/* Nút chỉ chuyển sang 'Lưu thay đổi' khi có chỉnh sửa (isDirty) */}
                        <button
                          disabled={!isDirty || isUpdatingPackage}
                          onClick={() => handleSavePackage(pkg)}
                          className={cn(
                            "flex h-8 w-full items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-all",
                            isDirty
                              ? "bg-[#e03c31] hover:bg-[#c82b21] text-white shadow-xs cursor-pointer"
                              : "bg-slate-100 text-slate-400 border border-slate-200/60 cursor-not-allowed"
                          )}
                        >
                          <Save className="size-3.5" />
                          <span>{isDirty ? "Lưu thay đổi" : "Lưu cấu hình"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 2: DANH MỤC TIỆN ÍCH ================= */}
      {activeTab === "AMENITIES" && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm tiện ích theo tên..."
                value={amenitySearch}
                onChange={(e) => {
                  setAmenitySearch(e.target.value);
                  setAmenityPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] px-4 py-2 text-xs font-semibold text-white transition-colors shrink-0 shadow-xs cursor-pointer"
            >
              <Plus className="size-4" />
              <span>Thêm tiện ích mới</span>
            </button>
          </div>

          {/* Amenities Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 w-14 text-center">Icon</th>
                    <th className="px-4 py-3">Tên tiện ích</th>
                    <th className="px-4 py-3 whitespace-nowrap">Mã icon / slug</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">Số phòng áp dụng</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">Trạng thái</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingAmenities ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Đang tải danh mục tiện ích...
                      </td>
                    </tr>
                  ) : paginatedAmenities.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Không tìm thấy tiện ích nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    paginatedAmenities.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 text-center">
                          <div className="inline-flex size-8 items-center justify-center rounded-lg bg-slate-100 border border-slate-200">
                            {renderAmenityIcon(a.iconUrl)}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                          {a.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {a.iconUrl || "—"}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {a._count?.rooms ?? 0} phòng
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {a.status === "ACTIVE" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Đang kích hoạt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                              <span className="size-1.5 rounded-full bg-slate-400" />
                              Tạm ẩn
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => handleToggleAmenityStatus(a)}
                              title={a.status === "ACTIVE" ? "Tạm ẩn tiện ích này" : "Kích hoạt tiện ích này"}
                              className={cn(
                                "rounded-md p-1.5 transition-colors cursor-pointer border",
                                a.status === "ACTIVE"
                                  ? "bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border-slate-200"
                                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                              )}
                            >
                              {a.status === "ACTIVE" ? (
                                <XCircle className="size-3.5" />
                              ) : (
                                <CheckCircle2 className="size-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => openEditModal(a)}
                              title="Chỉnh sửa thông tin"
                              className="rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 p-1.5 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                            >
                              <Edit2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-500">
              <div>
                Hiển thị{" "}
                <span className="font-semibold text-slate-700">
                  {filteredAmenities.length === 0 ? 0 : (amenityPage - 1) * AMENITY_PAGE_SIZE + 1}
                </span>{" "}
                -{" "}
                <span className="font-semibold text-slate-700">
                  {Math.min(amenityPage * AMENITY_PAGE_SIZE, filteredAmenities.length)}
                </span>{" "}
                trên tổng số{" "}
                <span className="font-semibold text-slate-700">
                  {filteredAmenities.length}
                </span>{" "}
                tiện ích
              </div>

              <div className="inline-flex items-center gap-1">
                <button
                  disabled={amenityPage <= 1}
                  onClick={() => setAmenityPage((p) => Math.max(1, p - 1))}
                  className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <span className="px-2 font-medium text-slate-700">
                  {amenityPage} / {totalAmenityPages}
                </span>
                <button
                  disabled={amenityPage >= totalAmenityPages}
                  onClick={() => setAmenityPage((p) => Math.min(totalAmenityPages, p + 1))}
                  className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: THÊM / SỬA TIỆN ÍCH ================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl border border-slate-200 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingAmenity ? "Chỉnh sửa Tiện ích" : "Thêm mới Tiện ích"}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitAmenityForm} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tên tiện ích <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Wifi tốc độ cao, Máy giặt..."
                  value={amenityFormName}
                  onChange={(e) => setAmenityFormName(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Mã icon / Slug hiển thị
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: wifi, air-conditioner, washing-machine..."
                  value={amenityFormIcon}
                  onChange={(e) => setAmenityFormIcon(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900 focus:border-slate-400 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Gợi ý: wifi, air-conditioner, refrigerator, washing-machine, private-bathroom, elevator, bike-parking...
                </p>
              </div>

              {editingAmenity && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Trạng thái hoạt động
                  </label>
                  <select
                    value={amenityFormStatus}
                    onChange={(e) => setAmenityFormStatus(e.target.value as any)}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  >
                    <option value="ACTIVE">Kích hoạt (Hiển thị cho chủ trọ & người tìm)</option>
                    <option value="INACTIVE">Tạm ẩn</option>
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isCreatingAmenity || isUpdatingAmenity}
                  className="rounded-lg bg-[#e03c31] hover:bg-[#c82b21] px-4 py-1.5 text-xs font-semibold text-white shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {editingAmenity ? "Lưu thay đổi" : "Thêm tiện ích"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
