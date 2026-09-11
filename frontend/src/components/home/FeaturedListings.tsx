"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Loader2 } from "lucide-react";
import { RoomListing } from "@/types/listing";
import { ListingCard } from "@/components/listing/ListingCard";

interface FeaturedListingsProps {
  listings: RoomListing[];
  isLoading?: boolean;
}

export function FeaturedListings({ listings, isLoading }: FeaturedListingsProps) {
  const [tab, setTab] = useState<"NEWEST" | "STUDENT" | "STUDIO">("NEWEST");
  const [visibleCount, setVisibleCount] = useState(8);

  const filteredListings = listings.filter((item) => {
    if (tab === "STUDENT") return item.price.monthly <= 3000000;
    if (tab === "STUDIO") return item.category === "CAN_HO_MINI";
    return true; // NEWEST
  });

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header section matching Batdongsan */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Bất động sản phòng trọ dành cho bạn
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Tin đăng mới nhất được cập nhật liên tục và xác thực bởi Trọ Mate
          </p>
        </div>

        {/* Tab filters */}
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
          <button
            onClick={() => setTab("NEWEST")}
            className={`pb-1 transition-colors ${tab === "NEWEST" ? "text-slate-900 border-b-2 border-slate-900 font-bold" : "hover:text-slate-900"
              }`}
          >
            Tin mới nhất
          </button>
          <span className="text-slate-300">|</span>
          <button
            onClick={() => setTab("STUDENT")}
            className={`pb-1 transition-colors ${tab === "STUDENT" ? "text-slate-900 border-b-2 border-slate-900 font-bold" : "hover:text-slate-900"
              }`}
          >
            Giá sinh viên &lt; 3 triệu
          </button>
          <span className="text-slate-300">|</span>
          <button
            onClick={() => setTab("STUDIO")}
            className={`pb-1 transition-colors ${tab === "STUDIO" ? "text-slate-900 border-b-2 border-slate-900 font-bold" : "hover:text-slate-900"
              }`}
          >
            Căn hộ Studio & Mini
          </button>
        </div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filteredListings.slice(0, visibleCount).map((listing) => (
              <ListingCard key={listing.id} listing={listing} layout="grid" />
            ))}
          </div>

          {/* Empty state for filtered tabs */}
          {filteredListings.length === 0 && (
            <div className="text-center py-8 text-sm text-slate-500">
              Không có phòng trọ phù hợp. Hãy thử tab khác.
            </div>
          )}

          {/* Expand More Button matching mockup "Mở rộng" */}
          {visibleCount < filteredListings.length && (
            <div className="flex justify-center mt-8">
              <button
                onClick={() => setVisibleCount((prev) => prev + 4)}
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
