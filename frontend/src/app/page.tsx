"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { HeroSearch } from "@/components/home/HeroSearch";
import { FeaturedListings } from "@/components/home/FeaturedListings";
import { LocationSection } from "@/components/home/LocationSection";
import { useListings } from "@/context/ListingContext";
import { Sparkles, ShieldCheck, Zap, Bot, ArrowRight, Building, Award, CheckCircle } from "lucide-react";

export default function HomePage() {
  const { listings, isLoading } = useListings();
  const [activeCategory, setActiveCategory] = useState("ALL");

  return (
    <div className="space-y-6">
      {/* 1. Hero Search Red Banner */}
      <HeroSearch onCategoryChange={setActiveCategory} />

      {/* 2. AI & Value Highlights Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-start gap-3.5 hover:border-red-300 transition-colors">
            <div className="w-10 h-10 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 mb-0.5">Trợ lý AI Trọ Mate</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Tư vấn giá phòng, tính khoảng cách trường ĐH & gợi ý phòng trọ tối ưu theo ngân sách.
              </p>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-start gap-3.5 hover:border-emerald-300 transition-colors">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 mb-0.5">Tin đăng Xác thực 100%</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Hình ảnh thực tế, định vị vị trí chuẩn xác, loại bỏ hoàn toàn tin ảo và rủi ro lừa đảo.
              </p>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-start gap-3.5 hover:border-blue-300 transition-colors">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center shrink-0">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 mb-0.5">Quản lý Dãy trọ cho Chủ nhà</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Hệ thống quản lý khách hàng tiềm năng, sơ đồ phòng thực tế & tự động hóa hóa đơn dịch vụ.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Listings - filtered by hero tab */}
      <FeaturedListings listings={listings} isLoading={isLoading} activeCategory={activeCategory} />

      {/* 4. Banner Kêu gọi Chủ trọ - Nền phẳng sang trọng */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-4">
        <div className="rounded-xl bg-[#b91c1c] text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 bg-red-900/70 text-amber-300 text-xs font-semibold px-3 py-0.5 rounded-full mb-3 border border-amber-300/30">
              <Sparkles className="w-3.5 h-3.5" /> Dành cho Chủ nhà & Môi giới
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
                className="bg-white text-[#e03c31] hover:bg-slate-50 px-4 py-2 rounded-lg font-bold text-xs sm:text-sm transition-colors flex items-center gap-1.5 shadow-xs"
              >
                Đăng tin miễn phí ngay <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/bang-gia"
                className="bg-red-900/60 hover:bg-red-900 border border-red-400/30 text-white px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-colors"
              >
                Xem gói Hội viên VIP
              </Link>
            </div>
          </div>

          <div className="hidden md:block shrink-0">
            <div className="w-40 h-40 rounded-xl bg-red-900/50 p-4 border border-red-400/20 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-bold text-amber-300">#1</span>
              <span className="font-bold text-xs mt-1">Trọ Mate</span>
              <span className="text-[10px] text-red-100 mt-1">Hơn 50.000+ lượt kết nối thành công</span>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Locations Section */}
      <LocationSection />
    </div>
  );
}

