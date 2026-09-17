"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles, ArrowRight } from "lucide-react";

interface DashboardSlide {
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

const DASHBOARD_SERVICES: DashboardSlide[] = [
  {
    id: 1,
    badge: "GÓI HỘI VIÊN TIẾT KIỆM • GIẢM ĐẾN 35%",
    badgeColor: "bg-amber-300 text-slate-900",
    title: "Tăng 5x Lượt Xem Với Gói Đẩy Tin VIP & Ghim Tin Trang Chủ",
    subtitle: "Tin đăng luôn dẫn đầu danh sách tìm kiếm, tiếp cận hơn 50.000+ sinh viên & người đi làm, lấp phòng nhanh chóng.",
    ctaText: "Xem gói VIP & Dịch vụ",
    link: "/quan-ly/goi-dich-vu",
    image: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
    bgGradient: "from-amber-950/90 via-amber-900/85 to-transparent",
  },
  {
    id: 2,
    badge: "CÔNG NGHỆ ĐẶC QUYỀN • AI TRỌ MATE",
    badgeColor: "bg-emerald-400 text-slate-950",
    title: "Viết Bài Tự Động Chuẩn SEO & Đề Xuất Giá Thuê Bằng AI",
    subtitle: "Chỉ cần nhập vài thông tin cơ bản, AI tự tạo tiêu đề cuốn hút, mô tả chi tiết và tối ưu hóa thứ hạng hiển thị.",
    ctaText: "Trải nghiệm tạo tin AI",
    link: "/dang-tin",
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    bgGradient: "from-emerald-950/90 via-emerald-900/85 to-transparent",
  },
  {
    id: 3,
    badge: "QUẢN LÝ DÃY TRỌ & PHÒNG THỰC TẾ",
    badgeColor: "bg-cyan-300 text-slate-950",
    title: "Theo Dõi Khách Hẹn Xem Phòng & Tự Động Hóa Hóa Đơn",
    subtitle: "Số hóa quy trình chốt số điện nước, quản lý trạng thái khách tiềm năng và xuất phiếu thanh toán minh bạch.",
    ctaText: "Khám phá danh sách khách",
    link: "/quan-ly/khach-hang",
    image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80",
    bgGradient: "from-blue-950/90 via-blue-900/85 to-transparent",
  },
];

export default function DashboardPromoBanner() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % DASHBOARD_SERVICES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + DASHBOARD_SERVICES.length) % DASHBOARD_SERVICES.length);
  }, []);

  useEffect(() => {
    if (isHovered) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 2000);

    return () => clearInterval(timer);
  }, [isHovered, nextSlide]);

  return (
    <div
      className="relative w-full h-40 sm:h-48 md:h-52 rounded-xl overflow-hidden shadow-xs border border-slate-200/80 group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {DASHBOARD_SERVICES.map((slide, index) => {
        const isActive = index === currentSlide;
        return (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
              isActive ? "opacity-100 z-10 pointer-events-auto" : "opacity-0 z-0 pointer-events-none"
            }`}
          >
            {/* Ảnh nền */}
            <Image
              src={slide.image}
              alt={slide.title}
              fill
              priority={index === 0}
              sizes="(max-width: 1200px) 100vw, 1000px"
              className="object-cover object-center"
            />

            {/* Lớp gradient tương phản */}
            <div className={`absolute inset-0 bg-gradient-to-r ${slide.bgGradient}`} />

            {/* Nội dung dịch vụ */}
            <div className="relative z-10 h-full flex flex-col justify-center px-6 sm:px-8 md:px-10 max-w-2xl text-white">
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 text-[9px] sm:text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide mb-2 shadow-xs ${slide.badgeColor}`}
                >
                  <Sparkles className="w-2.5 h-2.5 shrink-0" />
                  {slide.badge}
                </span>
              </div>

              <h2 className="text-base sm:text-lg md:text-xl font-extrabold tracking-tight leading-snug line-clamp-1">
                {slide.title}
              </h2>

              <p className="text-xs text-slate-100/90 mt-1 line-clamp-2 max-w-xl font-medium leading-relaxed">
                {slide.subtitle}
              </p>

              <div className="mt-3">
                <Link
                  href={slide.link}
                  className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-950 px-3.5 py-1.5 rounded-lg font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <span>{slide.ctaText}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        );
      })}

      {/* Điều hướng Trước / Sau */}
      <button
        onClick={prevSlide}
        aria-label="Dịch vụ trước"
        className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 cursor-pointer backdrop-blur-xs"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        onClick={nextSlide}
        aria-label="Dịch vụ kế tiếp"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 cursor-pointer backdrop-blur-xs"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Chấm chỉ số chuyển slide */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
        {DASHBOARD_SERVICES.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setCurrentSlide(idx)}
            aria-label={`Chuyển dịch vụ ${idx + 1}`}
            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
              idx === currentSlide ? "w-5 bg-white shadow-xs" : "w-1.5 bg-white/50 hover:bg-white/80"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
