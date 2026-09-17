"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles, ArrowRight } from "lucide-react";

interface BannerSlide {
  id: number;
  badge: string;
  badgeColor: string;
  title: string;
  subtitle: string;
  ctaText: string;
  link: string;
  image: string;
  bgGradient: string;
}

const BANNER_SLIDES: BannerSlide[] = [
  {
    id: 1,
    badge: "ƯU ĐÃI THÀNH VIÊN MỚI • 2026",
    badgeColor: "bg-amber-300 text-slate-900",
    title: "Tặng 100.000đ Vào Ví & Miễn Phí 3 Tin Đăng VIP",
    subtitle: "Dành riêng cho Chủ trọ & Người đăng tin khi xác thực tài khoản lần đầu trên hệ thống Trọ Mate.",
    ctaText: "Nhận ưu đãi ngay",
    link: "/bang-gia",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1400&q=80",
    bgGradient: "from-red-950/90 via-red-900/80 to-transparent",
  },
  {
    id: 2,
    badge: "CAM KẾT MINH BẠCH 100%",
    badgeColor: "bg-emerald-400 text-slate-950",
    title: "Phòng Trọ Xác Thực Tọa Độ & Hình Ảnh Thực Tế",
    subtitle: "Rà soát 4 lớp, bảo vệ người thuê khỏi rủi ro lừa cọc. 100% tin đăng hiển thị vị trí chuẩn xác.",
    ctaText: "Khám phá phòng ngay",
    link: "/phong-tro",
    image: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80",
    bgGradient: "from-slate-950/90 via-slate-900/80 to-transparent",
  },
  {
    id: 3,
    badge: "XU HƯỚNG SỐNG HIỆN ĐẠI",
    badgeColor: "bg-cyan-300 text-slate-950",
    title: "KTX & Sleepbox Cao Cấp Chỉ Từ 1.200.000đ/Tháng",
    subtitle: "Full nội thất, điều hòa 24/7, bếp riêng và bao trọn gói chi phí dịch vụ cho sinh viên & người đi làm.",
    ctaText: "Xem danh sách Sleepbox",
    link: "/phong-tro?category=KTX",
    image: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=1400&q=80",
    bgGradient: "from-indigo-950/90 via-indigo-900/80 to-transparent",
  },
];

export default function HomePromoBanner() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % BANNER_SLIDES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + BANNER_SLIDES.length) % BANNER_SLIDES.length);
  }, []);

  // Tự động chuyển banner sau mỗi 2 giây (1-2s như yêu cầu)
  useEffect(() => {
    if (isHovered) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 2000);

    return () => clearInterval(timer);
  }, [isHovered, nextSlide]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4">
      {/* Khung duy nhất của Banner Quảng Cáo */}
      <div
        className="relative w-full h-44 sm:h-52 md:h-60 lg:h-64 rounded-2xl overflow-hidden shadow-sm border border-slate-200/80 group"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Slides */}
        {BANNER_SLIDES.map((slide, index) => {
          const isActive = index === currentSlide;
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                isActive ? "opacity-100 z-10 pointer-events-auto" : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              {/* Ảnh nền của banner quảng cáo */}
              <Image
                src={slide.image}
                alt={slide.title}
                fill
                priority={index === 0}
                sizes="(max-width: 1280px) 100vw, 1280px"
                className="object-cover object-center"
              />

              {/* Lớp phủ dải màu bóng bẩy tạo độ tương phản cao cho chữ */}
              <div className={`absolute inset-0 bg-gradient-to-r ${slide.bgGradient}`} />

              {/* Nội dung trên banner */}
              <div className="relative z-10 h-full flex flex-col justify-center px-6 sm:px-10 md:px-14 max-w-2xl text-white">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[9px] sm:text-[10.5px] font-bold px-3 py-1 rounded-full uppercase tracking-wider mb-2 sm:mb-3 shadow-xs ${slide.badgeColor}`}
                  >
                    <Sparkles className="w-2.5 h-2.5 shrink-0" />
                    {slide.badge}
                  </span>
                </div>

                <h2 className="text-base sm:text-xl md:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight line-clamp-2">
                  {slide.title}
                </h2>

                <p className="text-xs sm:text-sm text-slate-100/90 mt-1.5 sm:mt-2 line-clamp-2 max-w-lg font-medium leading-relaxed">
                  {slide.subtitle}
                </p>

                <div className="mt-3 sm:mt-4">
                  <Link
                    href={slide.link}
                    className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-950 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-lg font-bold text-xs sm:text-sm shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    <span>{slide.ctaText}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}

        {/* Nút điều hướng trước / sau (hiển thị khi hover vào khung banner) */}
        <button
          onClick={prevSlide}
          aria-label="Banner trước"
          className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 cursor-pointer backdrop-blur-xs"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={nextSlide}
          aria-label="Banner kế tiếp"
          className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 cursor-pointer backdrop-blur-xs"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Các chấm chuyển banner (Indicators) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
          {BANNER_SLIDES.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Chuyển tới slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                idx === currentSlide ? "w-6 bg-white shadow-xs" : "w-2 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
