"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ListingFilters } from "@/components/listing/ListingFilters";
import { ListingCard } from "@/components/listing/ListingCard";
import { useSearchListingsQuery, useGetAmenitiesQuery, mapCategoryToRoomType, mapSortBy } from "@/store/api/listingApi";
import { FilterCriteria } from "@/types/filter";
import { RoomCategory, RoomListing } from "@/types/listing";
import { LayoutGrid, List, MapPin, SlidersHorizontal, Loader2, ChevronLeft, ChevronRight, Crown, Zap } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";

function SearchContent() {
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<FilterCriteria>({
    keyword: searchParams.get("keyword") || "",
    province: searchParams.get("province") || "",
    district: searchParams.get("district") || "",
    category: (searchParams.get("category") as RoomCategory) || "ALL",
    minPrice: searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined,
    maxPrice: searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined,
    isVerifiedOnly: false,
    sortBy: "NEWEST",
  });

  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Sync URL search params → local filter state
  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      keyword: searchParams.get("keyword") || prev.keyword,
      province: searchParams.get("province") || prev.province,
      district: searchParams.get("district") || prev.district,
      category: (searchParams.get("category") as RoomCategory) || prev.category,
      minPrice: searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : prev.minPrice,
      maxPrice: searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : prev.maxPrice,
    }));
    setCurrentPage(1); // Reset page on filter change from URL
  }, [searchParams]);

  // Fetch amenities to map name → UUID for filter
  const { data: amenities } = useGetAmenitiesQuery();

  // Build API query params from filter state
  const apiParams = useMemo(() => {
    // Map amenity names/slugs to UUIDs
    let amenityIds: string[] | undefined;
    if (filters.amenities && filters.amenities.length > 0 && amenities) {
      // Map frontend slug IDs → exact backend amenity names for matching
      const AMENITY_SLUG_TO_NAME: Record<string, string> = {
        'gac-lung': 'Gác lửng / Gác xép',
        'dieu-hoa': 'Điều hòa / Máy lạnh',
        'tu-lanh': 'Tủ lạnh',
        'may-giat': 'Máy giặt',
        'wc-rieng': 'Vệ sinh khép kín',
        'nong-lanh': 'Bình nóng lạnh',
        'khong-chung-chu': '',  // No DB amenity for this — policy, not amenity
        'tu-do-gio-giac': '',   // No DB amenity for this — policy, not amenity
        'thang-may': 'Thang máy',
        'cho-de-xe': 'Chỗ để xe máy',
        'khoa-van-tay': 'Khóa vân tay / Thẻ từ',
        'nuoi-thu-cung': '',    // No DB amenity for this — policy, not amenity
        'ban-cong': 'Ban công / Sân phơi',
        'bep-rieng': 'Bếp riêng',
      };

      amenityIds = filters.amenities
        .map((slugId) => {
          const exactName = AMENITY_SLUG_TO_NAME[slugId];
          if (!exactName) return undefined; // Skip policy items without DB amenity
          const found = amenities.find(
            (a) => a.name === exactName || a.name.startsWith(exactName)
          );
          return found?.id;
        })
        .filter((id): id is string => !!id);

      // If no valid amenity IDs found, don't send the param
      if (amenityIds.length === 0) amenityIds = undefined;
    }

    // Map province name for API (backend stores "Hồ Chí Minh", FE uses "TP. Hồ Chí Minh")
    let province = filters.province || undefined;
    if (province === "TP. Hồ Chí Minh") province = "Hồ Chí Minh";

    // Map district — FE uses "TP. Thủ Đức", backend uses "Thành phố Thủ Đức"
    let district = filters.district || undefined;
    if (district === "TP. Thủ Đức") district = "Thủ Đức";

    return {
      search: filters.keyword || undefined,
      province,
      district,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      minArea: filters.minArea,
      roomType: mapCategoryToRoomType(filters.category),
      rentalType: filters.category === "O_GHEP" ? "SHARED" : undefined,
      amenityIds,
      sortBy: mapSortBy(filters.sortBy),
      isVerified: filters.isVerifiedOnly ? true : undefined,
      page: currentPage,
      limit: pageSize,
    };
  }, [filters, amenities, currentPage]);

  // Call the search API
  const { data, isLoading, isFetching, error } = useSearchListingsQuery(apiParams);

  // Lỗi 400 do điều kiện lọc không hợp lệ (ví dụ giá tối thiểu lớn hơn giá tối đa):
  // hiển thị đúng thông báo của máy chủ thay vì thông báo lỗi kết nối chung.
  const filterErrorMessage = (() => {
    const e = error as { status?: number; data?: { message?: string | string[] } } | undefined;
    if (!e || e.status !== 400) return null;
    const m = e.data?.message;
    return Array.isArray(m) ? m.join(" ") : m || null;
  })();

  const listings: RoomListing[] = data?.items || [];
  const totalResults = data?.meta.total || 0;
  const totalPages = data?.meta.totalPages || 1;

  // Xác định bài đăng đang chiếm giữ Top 1 Spotlight
  const firstSpotlightIndex = useMemo(() => {
    return listings.findIndex((item) => item.isSpotlight);
  }, [listings]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    filters.keyword,
    filters.province,
    filters.district,
    filters.category,
    filters.minPrice,
    filters.maxPrice,
    filters.minArea,
    filters.maxArea,
    filters.amenities,
    filters.sortBy,
    filters.isVerifiedOnly,
  ]);

  const handleReset = () => {
    setFilters({
      keyword: "",
      province: "",
      district: "",
      category: "ALL",
      minPrice: undefined,
      maxPrice: undefined,
      minArea: undefined,
      maxArea: undefined,
      amenities: [],
      isVerifiedOnly: false,
      sortBy: "NEWEST",
    });
    setCurrentPage(1);
  };

  return (
    <div className="page-container py-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
        <Link href="/" className="hover:text-[#e03c31]">Trang chủ</Link>
        <span>/</span>
        <span className="text-slate-900 font-bold">Cho thuê phòng trọ</span>
        {filters.province && (
          <>
            <span>/</span>
            <span className="text-slate-900 font-bold">{filters.province}</span>
          </>
        )}
      </div>

      {/* Filter Component */}
      <ListingFilters
        filters={filters}
        onFilterChange={setFilters}
        onReset={handleReset}
        totalResults={totalResults}
      />

      {/* Cách hệ thống hiểu câu tìm kiếm tự do, để người dùng thấy ngay nếu bị hiểu sai */}
      {data?.interpretation && filters.keyword && (
        <div className="flex flex-wrap items-center gap-1.5 mb-4 text-xs" aria-live="polite">
          <span className="text-slate-500">
            {data.interpretation.matchedByTitle ? "Không có tin khớp các điều kiện:" : "Trọ Mate hiểu bạn đang tìm:"}
          </span>
          {data.interpretation.chips.map((chip) => (
            <span
              key={`${chip.kind}-${chip.label}`}
              className={`inline-flex items-center rounded-full border px-2.5 py-1 font-medium ${
                data.interpretation?.matchedByTitle
                  ? "border-slate-200 bg-slate-50 text-slate-400 line-through"
                  : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              {chip.label}
            </span>
          ))}
          {data.interpretation.matchedByTitle && (
            <span className="text-slate-500">nên đang hiển thị tin có tiêu đề trùng với câu bạn gõ.</span>
          )}
        </div>
      )}

      {/* Result Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {filters.province ? `Cho thuê phòng trọ tại ${filters.province}` : "Cho thuê phòng trọ trên toàn quốc"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Hiện có <strong className="text-slate-900 font-bold">{totalResults}</strong> phòng trọ phù hợp với tiêu chí của bạn
            {isFetching && !isLoading && (
              <span className="inline-flex items-center gap-1 ml-2 text-blue-600">
                <Loader2 className="w-3 h-3 animate-spin" /> Đang cập nhật...
              </span>
            )}
          </p>
        </div>

        {/* View mode & Sorting */}
        <div className="flex items-center gap-3">
          <Link
            href="/ban-do"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span><span className="max-sm:hidden">Tìm trên </span>Bản đồ</span>
          </Link>

          <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg">
            <button
              onClick={() => setLayout("grid")}
              className={`p-1.5 rounded-md transition-colors ${layout === "grid" ? "bg-slate-100 text-slate-900" : "text-slate-400 hover:text-slate-700"
                }`}
              title="Dạng lưới"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayout("list")}
              className={`p-1.5 rounded-md transition-colors ${layout === "list" ? "bg-slate-100 text-slate-900" : "text-slate-400 hover:text-slate-700"
                }`}
              title="Dạng danh sách"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <CustomDropdown
            value={filters.sortBy || "NEWEST"}
            options={[
              { label: "Mới nhất", value: "NEWEST" },
              { label: "Giá: Thấp đến cao", value: "PRICE_ASC" },
              { label: "Giá: Cao đến thấp", value: "PRICE_DESC" },
              { label: "Diện tích: Nhỏ đến lớn", value: "AREA_ASC" },
              { label: "Diện tích: Lớn đến nhỏ", value: "AREA_DESC" },
            ]}
            onChange={(val) => setFilters({ ...filters, sortBy: val as FilterCriteria["sortBy"] })}
            variant="filter-white"
            className="min-w-[170px] max-sm:min-w-0 max-sm:flex-1"
            popoverClassName="max-sm:left-auto max-sm:right-0"
          />
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="p-12 text-center space-y-3">
          <div className="flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#e03c31]" />
          </div>
          <p className="text-sm text-slate-500">Đang tải danh sách phòng trọ từ hệ thống...</p>
        </div>
      ) : error && filterErrorMessage ? (
        <div className="p-12 text-center bg-white rounded-xl border border-amber-200 my-6 space-y-3">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base text-slate-800">Điều kiện lọc không hợp lệ</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">{filterErrorMessage}</p>
          <button
            onClick={handleReset}
            className="bg-[#e03c31] hover:bg-[#c82b21] text-white px-5 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : error ? (
        <div className="p-12 text-center bg-white rounded-xl border border-red-200 my-6 space-y-3">
          <div className="w-12 h-12 bg-red-50 text-[#e03c31] rounded-full flex items-center justify-center mx-auto">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base text-slate-800">Không thể tải dữ liệu</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Vui lòng kiểm tra kết nối mạng hoặc thử lại sau. Nếu lỗi tiếp tục, hãy liên hệ hỗ trợ.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="bg-[#e03c31] hover:bg-[#c82b21] text-white px-5 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
          >
            Thử lại
          </button>
        </div>
      ) : listings.length === 0 ? (
        /* Empty State */
        <div className="p-12 text-center bg-white rounded-xl border border-slate-200 my-6 space-y-3">
          <div className="w-12 h-12 bg-red-50 text-[#e03c31] rounded-full flex items-center justify-center mx-auto">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base text-slate-800">Không tìm thấy phòng trọ nào phù hợp</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Hãy thử nới lỏng khoảng giá, thay đổi khu vực hoặc đặt lại bộ lọc để xem nhiều kết quả hơn.
          </p>
          <button
            onClick={handleReset}
            className="bg-[#e03c31] hover:bg-[#c82b21] text-white px-5 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <>
          {/* Listings Grid / List */}
          <div
            className={
              layout === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5"
                : "space-y-3.5"
            }
          >
            {listings.map((item, index) => (
              <ListingCard
                key={item.id}
                listing={item}
                layout={layout}
                isTop1Spotlight={Boolean(item.isSpotlight && index === firstSpotlightIndex)}
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Page numbers */}
              {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 7) {
                  pageNum = i + 1;
                } else if (currentPage <= 4) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 3) {
                  pageNum = totalPages - 6 + i;
                } else {
                  pageNum = currentPage - 3 + i;
                }

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-9 h-9 rounded-lg text-xs font-semibold transition-colors ${
                      currentPage === pageNum
                        ? "bg-[#e03c31] text-white shadow-xs"
                        : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <span className="text-xs text-slate-500 ml-2">
                Trang {currentPage} / {totalPages}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function SearchListingPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-slate-500">Đang tải danh sách phòng trọ...</div>}>
      <SearchContent />
    </Suspense>
  );
}
