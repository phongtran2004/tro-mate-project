"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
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
  getLandmarkProvinceShort,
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

  // Viewport Bounds State (Tự động lọc danh sách bên trái theo khung nhìn bản đồ chuẩn Batdongsan & Google Maps)
  const [viewportBounds, setViewportBounds] = useState<maplibregl.LngLatBounds | null>(null);
  const [viewportZoom, setViewportZoom] = useState<number>(5.8);

  // Standard Filters
  const [keyword, setKeyword] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("");
  const [isVerifiedOnly, setIsVerifiedOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [priceRange, setPriceRange] = useState("");
  const [sortBy, setSortBy] = useState<"DEFAULT" | "DISTANCE_ASC" | "PRICE_ASC" | "PRICE_DESC">("DEFAULT");
  const [resetKey, setResetKey] = useState(0);

  // Hiệu năng chuẩn Senior: Progressive Loading (Chống tràn DOM gây đơ trình duyệt khi có 800+ tin)
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const listContainerRef = useRef<HTMLDivElement>(null);

  // Active Landmark Object
  const currentLandmark: LandmarkPoint | null = useMemo(() => {
    if (!selectedLandmarkId) return null;
    return POPULAR_LANDMARKS.find((lm) => lm.id === selectedLandmarkId) || null;
  }, [selectedLandmarkId]);

  // When province changes, reset landmark if it doesn't belong to the newly selected province
  const handleProvinceChange = (province: string) => {
    setSelectedProvince(province);
    if (selectedLandmarkId) {
      const lm = POPULAR_LANDMARKS.find((l) => l.id === selectedLandmarkId);
      if (lm && province) {
        const match =
          province.toLowerCase().includes(lm.province.toLowerCase()) ||
          lm.province.toLowerCase().includes(province.toLowerCase());
        if (!match) {
          setSelectedLandmarkId("");
          setSelectedRadiusKm(null);
        }
      }
    }
  };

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

  // Reset all filters and view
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
    setViewportBounds(null);
    setVisibleCount(PAGE_SIZE);
    setResetKey((prev) => prev + 1);
  };

  // Tự động cuộn danh sách và đồng bộ khi một ghim trên bản đồ được bấm
  // Nếu tin được click nằm ngoài vùng visibleCount hiện tại, tự động bung danh sách để hiển thị mượt mà
  const handleSelectListing = (listing: RoomListing | null) => {
    setSelectedListing(listing);
    if (listing) {
      const targetIdx = filteredAndSortedListings.findIndex((item) => item.id === listing.id);
      if (targetIdx >= visibleCount) {
        setVisibleCount(Math.min(filteredAndSortedListings.length, targetIdx + 12));
      }

      setTimeout(() => {
        const cardEl = document.getElementById(`map-card-${listing.id}`);
        if (cardEl && listContainerRef.current) {
          cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 50);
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

      // Viewport Bounds Filter: Tự động lọc theo khung nhìn khi zoom vào khu vực chi tiết (chuẩn Batdongsan & Google Maps)
      if (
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
    sortBy,
  ]);

  // Reset số lượng hiển thị về 24 mỗi khi người dùng thay đổi bộ lọc tìm kiếm
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    keyword,
    selectedProvince,
    isVerifiedOnly,
    selectedCategory,
    priceRange,
    selectedLandmarkId,
    selectedRadiusKm,
    viewportBounds,
    sortBy,
  ]);

  // Danh sách thẻ thực tế được render ra DOM (Chỉ hiển thị slice từ 0 đến visibleCount)
  // Giúp DOM chỉ duy trì ~700 nodes thay vì hơn 25.000 nodes, tốc độ render đạt 60fps tức thì!
  const displayedListings = useMemo(() => {
    return filteredAndSortedListings.slice(0, visibleCount);
  }, [filteredAndSortedListings, visibleCount]);

  // Options for Landmark Selector Dropdown (Lọc động theo Tỉnh/TP nếu người dùng đã chọn Tỉnh)
  const landmarkOptions = useMemo(() => {
    const filtered = selectedProvince
      ? POPULAR_LANDMARKS.filter((lm) => {
          return (
            selectedProvince.toLowerCase().includes(lm.province.toLowerCase()) ||
            lm.province.toLowerCase().includes(selectedProvince.toLowerCase())
          );
        })
      : POPULAR_LANDMARKS;

    return [
      { label: "Tất cả trường học / địa điểm", value: "" },
      ...filtered.map((lm) => ({
        label: `[${getLandmarkProvinceShort(lm.province)}] ${lm.name}`,
        value: lm.id,
      })),
    ];
  }, [selectedProvince]);

  // Kiểm tra có bất kỳ bộ lọc nào đang được kích hoạt hay không
  const hasActiveFilters = Boolean(
    keyword ||
    selectedProvince ||
    selectedCategory !== "ALL" ||
    priceRange ||
    selectedLandmarkId ||
    selectedRadiusKm ||
    isVerifiedOnly
  );

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Filter Bar (Sắp xếp theo đúng phễu nhu cầu: Từ khóa -> Tỉnh/TP -> Trường học/Điểm nút -> Bán kính -> Loại phòng -> Giá -> Xác thực) */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0 z-50 shadow-xs relative">
        <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[300px]">
          {/* 1. Keyword Search Input */}
          <div className="relative min-w-[190px] flex-1 max-w-xs h-9">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo đường, quận, từ khóa..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full h-full pl-8 pr-7 bg-slate-50 text-xs rounded-lg border border-slate-300 focus:border-[#e03c31] focus:bg-white outline-none transition-colors"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 2. Tỉnh thành (Định vị địa lý vĩ mô trước) */}
          <CustomDropdown
            value={selectedProvince}
            options={[
              { label: "Tất cả Tỉnh/TP", value: "" },
              ...PROVINCES.map((p) => ({ label: p.name, value: p.name })),
            ]}
            onChange={handleProvinceChange}
            variant="filter-white"
            className="w-36 shrink-0"
          />

          {/* 3. Trường Đại Học / Điểm Nút Trọng Điểm (Lọc theo Tỉnh/TP) */}
          <CustomDropdown
            value={selectedLandmarkId}
            options={landmarkOptions}
            onChange={handleLandmarkChange}
            variant="filter-white"
            className="w-56 shrink-0"
          />

          {/* 4. Bán Kính Quanh Trường (Chỉ hiện khi đã chọn Trường ĐH; loại bỏ nút "Tất cả" thừa thãi) */}
          {currentLandmark && (
            <div className="flex items-center gap-1 bg-amber-50/90 px-2.5 h-9 rounded-lg border border-amber-200/90 shrink-0 animate-in fade-in duration-150">
              <span className="text-[11px] font-bold text-amber-900 flex items-center gap-1 mr-0.5">
                <Navigation2 className="w-3 h-3 text-amber-600" />
                Bán kính:
              </span>
              {[1, 2, 3, 5].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setSelectedRadiusKm(km)}
                  className={`px-2 py-0.5 rounded text-xs font-bold transition-all cursor-pointer ${
                    selectedRadiusKm === km
                      ? "bg-[#e03c31] text-white shadow-xs"
                      : "text-amber-900 hover:bg-amber-100"
                  }`}
                >
                  {km}km
                </button>
              ))}
            </div>
          )}

          {/* 5. Loại phòng */}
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

          {/* 6. Khoảng giá */}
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

          {/* 7. Verified Switch */}
          <div className="hidden lg:flex items-center gap-2 bg-slate-50 px-3 h-9 rounded-lg border border-slate-300 shrink-0">
            <ToggleSwitch
              size="sm"
              checked={isVerifiedOnly}
              onChange={setIsVerifiedOnly}
              label="Tin xác thực"
            />
          </div>

          {/* 8. Nút Đặt lại toàn bộ bộ lọc và bản đồ (Luôn cố định vị trí, disabled khi chưa có lọc) */}
          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={handleResetFilters}
            title={
              hasActiveFilters
                ? "Đặt lại toàn bộ bộ lọc và góc nhìn bản đồ về mặc định"
                : "Chưa có bộ lọc nào được áp dụng"
            }
            className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border text-xs font-semibold transition-all shrink-0 select-none ${
              hasActiveFilters
                ? "bg-white border-slate-300 text-slate-700 hover:text-[#e03c31] hover:border-[#e03c31]/40 hover:bg-slate-50 cursor-pointer shadow-2xs"
                : "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-60"
            }`}
          >
            <RotateCcw className={`w-3.5 h-3.5 ${hasActiveFilters ? "text-slate-500" : "text-slate-400"}`} />
            <span>Đặt lại</span>
          </button>
        </div>

        {/* Nút thoát bản đồ */}
        <Link
          href="/phong-tro"
          className="inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 h-9 rounded-lg text-xs font-bold transition-colors shrink-0 shadow-xs"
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
                {displayedListings.map((item) => {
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

                {/* Nút Tải Thêm (Load More) Chuẩn UX Senior */}
                {visibleCount < filteredAndSortedListings.length && (
                  <div className="pt-2 pb-3">
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleCount((prev) =>
                          Math.min(filteredAndSortedListings.length, prev + PAGE_SIZE)
                        )
                      }
                      className="w-full py-2.5 px-4 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer group"
                    >
                      <span>Xem thêm {Math.min(PAGE_SIZE, filteredAndSortedListings.length - visibleCount)} phòng trọ tiếp theo</span>
                      <span className="text-[11px] font-normal text-slate-400 group-hover:text-slate-600">
                        ({displayedListings.length} / {filteredAndSortedListings.length})
                      </span>
                    </button>
                  </div>
                )}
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
            resetTrigger={resetKey}
            onViewportChange={(bounds, zoom) => {
              setViewportBounds(bounds);
              setViewportZoom(zoom);
            }}
            onResetCenter={() => {
              setSelectedLandmarkId("");
              setSelectedRadiusKm(null);
            }}
          />
        </div>
      </div>
    </div>
  );
}
