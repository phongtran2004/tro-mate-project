"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { RoomListing } from "@/types/listing";
import { ListingCard } from "@/components/listing/ListingCard";

interface FeaturedListingsProps {
  listings: RoomListing[];
  isLoading?: boolean;
  activeCategory?: string; // "ALL" | RoomCategory
}

const INITIAL_COUNT = 8;
const LOAD_MORE_COUNT = 4;

export function FeaturedListings({ listings, isLoading, activeCategory = "ALL" }: FeaturedListingsProps) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);

  // Reset visible count when category changes
  useEffect(() => {
    setVisibleCount(INITIAL_COUNT);
  }, [activeCategory]);

  const filteredListings = React.useMemo(() => {
    const list = activeCategory === "ALL"
      ? [...(listings || [])]
      : (listings || []).filter((item) => item.category === activeCategory);

    // Trọng số ưu tiên cấp bậc VIP từ cao xuống thấp
    const VIP_WEIGHTS: Record<string, number> = {
      VIP_DIAMOND: 4,
      VIP_GOLD: 3,
      VIP_SILVER: 2,
      NORMAL: 1,
    };

    // Áp dụng logic đẩy tin: Sắp xếp từ cao xuống thấp từ VIP Kim Cương, VIP Vàng, VIP Bạc...
    // Trong mỗi cấp bậc VIP, tin nào được ĐẨY TIN (Spotlight Boost) sẽ nhảy lên vị trí đầu tiên
    return [...list].sort((a, b) => {
      // 1. Phân cấp VIP từ cao xuống thấp
      const weightA = VIP_WEIGHTS[a.vipTier || "NORMAL"] || 1;
      const weightB = VIP_WEIGHTS[b.vipTier || "NORMAL"] || 1;
      if (weightA !== weightB) {
        return weightB - weightA;
      }

      // 2. Trong cùng cấp bậc VIP: Tin được đẩy tin (Spotlight) ưu tiên đứng đầu
      const aSpotlight = a.isSpotlight ? 1 : 0;
      const bSpotlight = b.isSpotlight ? 1 : 0;
      if (aSpotlight !== bSpotlight) {
        return bSpotlight - aSpotlight;
      }

      // 3. Ưu tiên bài có thời gian đẩy tin / làm mới / đăng tin mới nhất
      const timeA = new Date(a.lastRepostedAt || a.createdAt).getTime();
      const timeB = new Date(b.lastRepostedAt || b.createdAt).getTime();
      return timeB - timeA;
    });
  }, [listings, activeCategory]);

  const displayedListings = filteredListings.slice(0, visibleCount);
  const hasMore = visibleCount < filteredListings.length;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Phòng trọ phù hợp dành cho bạn
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          {activeCategory === "ALL"
            ? `Hiển thị ${filteredListings.length} tin đăng mới nhất được cập nhật liên tục và xác thực bởi Trọ Mate`
            : `Hiển thị ${filteredListings.length} tin đăng phù hợp`}
        </p>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-slate-200 rounded w-full" />
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="flex gap-2">
                  <div className="h-5 bg-red-100 rounded w-24" />
                  <div className="h-5 bg-slate-100 rounded w-16" />
                </div>
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Grid of Listings */}
          {displayedListings.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {displayedListings.map((listing) => (
                <ListingCard key={listing.id} listing={listing} layout="grid" />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-sm text-slate-500">
              <p className="font-semibold text-slate-700 mb-1">Chưa có tin đăng nào</p>
              <p>Hiện chưa có phòng trọ thuộc loại này. Hãy thử chọn loại phòng khác.</p>
            </div>
          )}

          {/* Load More Button */}
          {hasMore && (
            <div className="flex justify-center mt-8">
              <button
                onClick={() => setVisibleCount((prev) => prev + LOAD_MORE_COUNT)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors shadow-xs cursor-pointer"
              >
                <span>Mở rộng thêm phòng trọ</span>
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
