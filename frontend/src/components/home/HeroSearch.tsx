"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, MapPin, DollarSign, Home, Sparkles, Building, ArrowRight } from "lucide-react";
import { CATEGORIES_CONFIG, PRICE_RANGES, PROVINCES } from "@/lib/constants";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";

const TYPEWRITER_PHRASES = [
  "TRỌ MATE - TRỌ CHẤT SỐNG CHẤT",
  "TÌM PHÒNG NHANH - AN TÂM SỐNG TỐT",
  "HÀNG NGÀN PHÒNG TRỌ XÁC THỰC",
];

export function HeroSearch() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [keyword, setKeyword] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [priceRange, setPriceRange] = useState("");

  // Typewriter effect states
  const [currentPhraseIdx, setCurrentPhraseIdx] = useState(0);
  const [currentText, setCurrentText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fullText = TYPEWRITER_PHRASES[currentPhraseIdx];
    const typingSpeed = isDeleting ? 40 : 80;

    const timer = setTimeout(() => {
      if (!isDeleting && currentText === fullText) {
        // Pause at the end of typing
        setTimeout(() => setIsDeleting(true), 2000);
      } else if (isDeleting && currentText === "") {
        setIsDeleting(false);
        setCurrentPhraseIdx((prev) => (prev + 1) % TYPEWRITER_PHRASES.length);
      } else {
        setCurrentText(
          isDeleting
            ? fullText.substring(0, currentText.length - 1)
            : fullText.substring(0, currentText.length + 1)
        );
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [currentText, isDeleting, currentPhraseIdx]);

  const currentProv = PROVINCES.find((p) => p.name === selectedProvince);
  const districts = currentProv ? currentProv.districts : [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword) params.set("keyword", keyword);
    if (selectedProvince) params.set("province", selectedProvince);
    if (selectedDistrict) params.set("district", selectedDistrict);
    if (activeTab !== "ALL") params.set("category", activeTab);
    if (priceRange) {
      const [min, max] = priceRange.split("-");
      if (min && min !== "0") params.set("minPrice", min);
      if (max && max !== "999999999") params.set("maxPrice", max);
    }
    router.push(`/phong-tro?${params.toString()}`);
  };

  return (
    <div className="relative z-20 text-white py-12 md:py-16 px-4 sm:px-6 lg:px-8">
      {/* Background Image with Rich Urban City Skyline (Overflow isolated to background layer) */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <Image
          src="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=2000&q=80"
          alt="Bất động sản thành phố"
          fill
          priority
          className="object-cover object-center scale-105 transition-transform duration-1000"
        />
        {/* Layered Rich Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#881337]/90 via-[#991b1b]/85 to-[#7f1d1d]/95" />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto">
        {/* Slogan with Typewriter Effect */}
        <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-8">
          <span className="inline-flex items-center gap-1.5 bg-red-950/60 text-red-100 text-xs font-semibold px-3 py-1 rounded-full mb-3 border border-red-400/30 shadow-xs backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Nền tảng Tìm Kiếm & Quản Lý Phòng Trọ Hàng Đầu
          </span>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight mb-2 text-white min-h-[44px] flex items-center justify-center">
            <span>{currentText}</span>
            <span className="inline-block w-1 h-7 md:h-9 bg-amber-400 ml-1 animate-pulse" />
          </h1>

          <p className="text-xs sm:text-sm md:text-base text-red-100 font-medium drop-shadow-xs">
            Tìm phòng trọ ưng ý, Nhanh chóng & An toàn
          </p>
        </div>

        {/* Search Card - Batdongsan Dark Glass / Solid Dark Style */}
        <div className="relative z-30 bg-black/40 backdrop-blur-xs rounded-xl shadow-2xl p-4 sm:p-5 border border-white/20">
          {/* Category Tabs */}
          <div className="flex items-center gap-2 border-b border-white/15 pb-3 mb-4 overflow-x-auto text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setActiveTab("ALL");
                const params = new URLSearchParams();
                if (selectedProvince) params.set("province", selectedProvince);
                if (selectedDistrict) params.set("district", selectedDistrict);
                router.push(`/phong-tro?${params.toString()}`);
              }}
              className={`pb-2 px-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${activeTab === "ALL"
                ? "border-[#e03c31] text-white font-bold"
                : "border-transparent text-white/70 hover:text-white"
                }`}
            >
              Tất cả loại phòng
            </button>
            {CATEGORIES_CONFIG.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveTab(cat.id);
                  const params = new URLSearchParams();
                  params.set("category", cat.id);
                  if (selectedProvince) params.set("province", selectedProvince);
                  if (selectedDistrict) params.set("district", selectedDistrict);
                  router.push(`/phong-tro?${params.toString()}`);
                }}
                className={`pb-2 px-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${activeTab === cat.id
                  ? "border-[#e03c31] text-white font-bold"
                  : "border-transparent text-white/70 hover:text-white"
                  }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Search form controls */}
          <form onSubmit={handleSearch} className="space-y-3">
            {/* Main Search Input Bar */}
            <div className="relative bg-white rounded-lg p-1.5 flex items-center shadow-xs">
              <Search className="w-4 h-4 text-slate-400 ml-2.5 shrink-0" />
              <input
                type="text"
                placeholder="Nhập tên trường ĐH (VD: Bách Khoa, IUH, HUIT), tên đường hoặc khu vực..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none bg-transparent"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="bg-[#e03c31] hover:bg-[#c82b21] text-white px-5 sm:px-7 py-2 rounded-lg font-bold text-xs sm:text-sm shrink-0 flex items-center gap-1.5 shadow-xs"
              >
                <Search className="w-3.5 h-3.5" /> Tìm kiếm
              </Button>
            </div>

            {/* Filter Dropdowns Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              {/* Province selector */}
              <CustomDropdown
                label="Tỉnh / Thành phố"
                value={selectedProvince}
                options={[
                  { label: "Toàn quốc", value: "" },
                  ...PROVINCES.map((p) => ({ label: p.name, value: p.name })),
                ]}
                onChange={(val) => {
                  setSelectedProvince(val);
                  setSelectedDistrict("");
                }}
                placeholder="Toàn quốc"
                variant="hero-dark"
              />

              {/* District selector */}
              <CustomDropdown
                label="Quận / Huyện"
                value={selectedDistrict}
                options={[
                  { label: "Tất cả Quận / Huyện", value: "" },
                  ...districts.map((d) => ({ label: d, value: d })),
                ]}
                onChange={(val) => setSelectedDistrict(val)}
                placeholder="Tất cả Quận / Huyện"
                variant="hero-dark"
                disabled={!selectedProvince}
              />

              {/* Price selector */}
              <CustomDropdown
                label="Mức giá thuê"
                value={priceRange}
                options={PRICE_RANGES.map((r) => ({
                  label: r.label,
                  value: r.min !== undefined || r.max !== undefined ? `${r.min || 0}-${r.max || 999999999}` : "",
                }))}
                onChange={(val) => setPriceRange(val)}
                placeholder="Tất cả mức giá"
                variant="hero-dark"
              />
            </div>
          </form>

          {/* Quick Suggestions Tags */}
          <div className="mt-3.5 pt-3 border-t border-white/10 flex flex-wrap items-center gap-1.5 text-xs text-white/80">
            <span className="font-semibold text-white">Gợi ý phổ biến:</span>
            {[
              "Gần ĐH Bách Khoa",
              "Gần ĐH Công Nghiệp IUH",
              "Studio Quận 1 ban công",
              "KTX Sleepbox giá rẻ",
              "Trọ Tân Phú gác lửng",
            ].map((tag, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setKeyword(tag);
                  router.push(`/phong-tro?keyword=${encodeURIComponent(tag)}`);
                }}
                className="text-[11px] bg-white/15 hover:bg-white/25 text-white px-2.5 py-0.5 rounded-md transition-colors cursor-pointer border border-white/10"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

