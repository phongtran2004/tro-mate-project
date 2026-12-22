"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Search,
  X,
  MapPin,
  GraduationCap,
  RotateCcw,
  Navigation2,
  SlidersHorizontal,
  List as ListIcon,
  Map as MapIcon,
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
} from "@/lib/geo";
import { describeTravel, ESTIMATE_TRAVEL_HINT, OSM_ATTRIBUTION, ROAD_TRAVEL_HINT } from "@/lib/geo/travel";
import { ZOOM_MARKER_THRESHOLD } from "@/components/map/MapView";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useTravelTimes } from "@/hooks/useTravelTimes";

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

function MapSearchContent() {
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
  const [sortBy, setSortBy] = useState<"DEFAULT" | "DISTANCE_ASC" | "NEAR_ME" | "PRICE_ASC" | "PRICE_DESC">("DEFAULT");

  // Định vị người dùng — ShopeeFood-style geolocation
  const { location: userLocation, status: geoStatus, hasLocation, requestLocation } = useUserLocation();
  // Ref để track "đã auto-sort một lần rồi" — tránh ESLint exhaustive-deps bug và infinite loop
  const autoSortedRef = useRef(false);

  // URL params: ?lat=X&lng=Y&listingId=... — khi navigate từ trang chi tiết tin đến bản đồ
  const searchParams = useSearchParams();
  const urlLat = searchParams.get("lat");
  const urlLng = searchParams.get("lng");
  const urlListingId = searchParams.get("listingId");
  const urlCompare = searchParams.get("compare");

  // Tọa độ cần map tập trung ngay khi khởi tạo
  const [focusedCoords, setFocusedCoords] = useState<{ lat: number; lng: number; zoom?: number; _ts?: number } | null>(() => {
    if (urlLat && urlLng) {
      const lat = parseFloat(urlLat);
      const lng = parseFloat(urlLng);
      if (!isNaN(lat) && !isNaN(lng)) return { lat, lng, zoom: 15 };
    }
    return null;
  });

  // Chế độ so sánh khoảng cách: tự động bật khi có tin đăng đang chọn VÀ có vị trí người dùng
  const isComparing = Boolean(selectedListing && userLocation);
  const [fitComparisonTrigger, setFitComparisonTrigger] = useState(0);

  const [resetKey, setResetKey] = useState(0);

  // Hiệu năng chuẩn Senior: Progressive Loading (Chống tràn DOM gây đơ trình duyệt khi có 800+ tin)
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const listContainerRef = useRef<HTMLDivElement>(null);

  // Điện thoại (< md): bản đồ chiếm toàn màn hình, danh sách mở bằng nút "Danh sách", bộ lọc gọn sau nút "Bộ lọc".
  // Máy tính không dùng hai trạng thái này (danh sách và bộ lọc luôn hiện).
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [filtersOpen, setFiltersOpen] = useState(false);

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
    // Reset auto-sort flag để cho phép tự động sort lại nếu user mở lại định vị sau khi đặt lại
    autoSortedRef.current = false;
  };

  // Auto-request location khi vào trang bản đồ lần đầu
  // Nếu đã có cache thì useUserLocation tự restore, nếu chưa thì hỏi quyền định vị
  useEffect(() => {
    window.scrollTo(0, 0);
    requestLocation();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // flyToUserTrigger: tăng để ra lệnh MapView bay đến vị trí người dùng
  const [flyToUserTrigger, setFlyToUserTrigger] = useState(0);

  // Khi đã có vị trí người dùng: tự động sort NEAR_ME và bay camera đến người dùng (nếu không có URL listing params)
  const hasAutoFlownRef = useRef(false);
  useEffect(() => {
    if (hasLocation && userLocation && !hasAutoFlownRef.current && !urlLat && !urlLng && !urlListingId) {
      hasAutoFlownRef.current = true;
      setSortBy("NEAR_ME");
      setFlyToUserTrigger((v) => v + 1);
    }
  }, [hasLocation, userLocation, urlLat, urlLng, urlListingId]);

  // URL params: ?lat=X&lng=Y&listingId=... — Khi user bấm "Xem vị trí trên bản đồ" từ trang chi tiết tin
  // Tự động tìm listing tương ứng, highlight trên bản đồ, focus camera và mở so sánh cự ly
  // CHỈ chạy 1 lần duy nhất khi mount để tránh ghi đè tin đăng người dùng chọn sau đó
  const hasHandledUrlRef = useRef(false);
  useEffect(() => {
    if (hasHandledUrlRef.current) return;
    if ((!urlLat || !urlLng) && !urlListingId) return;
    if (listings.length === 0) return;

    let matched: RoomListing | null = null;
    if (urlListingId) {
      matched = listings.find((item) => item.id === urlListingId) || null;
    }

    if (!matched && urlLat && urlLng) {
      const lat = parseFloat(urlLat);
      const lng = parseFloat(urlLng);
      if (!isNaN(lat) && !isNaN(lng)) {
        // Chỉ match nếu khoảng cách thực sự gần (< 0.005 độ ~ 500m), không match bừa bãi toàn quốc
        let minDist = 0.005 * 0.005;
        for (const item of listings) {
          const coords = item.location?.coordinates;
          if (!coords) continue;
          const d = Math.pow(coords.lat - lat, 2) + Math.pow(coords.lng - lng, 2);
          if (d < minDist) { minDist = d; matched = item; }
        }
      }
    }

    if (matched) {
      hasHandledUrlRef.current = true;
      setSelectedListing(matched);
      const coords = matched.location?.coordinates;
      if (coords?.lat && coords?.lng) {
        setFocusedCoords({ lat: coords.lat, lng: coords.lng, zoom: 15, _ts: Date.now() });
      }
      const idx = listings.indexOf(matched);
      if (idx !== -1 && idx >= visibleCount) {
        setVisibleCount(idx + 12);
      }

      // XÓA sạch URL params khỏi thanh địa chỉ trình duyệt để:
      // 1. Khi user F5, không bị load lại tin cũ!
      // 2. Khi user bấm sang tin khác, không bao giờ bị nhảy ngược về tin cũ!
      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/ban-do");
      }
    }
  }, [urlLat, urlLng, urlListingId, listings, visibleCount, userLocation]);

  // Tự động cuộn danh sách và đồng bộ khi một ghim trên bản đồ được bấm
  // Khi nhấp vào một tin đăng: luôn focus zoom vào phòng đó, tuyệt đối không zoom out ra xa
  const handleSelectListing = (listing: RoomListing | null, isFromMarker = false) => {
    // Đảm bảo URL trình duyệt luôn sạch để không bị lưu trạng thái cũ khi F5
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState({}, "", "/ban-do");
    }

    setSelectedListing(listing);
    if (!listing) return;

    // Trên điện thoại: chọn một phòng trong danh sách thì quay về bản đồ để thấy ghim của phòng đó
    if (!isFromMarker) setMobileView("map");

    // Khi người dùng bấm từ thẻ danh sách bên trái (isFromMarker = false)
    // HOẶC khi bản đồ đang ở mức zoom xa (< 8.5): bay camera đến vị trí phòng trọ (zoom: 15)
    if (!isFromMarker || viewportZoom < ZOOM_MARKER_THRESHOLD) {
      const coords = listing.location?.coordinates;
      if (coords?.lat && coords?.lng) {
        setFocusedCoords({ lat: coords.lat, lng: coords.lng, zoom: 15, _ts: Date.now() });
      }
    }

    const targetIdx = filteredAndSortedListings.findIndex((item) => item.id === listing.id);
    if (targetIdx >= visibleCount) {
      setVisibleCount(Math.min(filteredAndSortedListings.length, targetIdx + 12));
    }

    setTimeout(() => {
      const cardEl = document.getElementById(`map-card-${listing.id}`);
      const container = listContainerRef.current;
      if (cardEl && container) {
        const containerRect = container.getBoundingClientRect();
        const cardRect = cardEl.getBoundingClientRect();
        if (cardRect.top < containerRect.top || cardRect.bottom > containerRect.bottom) {
          const offset = cardRect.top - containerRect.top + container.scrollTop;
          container.scrollTo({ top: Math.max(0, offset - 12), behavior: "smooth" });
        }
      }
    }, 50);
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

    // 2. Sort — Pre-compute distances O(n) rồi lookup O(1) trong comparator
    // Tránh gọi Haversine (có trig) O(n^2) lần trong sort comparator
    if (sortBy === "NEAR_ME" && userLocation) {
      const distMap = new Map<string, number>();
      for (const item of filtered) {
        const coords = item.location.coordinates;
        distMap.set(
          item.id,
          coords
            ? calculateHaversineDistanceKm(userLocation.lat, userLocation.lng, coords.lat, coords.lng)
            : 9999
        );
      }
      return filtered.sort((a, b) => (distMap.get(a.id) ?? 9999) - (distMap.get(b.id) ?? 9999));
    }

    if (sortBy === "DISTANCE_ASC" && currentLandmark) {
      const distMap = new Map<string, number>();
      for (const item of filtered) {
        const coords = item.location.coordinates;
        distMap.set(
          item.id,
          coords
            ? calculateHaversineDistanceKm(
                currentLandmark.coordinates.lat,
                currentLandmark.coordinates.lng,
                coords.lat,
                coords.lng
              )
            : 9999
        );
      }
      return filtered.sort((a, b) => (distMap.get(a.id) ?? 9999) - (distMap.get(b.id) ?? 9999));
    }

    return filtered.sort((a, b) => {
      if (sortBy === "PRICE_ASC") return a.price.monthly - b.price.monthly;
      if (sortBy === "PRICE_DESC") return b.price.monthly - a.price.monthly;

      // Default: VIP tiers first, then newest
      const tierRank: Record<string, number> = {
        VIP_DIAMOND: 4, VIP_GOLD: 3, VIP_SILVER: 2, NORMAL: 1,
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
    userLocation,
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

  // Điểm gốc của dòng "Cách …" trên từng thẻ — ưu tiên: vị trí người dùng > trường học/mốc đang chọn
  const distanceOrigin = useMemo<{ label: string; lat: number; lng: number } | null>(() => {
    if (userLocation && (sortBy === "NEAR_ME" || !currentLandmark)) {
      return { label: "Cách bạn", lat: userLocation.lat, lng: userLocation.lng };
    }
    if (currentLandmark) {
      return {
        label: `Cách ${currentLandmark.shortName}`,
        lat: currentLandmark.coordinates.lat,
        lng: currentLandmark.coordinates.lng,
      };
    }
    return null;
  }, [userLocation, sortBy, currentLandmark]);

  // Thời gian theo đường đi cho các thẻ đang hiển thị: một yêu cầu cho cả danh sách, chỉ gửi phòng có
  // toạ độ GPS thật (phòng chỉ có toạ độ ước theo quận giữ ước tính tại chỗ)
  const travelDestinations = useMemo(
    () =>
      displayedListings.flatMap((item) => {
        const raw = item.location.rawCoordinates;
        return raw ? [{ id: item.id, lat: raw.lat, lng: raw.lng }] : [];
      }),
    [displayedListings]
  );
  const listTravel = useTravelTimes(distanceOrigin, travelDestinations);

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
  // BAO GỔM sortBy !== "DEFAULT" để nút "Đặt lại" có thể clear cả "Gần tôi nhất"
  const hasActiveFilters = Boolean(
    keyword ||
    selectedProvince ||
    selectedCategory !== "ALL" ||
    priceRange ||
    selectedLandmarkId ||
    selectedRadiusKm ||
    isVerifiedOnly ||
    sortBy !== "DEFAULT"
  );

  // Số bộ lọc đang bật trong ngăn "Bộ lọc" trên điện thoại (từ khóa và sắp xếp nằm ngoài ngăn)
  const activeFilterCount = [
    selectedProvince,
    selectedLandmarkId,
    selectedCategory !== "ALL",
    priceRange,
    isVerifiedOnly,
  ].filter(Boolean).length;

  return (
    <div className="h-[calc(100dvh-64px)] flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Filter Bar (Sắp xếp theo đúng phễu nhu cầu: Từ khóa -> Tỉnh/TP -> Trường học/Điểm nút -> Bán kính -> Loại phòng -> Giá -> Xác thực) */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 md:px-4 md:py-2.5 flex flex-wrap items-start md:items-center justify-between gap-2 md:gap-2.5 shrink-0 z-50 shadow-xs relative">
        {/* Điện thoại: "contents" đưa ô tìm kiếm, nút Bộ lọc và nút đóng lên cùng một hàng, ngăn bộ lọc xuống hàng riêng đủ bề ngang */}
        <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0 md:min-w-[300px] max-md:contents">
          {/* 1. Keyword Search Input */}
          <div className="relative min-w-0 md:min-w-[190px] flex-1 max-w-xs h-9">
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

          {/* Nút mở bộ lọc — chỉ trên điện thoại */}
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="map-filters"
            className={`md:hidden inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
              filtersOpen
                ? "bg-slate-900 border-slate-900 text-white"
                : "bg-white border-slate-300 text-slate-700"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Bộ lọc</span>
            {activeFilterCount > 0 && (
              <span className="min-w-4 h-4 px-1 rounded-full bg-[#e03c31] text-white text-[10px] leading-4 text-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Các bộ lọc: điện thoại gom vào ngăn 2 cột (mở bằng nút "Bộ lọc"); từ md trở lên "contents" trả các ô về hàng ngang như cũ */}
          <div
            id="map-filters"
            className={`${filtersOpen ? "grid" : "hidden"} basis-full order-last md:order-none grid-cols-2 gap-2 md:contents`}
          >
          {/* 2. Tỉnh thành (Định vị địa lý vĩ mô trước) */}
          <CustomDropdown
            value={selectedProvince}
            options={[
              { label: "Tất cả Tỉnh/TP", value: "" },
              ...PROVINCES.map((p) => ({ label: p.name, value: p.name })),
            ]}
            onChange={handleProvinceChange}
            variant="filter-white"
            className="col-span-2 w-full md:w-36 shrink-0"
          />

          {/* 3. Trường Đại Học / Điểm Nút Trọng Điểm (Lọc theo Tỉnh/TP) */}
          <CustomDropdown
            value={selectedLandmarkId}
            options={landmarkOptions}
            onChange={handleLandmarkChange}
            variant="filter-white"
            className="col-span-2 w-full md:w-56 shrink-0"
          />

          {/* 4. Bán Kính Quanh Trường (Chỉ hiện khi đã chọn Trường ĐH; loại bỏ nút "Tất cả" thừa thãi) */}
          {currentLandmark && (
            <div className="col-span-2 flex items-center gap-1 bg-amber-50/90 px-2.5 h-9 rounded-lg border border-amber-200/90 shrink-0 animate-in fade-in duration-150">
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
            className="w-full md:w-36 shrink-0"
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
            className="w-full md:w-32 shrink-0"
            popoverClassName="max-md:left-auto max-md:right-0"
          />

          {/* 7. Verified Switch */}
          <div className="flex md:hidden lg:flex items-center gap-2 bg-slate-50 px-3 h-9 rounded-lg border border-slate-300 shrink-0">
            <ToggleSwitch
              size="sm"
              checked={isVerifiedOnly}
              onChange={setIsVerifiedOnly}
              label="Tin xác thực"
            />
          </div>

          {/* 9. Nút Đặt lại toàn bộ bộ lọc và bản đồ (Luôn cố định vị trí, disabled khi chưa có lọc) */}
          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={handleResetFilters}
            title={
              hasActiveFilters
                ? "Đặt lại toàn bộ bộ lọc và góc nhìn bản đồ về mặc định"
                : "Chưa có bộ lọc nào được áp dụng"
            }
            className={`inline-flex items-center max-md:justify-center gap-1.5 px-3 h-9 rounded-lg border text-xs font-semibold transition-all shrink-0 select-none ${
              hasActiveFilters
                ? "bg-white border-slate-300 text-slate-700 hover:text-[#e03c31] hover:border-[#e03c31]/40 hover:bg-slate-50 cursor-pointer shadow-2xs"
                : "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-60"
            }`}
          >
            <RotateCcw className={`w-3.5 h-3.5 ${hasActiveFilters ? "text-slate-500" : "text-slate-400"}`} />
            <span>Đặt lại</span>
          </button>

          {/* Đóng ngăn bộ lọc — chỉ trên điện thoại */}
          <button
            type="button"
            onClick={() => setFiltersOpen(false)}
            className="md:hidden col-span-2 h-9 rounded-lg bg-[#e03c31] hover:bg-[#c8352b] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Xem {filteredAndSortedListings.length} phòng trọ
          </button>
          </div>
        </div>

        {/* Nút thoát bản đồ */}
        <Link
          href="/phong-tro"
          aria-label="Đóng bản đồ"
          title="Đóng bản đồ"
          className="inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-2.5 md:px-3.5 h-9 rounded-lg text-xs font-bold transition-colors shrink-0 shadow-xs"
        >
          <X className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Đóng bản đồ</span>
        </Link>
      </div>

      {/* Split View Content: Trái Danh Sách | Phải Bản Đồ MapLibre GL */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* CỘT TRÁI: DANH SÁCH TIN ĐĂNG */}
        <div
          ref={listContainerRef}
          className={`${mobileView === "list" ? "flex" : "hidden"} md:flex absolute inset-0 z-40 md:static md:z-auto w-full md:w-[460px] lg:w-[500px] md:h-full bg-white border-r border-slate-200 overflow-y-auto p-3.5 pb-20 md:pb-3.5 shrink-0 flex-col justify-between`}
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
                {/* Chú thích nguồn thời gian của dòng "Cách …" trên các thẻ (không ghi lặp trên từng thẻ) */}
                {distanceOrigin && (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {listTravel.hasRoad
                      ? `Thời gian ${ROAD_TRAVEL_HINT}, chưa tính kẹt xe; có dấu ~ là ${ESTIMATE_TRAVEL_HINT} · ${OSM_ATTRIBUTION}`
                      : `Thời gian có dấu ~ là ${ESTIMATE_TRAVEL_HINT} theo đường chim bay`}
                  </p>
                )}
              </div>

              <div className="shrink-0">
                <CustomDropdown
                  value={sortBy}
                  options={[
                    { label: "Mặc định (Ưu tiên VIP)", value: "DEFAULT" },
                    ...(hasLocation
                      ? [{ label: "📍 Gần tôi nhất", value: "NEAR_ME" }]
                      : []),
                    ...(currentLandmark
                      ? [{ label: "Gần trường nhất", value: "DISTANCE_ASC" }]
                      : []),
                    { label: "Giá tăng dần", value: "PRICE_ASC" },
                    { label: "Giá giảm dần", value: "PRICE_DESC" },
                  ]}
                  onChange={(val) => setSortBy(val as any)}
                  variant="filter-white"
                  className="w-40"
                  popoverClassName="max-md:left-auto max-md:right-0"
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

                  // Khoảng cách từ điểm gốc: hiện ngay ước tính tại chỗ, có kết quả theo đường đi thì thay thế
                  let distanceText: string | undefined = undefined;
                  let distanceTitle: string | undefined = undefined;
                  if (distanceOrigin && item.location.coordinates) {
                    const dist = calculateHaversineDistanceKm(
                      distanceOrigin.lat,
                      distanceOrigin.lng,
                      item.location.coordinates.lat,
                      item.location.coordinates.lng
                    );
                    const travel = describeTravel(dist, listTravel.get(item.id));
                    distanceText = `${distanceOrigin.label}: ${travel.text}`;
                    distanceTitle = travel.title;
                  }

                  return (
                    <div
                      id={`map-card-${item.id}`}
                      key={item.id}
                      onClick={() => handleSelectListing(item)}
                      className={`cursor-pointer transition-all duration-200 rounded-xl overflow-hidden ${
                        isSelected
                          ? "ring-2 ring-[#e03c31] shadow-md transform scale-[1.01]"
                          : "hover:border-slate-300"
                      }`}
                    >
                      <ListingCard
                        listing={item}
                        layout="list"
                        distanceText={distanceText}
                        distanceTitle={distanceTitle}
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
        <div className="flex-1 min-h-0 h-full relative p-0 md:p-3">
          {/* Nút tắt so sánh nhanh khi zoom ra xa không còn lộ bảng chi tiết tin đăng — Đồng bộ thiết kế với toolbar bản đồ */}
          {selectedListing && viewportZoom < ZOOM_MARKER_THRESHOLD && (
            <div className="absolute top-3 max-md:top-auto max-md:bottom-28 left-1/2 -translate-x-1/2 z-30 animate-in fade-in slide-in-from-top-2 duration-200 pointer-events-auto max-w-[90%] sm:max-w-md">
              <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-200/90 shadow-sm text-xs text-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    const coords = selectedListing.location?.coordinates;
                    if (coords?.lat && coords?.lng) {
                      setFocusedCoords({ lat: coords.lat, lng: coords.lng, zoom: 15, _ts: Date.now() });
                    }
                  }}
                  className="flex items-center gap-1.5 min-w-0 hover:text-[#e03c31] transition-colors cursor-pointer group text-left"
                  title="Bấm để phóng to đến vị trí phòng trọ này"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="15"
                    height="15"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="shrink-0 transition-transform group-hover:scale-115"
                  >
                    <path
                      d="M12 2C8.134 2 5 5.134 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.866-3.134-7-7-7z"
                      fill="#e03c31"
                    />
                    <circle cx="12" cy="9" r="2.8" fill="white" />
                  </svg>
                  <span className="text-slate-800 group-hover:text-[#e03c31] font-bold truncate max-w-[150px] sm:max-w-[220px] transition-colors" title={selectedListing.title}>
                    {selectedListing.title}
                  </span>
                </button>
                <div className="w-[1px] h-3.5 bg-slate-200 shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedListing(null);
                    if (typeof window !== "undefined" && window.location.search) {
                      window.history.replaceState({}, "", "/ban-do");
                    }
                  }}
                  className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-[#e03c31] hover:bg-rose-50 px-2 py-0.5 rounded transition-all cursor-pointer select-none shrink-0"
                  title="Bỏ chọn phòng này và hiển thị lại tất cả tin đăng"
                >
                  <X className="w-3.5 h-3.5 text-slate-500 hover:text-[#e03c31]" />
                  <span>Tắt so sánh</span>
                </button>
              </div>
            </div>
          )}

          <MapView
            listings={filteredAndSortedListings}
            selectedListing={selectedListing}
            onSelectListing={(listing) => handleSelectListing(listing, true)}
            centerLandmark={currentLandmark}
            radiusKm={selectedRadiusKm}
            selectedProvince={selectedProvince}
            resetTrigger={resetKey}
            userLocation={userLocation}
            flyToUserTrigger={flyToUserTrigger}
            focusedCoords={focusedCoords}
            fitComparisonTrigger={fitComparisonTrigger}
            isComparing={isComparing}
            onStartCompare={() => {
              if (selectedListing && userLocation) {
                setFitComparisonTrigger((v) => v + 1);
              }
            }}
            onLocateMe={() => {
              window.scrollTo(0, 0);
              requestLocation();
              setSortBy("NEAR_ME");
              setFlyToUserTrigger((v) => v + 1);
            }}
            onViewportChange={(bounds, zoom) => {
              setViewportBounds(bounds);
              setViewportZoom(zoom);
            }}
            onResetCenter={() => {
              setSelectedLandmarkId("");
              setSelectedRadiusKm(null);
              setFocusedCoords(null);
            }}
          />
        </div>

        {/* Điện thoại: chuyển qua lại giữa bản đồ và danh sách */}
        <button
          type="button"
          onClick={() => setMobileView((view) => (view === "map" ? "list" : "map"))}
          className="md:hidden absolute bottom-4 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 h-10 px-4 rounded-full bg-slate-900 text-white text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
        >
          {mobileView === "map" ? (
            <>
              <ListIcon className="w-4 h-4" />
              <span>Danh sách ({filteredAndSortedListings.length})</span>
            </>
          ) : (
            <>
              <MapIcon className="w-4 h-4" />
              <span>Bản đồ</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default function MapSearchPage() {
  return (
    <React.Suspense
      fallback={
        <div className="w-full h-screen flex items-center justify-center bg-slate-50">
          <div className="w-8 h-8 border-3 border-[#e03c31] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <MapSearchContent />
    </React.Suspense>
  );
}
