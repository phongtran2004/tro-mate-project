"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Search,
  Filter,
  X,
  CheckCircle2,
  SlidersHorizontal,
  MapPin,
  List,
  ArrowLeft,
  ChevronDown
} from "lucide-react";
import { useListings } from "@/context/ListingContext";
import { RoomListing } from "@/types/listing";
import { MapView } from "@/components/map/MapView";
import { ListingCard } from "@/components/listing/ListingCard";
import { PRICE_RANGES, CATEGORIES_CONFIG, PROVINCES } from "@/lib/constants";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";

export default function MapSearchPage() {
  const { listings } = useListings();
  const [selectedListing, setSelectedListing] = useState<RoomListing | null>(null);
  const [keyword, setKeyword] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("");
  const [isVerifiedOnly, setIsVerifiedOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [priceRange, setPriceRange] = useState("");

  const filteredListings = listings.filter((item) => {
    if (keyword) {
      const q = keyword.toLowerCase();
      if (!item.title.toLowerCase().includes(q) && !item.location.fullAddress.toLowerCase().includes(q)) {
        return false;
      }
    }
    if (selectedProvince && item.location.province !== selectedProvince) return false;
    if (isVerifiedOnly && !item.isVerified) return false;
    if (selectedCategory !== "ALL" && item.category !== selectedCategory) return false;
    if (priceRange) {
      const [min, max] = priceRange.split("-").map(Number);
      if (min && item.price.monthly < min) return false;
      if (max && max !== 999999999 && item.price.monthly > max) return false;
    }
    return true;
  });

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Filter Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0 z-20 overflow-x-auto shadow-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[300px] max-w-2xl">
          {/* Keyword Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Nhập tên trường ĐH, khu vực, tên đường..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 text-xs rounded-lg border border-slate-300 focus:border-[#e03c31] outline-none"
            />
          </div>

          {/* Tỉnh thành */}
          <CustomDropdown
            value={selectedProvince}
            options={[
              { label: "Tất cả Tỉnh/TP", value: "" },
              ...PROVINCES.map((p) => ({ label: p.name, value: p.name })),
            ]}
            onChange={(val) => setSelectedProvince(val)}
            variant="filter-white"
            className="w-36 shrink-0"
          />

          {/* Category Dropdown */}
          <CustomDropdown
            value={selectedCategory}
            options={[
              { label: "Tất cả loại phòng", value: "ALL" },
              ...CATEGORIES_CONFIG.map((cat) => ({ label: cat.name, value: cat.id })),
            ]}
            onChange={(val) => setSelectedCategory(val)}
            variant="filter-white"
            className="w-36 shrink-0"
          />

          {/* Khoảng giá */}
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
            className="w-36 shrink-0"
          />

          {/* Verified Switch */}
          <div className="hidden md:flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-300 shrink-0">
            <ToggleSwitch
              size="sm"
              checked={isVerifiedOnly}
              onChange={setIsVerifiedOnly}
              label="Tin xác thực"
            />
          </div>
        </div>

        {/* Close Map button */}
        <Link
          href="/phong-tro"
          className="inline-flex items-center gap-1.5 bg-[#00897b] hover:bg-[#00796b] text-white px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 shadow-xs"
        >
          <X className="w-4 h-4" />
          <span>Đóng bản đồ</span>
        </Link>
      </div>

      {/* Split View Content */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* Left Side: Listings List panel */}
        <div className="w-full md:w-[460px] lg:w-[500px] h-1/2 md:h-full bg-white border-r border-slate-200 overflow-y-auto p-4 shrink-0 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Cho thuê phòng trọ trên bản đồ
                </p>
                <p className="text-[11px] text-slate-500">
                  Hiện có <strong>{filteredListings.length}</strong> phòng trọ trong khung nhìn
                </p>
              </div>

              <CustomDropdown
                value="DEFAULT"
                options={[
                  { label: "Mặc định", value: "DEFAULT" },
                  { label: "Giá tăng dần", value: "PRICE_ASC" },
                  { label: "Giá giảm dần", value: "PRICE_DESC" },
                ]}
                onChange={() => {}}
                variant="filter-white"
                className="w-32"
              />
            </div>

            {/* List of cards */}
            <div className="space-y-3">
              {filteredListings.map((item) => {
                const isSelected = selectedListing?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedListing(item)}
                    className={`cursor-pointer transition-all ${isSelected ? "ring-2 ring-[#e03c31] rounded-xl" : ""
                      }`}
                  >
                    <ListingCard listing={item} layout="list" />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Map View */}
        <div className="flex-1 h-1/2 md:h-full relative p-2 md:p-3">
          <MapView
            listings={filteredListings}
            selectedListing={selectedListing}
            onSelectListing={setSelectedListing}
          />
        </div>
      </div>
    </div>
  );
}

