"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { HeroSearch } from "@/components/home/HeroSearch";
import { FeaturedListings } from "@/components/home/FeaturedListings";
import { LocationSection } from "@/components/home/LocationSection";
import { useListings } from "@/context/ListingContext";
import HomePromoBanner from "@/components/home/HomePromoBanner";
import { BestChoiceSection } from "@/components/home/BestChoiceSection";
import { Sparkles, ArrowRight } from "lucide-react";

export default function HomePage() {
  const { listings, isLoading } = useListings();
  const [activeCategory, setActiveCategory] = useState("ALL");

  return (
    <div className="space-y-6">
      {/* 1. Hero Search Red Banner */}
      <HeroSearch onCategoryChange={setActiveCategory} />

      {/* 2. Khung Banner Quảng Cáo Luân Phiên (Tự động đổi slide 1-2s) */}
      <HomePromoBanner />

      {/* 3. Lựa chọn tốt nhất dành cho bạn (Top 1-5 Tin đăng phòng trọ phù hợp nhất) */}
      <BestChoiceSection listings={listings} />

      {/* 4. Featured Listings - filtered by hero tab */}
      <FeaturedListings listings={listings} isLoading={isLoading} activeCategory={activeCategory} />

      {/* 5. Banner Kêu gọi Chủ trọ - Nền phẳng sang trọng */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-4">
        <div className="rounded-xl bg-[#b91c1c] text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
          <div className="max-w-xl">
            <span className="inline-flex items-center bg-red-900/70 text-amber-300 text-xs font-semibold px-3 py-0.5 rounded-full mb-3 border border-amber-300/30">
              Dành cho Chủ nhà & Môi giới
            </span>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight mb-2">
              Bạn là Chủ nhà trọ? Đăng tin tiếp cận hàng triệu sinh viên & người đi làm
            </h3>
            <p className="text-red-100 text-xs sm:text-sm leading-relaxed mb-6">
              Sử dụng công cụ viết bài AI tự động, ghim vị trí bản đồ chính xác và nhận ngay voucher đăng tin miễn phí.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dang-tin"
                className="bg-white text-[#e03c31] hover:bg-slate-50 px-4 py-2 rounded-lg font-bold text-xs sm:text-sm transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                Đăng tin miễn phí ngay <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/bang-gia"
                className="bg-red-900/60 hover:bg-red-900 border border-red-400/30 text-white px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                Xem gói Hội viên VIP
              </Link>
            </div>
          </div>

          <div className="hidden md:flex shrink-0 items-center justify-center">
            <div className="w-44 h-44 rounded-2xl bg-white p-3.5 shadow-xl border border-white/30 flex items-center justify-center overflow-hidden">
              <div className="relative w-full h-full">
                <Image
                  src="/logo.jpg"
                  alt="Trọ Mate Logo"
                  fill
                  sizes="176px"
                  className="object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Locations Section */}
      <LocationSection />
    </div>
  );
}

