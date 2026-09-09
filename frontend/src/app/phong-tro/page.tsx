"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ListingFilters } from "@/components/listing/ListingFilters";
import { ListingCard } from "@/components/listing/ListingCard";
import { useListings } from "@/context/ListingContext";
import { FilterCriteria } from "@/types/filter";
import { RoomCategory } from "@/types/listing";
import { LayoutGrid, List, MapPin, SlidersHorizontal } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";

function SearchContent() {
  const searchParams = useSearchParams();
  const { listings } = useListings();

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
  }, [searchParams]);

  // Apply filters
  const filteredListings = listings.filter((item) => {
    if (filters.keyword) {
      const q = filters.keyword.toLowerCase();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchAddress = item.location.fullAddress.toLowerCase().includes(q);
      const matchLandmark = item.location.nearbyLandmarks?.some((l) => l.toLowerCase().includes(q));
      if (!matchTitle && !matchAddress && !matchLandmark) return false;
    }

    if (filters.province && item.location.province !== filters.province) return false;
    if (filters.district && item.location.district !== filters.district) return false;
    if (filters.category && filters.category !== "ALL" && item.category !== filters.category) return false;

    if (filters.minPrice !== undefined && item.price.monthly < filters.minPrice) return false;
    if (filters.maxPrice !== undefined && item.price.monthly > filters.maxPrice) return false;

    if (filters.minArea !== undefined && item.area < filters.minArea) return false;
    if (filters.maxArea !== undefined && item.area > filters.maxArea) return false;

    if (filters.isVerifiedOnly && !item.isVerified) return false;

    if (filters.amenities && filters.amenities.length > 0) {
      const hasAll = filters.amenities.every((a) => item.amenities.includes(a));
      if (!hasAll) return false;
    }

    return true;
  });

  // Sort
  filteredListings.sort((a, b) => {
    if (filters.sortBy === "PRICE_ASC") return a.price.monthly - b.price.monthly;
    if (filters.sortBy === "PRICE_DESC") return b.price.monthly - a.price.monthly;
    if (filters.sortBy === "AREA_ASC") return a.area - b.area;
    if (filters.sortBy === "AREA_DESC") return b.area - a.area;
    if (filters.sortBy === "MOST_VIEWED") return b.performance.views - a.performance.views;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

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
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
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
        totalResults={filteredListings.length}
      />

      {/* Result Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {filters.province ? `Cho thuê phòng trọ tại ${filters.province}` : "Cho thuê phòng trọ trên toàn quốc"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Hiện có <strong className="text-slate-900 font-bold">{filteredListings.length}</strong> phòng trọ phù hợp với tiêu chí của bạn
          </p>
        </div>

        {/* View mode & Sorting */}
        <div className="flex items-center gap-3">
          <Link
            href="/ban-do"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            <MapPin className="w-3.5 h-3.5" /> Xem trên Bản đồ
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
              { label: "Lượt xem nhiều nhất", value: "MOST_VIEWED" },
            ]}
            onChange={(val) => setFilters({ ...filters, sortBy: val as any })}
            variant="filter-white"
            className="min-w-[170px]"
          />
        </div>
      </div>

      {/* Listings Grid / List */}
      {filteredListings.length === 0 ? (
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
        <div
          className={
            layout === "grid"
              ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5"
              : "space-y-3.5"
          }
        >
          {filteredListings.map((item) => (
            <ListingCard key={item.id} listing={item} layout={layout} />
          ))}
        </div>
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

