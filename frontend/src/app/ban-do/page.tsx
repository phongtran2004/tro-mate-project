"use client";

import React, { useState, useMemo, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Search,
  X,
  MapPin,
  GraduationCap,
  RotateCcw,
  Navigation2,
} from "lucide-react";
import { useListings } from "@/context/ListingContext";
import { RoomListing } from "@/types/listing";
import { ListingCard } from "@/components/listing/ListingCard";
import { PRICE_RANGES, CATEGORIES_CONFIG, PROVINCES } from "@/lib/constants";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import type * as maplibregl from "maplibre-gl";
import {
  POPULAR_LANDMARKS,
  LandmarkPoint,
  calculateHaversineDistanceKm,
  formatDistance,
} from "@/lib/geo";
import { ZOOM_MARKER_THRESHOLD } from "@/components/map/MapView";

// Dynamic import for MapLibre GL MapView with SSR disabled to guarantee zero SSR hydration crashes
const MapView = dynamic(
  () => import("@/components/map/MapView").then((mod) => mod.MapView),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 gap-2.5">
        <div className="w-8 h-8 border-3 border-[#e03c31] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold text-slate-600">
          Đang khởi tạo bản đồ số vệ tinh...
        </span>
      </div>
    ),
  }
);

export default function MapSearchPage() {
  const { listings } = useListings();

  // Selected State
  const [selectedListing, setSelectedListing] = useState<RoomListing | null>(null);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>("");
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number | null>(3); // Mặc định bán kính 3km khi chọn trường

  // Viewport Bounds State (Chuẩn Batdongsan Hình 2: Lọc danh sách bên trái theo khung nhìn bản đồ)
  const [viewportBounds, setViewportBounds] = useState<maplibregl.LngLatBounds | null>(null);
  const [viewportZoom, setViewportZoom] = useState<number>(5.8);
  const [isFilterByViewport, setIsFilterByViewport] = useState<boolean>(true);

  // Standard Filters
  const [keyword, setKeyword] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("");
  const [isVerifiedOnly, setIsVerifiedOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [priceRange, setPriceRange] = useState("");
  const [sortBy, setSortBy] = useState<"DEFAULT" | "DISTANCE_ASC" | "PRICE_ASC" | "PRICE_DESC">("DEFAULT");

  const listContainerRef = useRef<HTMLDivElement>(null);

  // Active Landmark Object
  const currentLandmark: LandmarkPoint | null = useMemo(() => {
    if (!selectedLandmarkId) return null;
    return POPULAR_LANDMARKS.find((lm) => lm.id === selectedLandmarkId) || null;
  }, [selectedLandmarkId]);

  // When a landmark is picked, default sort to nearest distance
  const handleLandmarkChange = (landmarkId: string) => {
    setSelectedLandmarkId(landmarkId);
    if (landmarkId) {
      setSortBy("DISTANCE_ASC");
      if (!selectedRadiusKm) {
        setSelectedRadiusKm(3); // Mặc định 3km
      }
    } else {
      if (sortBy === "DISTANCE_ASC") {
        setSortBy("DEFAULT");
      }
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setKeyword("");
    setSelectedProvince("");
    setIsVerifiedOnly(false);
    setSelectedCategory("ALL");
    setPriceRange("");
    setSelectedLandmarkId("");
    setSelectedRadiusKm(null);
    setSortBy("DEFAULT");
    setSelectedListing(null);
  };

  // Auto-scroll list when a pin is clicked on the map
  const handleSelectListing = (listing: RoomListing | null) => {
    setSelectedListing(listing);
    if (listing) {
      const cardEl = document.getElementById(`map-card-${listing.id}`);
      if (cardEl && listContainerRef.current) {
        cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  };

  // Compute distances and filter listings
  const filteredAndSortedListings = useMemo(() => {
    // 1. Filter
    const filtered = listings.filter((item) => {
      // Keyword search
      if (keyword) {
        const q = keyword.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchAddress = item.location.fullAddress.toLowerCase().includes(q);
        const matchDistrict = item.location.district.toLowerCase().includes(q);
        if (!matchTitle && !matchAddress && !matchDistrict) return false;
      }

      // Province filter
      if (selectedProvince && item.location.province !== selectedProvince) {
        return false;
      }

      // Verified only
      if (isVerifiedOnly && !item.isVerified) {
        return false;
      }

      // Category
      if (selectedCategory !== "ALL" && item.category !== selectedCategory) {
        return false;
      }

      // Price range
      if (priceRange) {
        const [min, max] = priceRange.split("-").map(Number);
        if (min && item.price.monthly < min) return false;
        if (max && max !== 999999999 && item.price.monthly > max) return false;
      }

      // Landmark radius filter (Haversine Distance)
      if (currentLandmark && selectedRadiusKm && selectedRadiusKm > 0) {
        const coords = item.location.coordinates;
        if (!coords || !coords.lat || !coords.lng) return false;

        const distance = calculateHaversineDistanceKm(
          currentLandmark.coordinates.lat,
          currentLandmark.coordinates.lng,
          coords.lat,
          coords.lng
        );

        if (distance > selectedRadiusKm) {
          return false;
        }
      }

      // Viewport Bounds Filter (Chuẩn Hình 2 Batdongsan: Khi zoom vào khu vực thì danh sách bên trái tự động lọc theo khung nhìn)
      if (
        isFilterByViewport &&
        viewportBounds &&
        viewportZoom >= ZOOM_MARKER_THRESHOLD
      ) {
        const coords = item.location.coordinates;
        if (!coords || !coords.lat || !coords.lng) return false;
        if (!viewportBounds.contains([coords.lng, coords.lat])) {
          return false;
        }
      }

      return true;
    });

    // 2. Sort
    return filtered.sort((a, b) => {
      if (sortBy === "DISTANCE_ASC" && currentLandmark) {
        const coordsA = a.location.coordinates;
        const coordsB = b.location.coordinates;
        const distA = coordsA
          ? calculateHaversineDistanceKm(
              currentLandmark.coordinates.lat,
              currentLandmark.coordinates.lng,
              coordsA.lat,
              coordsA.lng
            )
          : 9999;
        const distB = coordsB
          ? calculateHaversineDistanceKm(
              currentLandmark.coordinates.lat,
              currentLandmark.coordinates.lng,
              coordsB.lat,
              coordsB.lng
            )
          : 9999;
        return distA - distB;
      }

      if (sortBy === "PRICE_ASC") {
        return a.price.monthly - b.price.monthly;
      }

      if (sortBy === "PRICE_DESC") {
        return b.price.monthly - a.price.monthly;
      }

      // Default: VIP tiers first, then newest
      const tierRank: Record<string, number> = {
        VIP_DIAMOND: 4,
        VIP_GOLD: 3,
        VIP_SILVER: 2,
        NORMAL: 1,
      };
      const rankA = tierRank[a.vipTier || "NORMAL"] || 1;
      const rankB = tierRank[b.vipTier || "NORMAL"] || 1;
      if (rankB !== rankA) return rankB - rankA;

      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    listings,
    keyword,
    selectedProvince,
    isVerifiedOnly,
    selectedCategory,
    priceRange,
    currentLandmark,
    selectedRadiusKm,
    viewportBounds,
    viewportZoom,
    isFilterByViewport,
    sortBy,
  ]);

  // Options for Landmark Selector Dropdown
  const landmarkOptions = useMemo(() => {
    return [
      { label: "📍 Tất cả trường học / địa điểm", value: "" },
      ...POPULAR_LANDMARKS.map((lm) => ({
        label: `🏫 [${lm.province.includes("Hồ Chí Minh") ? "TP.HCM" : "Hà Nội"}] ${lm.name}`,
        value: lm.id,
      })),
    ];
  }, []);

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Filter Bar (Sắp xếp khoa học, responsive và trực quan) */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0 z-20 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[300px]">
          {/* Keyword Search Input */}
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo đường, quận, từ khóa..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 bg-slate-50 text-xs rounded-lg border border-slate-300 focus:border-[#e03c31] focus:bg-white outline-none transition-colors"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Chọn Trường Đại Học / Điểm Nút Trọng Điểm */}
          <CustomDropdown
            value={selectedLandmarkId}
            options={landmarkOptions}
            onChange={handleLandmarkChange}
            variant="filter-white"
            className="w-56 shrink-0"
          />

          {/* Bán Kính Quanh Trường (Hiện khi đã chọn Trường ĐH) */}
          {currentLandmark && (
            <div className="flex items-center gap-1 bg-amber-50/80 p-1 rounded-lg border border-amber-200 shrink-0">
              <span className="text-[11px] font-bold text-amber-900 px-1.5 flex items-center gap-1">
                <Navigation2 className="w-3 h-3 text-amber-600" />
                Bán kính:
              </span>
              {[1, 2, 3, 5].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setSelectedRadiusKm(km)}
                  className={`px-2 py-0.5 rounded text-xs font-bold transition-colors cursor-pointer ${
                    selectedRadiusKm === km
                      ? "bg-[#e03c31] text-white shadow-xs"
                      : "text-amber-900 hover:bg-amber-100/80"
                  }`}
                >
                  {km}km
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedRadiusKm(null)}
                className={`px-2 py-0.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  selectedRadiusKm === null
                    ? "bg-slate-800 text-white shadow-xs"
                    : "text-amber-900 hover:bg-amber-100/80"
                }`}
              >
                Tất cả
              </button>
            </div>
          )}

          {/* Tỉnh thành */}
          <CustomDropdown
            value={selectedProvince}
            options={[
              { label: "Tất cả Tỉnh/TP", value: "" },
              ...PROVINCES.map((p) => ({ label: p.name, value: p.name })),
            ]}
            onChange={(val) => setSelectedProvince(val)}
            variant="filter-white"
            className="w-32 shrink-0"
          />

          {/* Loại phòng */}
          <CustomDropdown
            value={selectedCategory}
            options={[
              { label: "Tất cả loại phòng", value: "ALL" },
              ...CATEGORIES_CONFIG.map((cat) => ({ label: cat.name, value: cat.id })),
            ]}
            onChange={(val) => setSelectedCategory(val)}
            variant="filter-white"
            className="w-36 shrink-0"
          />

          {/* Khoảng giá */}
          <CustomDropdown
            value={priceRange}
            options={[
              { label: "Tất cả mức giá", value: "" },
              ...PRICE_RANGES.filter((r) => r.min !== undefined || r.max !== undefined).map((r) => ({
                label: r.label,
                value: `${r.min || 0}-${r.max || 999999999}`,
              })),
            ]}
            onChange={(val) => setPriceRange(val)}
            variant="filter-white"
            className="w-32 shrink-0"
          />

          {/* Verified Switch */}
          <div className="hidden lg:flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-300 shrink-0">
            <ToggleSwitch
              size="sm"
              checked={isVerifiedOnly}
              onChange={setIsVerifiedOnly}
              label="Tin xác thực"
            />
          </div>

          {/* Lọc theo khung nhìn bản đồ (Chuẩn Batdongsan Hình 2) */}
          <div className="hidden xl:flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-300 shrink-0">
            <ToggleSwitch
              size="sm"
              checked={isFilterByViewport}
              onChange={setIsFilterByViewport}
              label="Lọc theo bản đồ"
            />
          </div>
        </div>

        {/* Nút thoát bản đồ */}
        <Link
          href="/phong-tro"
          className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 shadow-xs"
        >
          <X className="w-3.5 h-3.5" />
          <span>Đóng bản đồ</span>
        </Link>
      </div>

      {/* Split View Content: Trái Danh Sách | Phải Bản Đồ MapLibre GL */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* CỘT TRÁI: DANH SÁCH TIN ĐĂNG */}
        <div
          ref={listContainerRef}
          className="w-full md:w-[460px] lg:w-[500px] h-1/2 md:h-full bg-white border-r border-slate-200 overflow-y-auto p-3.5 shrink-0 flex flex-col justify-between"
        >
          <div>
            {/* Header thống kê & Bộ sắp xếp */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
              <div>
                <h1 className="text-xs font-bold text-slate-900">
                  {currentLandmark ? (
                    <span className="flex items-center gap-1 text-[#e03c31]">
                      <GraduationCap className="w-4 h-4" />
                      Phòng trọ quanh {currentLandmark.shortName}
                    </span>
                  ) : viewportZoom < ZOOM_MARKER_THRESHOLD ? (
                    "Phòng trọ cho thuê trên toàn quốc"
                  ) : (
                    "Phòng trọ trong khu vực bản đồ"
                  )}
                </h1>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Hiện có <strong className="text-slate-900 font-bold">{filteredAndSortedListings.length}</strong> phòng trọ
                  {viewportZoom < ZOOM_MARKER_THRESHOLD ? " trên toàn quốc" : " trong khu vực này"}
                  {currentLandmark && selectedRadiusKm ? ` (bán kính ${selectedRadiusKm}km)` : ""}
                </p>
              </div>

              <div className="shrink-0">
                <CustomDropdown
                  value={sortBy}
                  options={[
                    { label: "Mặc định (Ưu tiên VIP)", value: "DEFAULT" },
                    ...(currentLandmark
                      ? [{ label: "Gần trường nhất", value: "DISTANCE_ASC" }]
                      : []),
                    { label: "Giá tăng dần", value: "PRICE_ASC" },
                    { label: "Giá giảm dần", value: "PRICE_DESC" },
                  ]}
                  onChange={(val) => setSortBy(val as any)}
                  variant="filter-white"
                  className="w-36"
                />
              </div>
            </div>

            {/* Render Empty State if no listing matches */}
            {filteredAndSortedListings.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                  <MapPin className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800 mb-1">
                  Không tìm thấy phòng trọ phù hợp
                </h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto mb-4">
                  {currentLandmark && selectedRadiusKm
                    ? `Thử mở rộng bán kính tìm kiếm quanh ${currentLandmark.shortName} hoặc xóa bộ lọc giá/loại phòng.`
                    : "Hãy thử thay đổi từ khóa hoặc điều chỉnh khoảng giá lọc."}
                </p>
                <div className="flex items-center justify-center gap-2">
                  {currentLandmark && (
                    <button
                      type="button"
                      onClick={() => setSelectedRadiusKm(5)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      Mở rộng 5km
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Đặt lại bộ lọc
                  </button>
                </div>
              </div>
            ) : (
              /* Danh sách phòng dạng thẻ cuộn mượt */
              <div className="space-y-3 mt-3">
                {filteredAndSortedListings.map((item) => {
                  const isSelected = selectedListing?.id === item.id;

                  // Tính khoảng cách cự ly nếu đang chọn trường
                  let distanceText: string | undefined = undefined;
                  if (currentLandmark && item.location.coordinates) {
                    const dist = calculateHaversineDistanceKm(
                      currentLandmark.coordinates.lat,
                      currentLandmark.coordinates.lng,
                      item.location.coordinates.lat,
                      item.location.coordinates.lng
                    );
                    distanceText = `Cách ${currentLandmark.shortName}: ${formatDistance(dist)}`;
                  }

                  return (
                    <div
                      id={`map-card-${item.id}`}
                      key={item.id}
                      onClick={() => handleSelectListing(item)}
                      className={`cursor-pointer transition-all duration-200 rounded-xl ${
                        isSelected
                          ? "ring-2 ring-[#e03c31] shadow-md transform scale-[1.01]"
                          : "hover:border-slate-300"
                      }`}
                    >
                      <ListingCard
                        listing={item}
                        layout="list"
                        distanceText={distanceText}
                        target="_blank"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* CỘT PHẢI: BẢN ĐỒ MAPLIBRE GL JS TƯƠNG TÁC CAO CẤP */}
        <div className="flex-1 h-1/2 md:h-full relative p-2 md:p-3">
          <MapView
            listings={filteredAndSortedListings}
            selectedListing={selectedListing}
            onSelectListing={handleSelectListing}
            centerLandmark={currentLandmark}
            radiusKm={selectedRadiusKm}
            selectedProvince={selectedProvince}
            onViewportChange={(bounds, zoom) => {
              setViewportBounds(bounds);
              setViewportZoom(zoom);
            }}
          />
        </div>
      </div>
    </div>
  );
}
