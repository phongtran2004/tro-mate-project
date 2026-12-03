"use client";

import React from "react";
import {
  Check,
  BedDouble,
  Wind,
  Waves,
  Bath,
  Flame,
  KeyRound,
  Clock,
  ArrowUpDown,
  Bike,
  Fingerprint,
  Dog,
  SunMedium,
  Utensils,
  Sparkles,
  Wifi,
  Camera,
  Tv,
  Shirt,
  BookOpen,
} from "lucide-react";
import { PostListingFormData, FormErrors } from "./types";
import { useGetAmenitiesQuery } from "@/store/api/listingApi";
import { formatPrice, cn } from "@/lib/utils";
import { Input } from "@/components/ui/Input";
import { DraftPriceInsight } from "./DraftPriceInsight";

interface Step2Props {
  formData: PostListingFormData;
  onChange: <K extends keyof PostListingFormData>(
    field: K,
    value: PostListingFormData[K]
  ) => void;
  errors: FormErrors;
}

// Map amenity names to icons (best-effort)
const AMENITY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "Wifi tốc độ cao": Wifi,
  "Điều hòa / Máy lạnh": Wind,
  "Máy giặt chung": Waves,
  "Máy giặt riêng": Waves,
  "Chỗ để xe máy": Bike,
  "Thang máy": ArrowUpDown,
  "Tủ lạnh": BedDouble,
  "Vệ sinh khép kín": Bath,
  "Khóa vân tay / Thẻ từ": Fingerprint,
  "Camera an ninh 24/7": Camera,
  "Gác lửng / Gác xép": BedDouble,
  "Bình nóng lạnh": Flame,
  "Ban công / Sân phơi": SunMedium,
  "Bếp riêng": Utensils,
  "Tivi": Tv,
  "Giường + Nệm": BedDouble,
  "Tủ quần áo": Shirt,
  "Bàn học / Bàn làm việc": BookOpen,
  "Cho nuôi thú cưng": Dog,
};

export const Step2PricingAmenities: React.FC<Step2Props> = ({
  formData,
  onChange,
  errors,
}) => {
  const { data: apiAmenities = [] } = useGetAmenitiesQuery();

  const toggleAmenity = (amenityName: string) => {
    const exists = formData.amenities.includes(amenityName);
    if (exists) {
      onChange(
        "amenities",
        formData.amenities.filter((a) => a !== amenityName)
      );
    } else {
      onChange("amenities", [...formData.amenities, amenityName]);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-6">
      {/* 1. GIÁ THUÊ, CỌC & DIỆN TÍCH */}
      <div>
        <label className="block text-xs font-semibold text-slate-800 mb-3">
          Giá thuê & Diện tích
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Giá thuê */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Giá thuê (đ/tháng) <span className="text-rose-500">*</span>
              </label>
              {formData.monthlyPrice > 0 && (
                <span className="text-[11px] font-bold text-[#e03c31] bg-red-50 border border-red-100 px-2 py-0.5 rounded-md">
                  {formatPrice(formData.monthlyPrice, true)}
                </span>
              )}
            </div>
            <Input
              type="number"
              step={100000}
              min={0}
              value={formData.monthlyPrice || ""}
              onChange={(e) =>
                onChange("monthlyPrice", Math.max(0, Number(e.target.value) || 0))
              }
              placeholder="VD: 3500000"
              error={errors.monthlyPrice}
              rightIcon={<span className="text-xs text-slate-400 font-medium select-none">đ/tháng</span>}
            />
          </div>

          {/* Tiền cọc */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Tiền đặt cọc (VNĐ)
              </label>
              <button
                type="button"
                onClick={() => onChange("deposit", formData.monthlyPrice)}
                className="text-[11px] font-medium text-slate-500 hover:text-[#e03c31] bg-slate-100 hover:bg-red-50 px-2 py-0.5 rounded transition-colors cursor-pointer"
              >
                Bằng 1 tháng
              </button>
            </div>
            <Input
              type="number"
              step={100000}
              min={0}
              value={formData.deposit || ""}
              onChange={(e) =>
                onChange("deposit", Math.max(0, Number(e.target.value) || 0))
              }
              placeholder="VD: 3500000"
              error={errors.deposit}
              rightIcon={<span className="text-xs text-slate-400 font-medium select-none">đ</span>}
            />
          </div>

          {/* Diện tích */}
          <div>
            <div className="mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Diện tích (m²) <span className="text-rose-500">*</span>
              </label>
            </div>
            <Input
              type="number"
              min={5}
              max={500}
              step={1}
              value={formData.area || ""}
              onChange={(e) =>
                onChange("area", Math.max(1, Number(e.target.value) || 0))
              }
              placeholder="VD: 25"
              error={errors.area}
              rightIcon={<span className="text-xs text-slate-400 font-medium select-none">m²</span>}
            />
          </div>
        </div>

        <DraftPriceInsight
          price={formData.monthlyPrice}
          area={formData.area}
          category={formData.category}
          province={formData.province}
          district={formData.district}
        />
      </div>

      {/* 2. CHI PHÍ DỊCH VỤ */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <label className="block text-xs font-semibold text-slate-800">
          Chi phí dịch vụ hàng tháng
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Điện (đ/kWh)"
            type="number"
            step={500}
            min={0}
            value={formData.electricity || ""}
            onChange={(e) => onChange("electricity", Number(e.target.value) || 0)}
            placeholder="VD: 3500"
            error={errors.electricity}
            rightIcon={<span className="text-[11px] text-slate-400 select-none">đ/kWh</span>}
          />

          <Input
            label="Nước (đ/người hoặc đ/m³)"
            type="number"
            step={5000}
            min={0}
            value={formData.water || ""}
            onChange={(e) => onChange("water", Number(e.target.value) || 0)}
            placeholder="VD: 80000"
            error={errors.water}
            rightIcon={<span className="text-[11px] text-slate-400 select-none">đ/tháng</span>}
          />

          <Input
            label="Internet / Wifi (đ/tháng)"
            type="number"
            step={5000}
            min={0}
            value={formData.internet || ""}
            onChange={(e) => onChange("internet", Number(e.target.value) || 0)}
            placeholder="VD: 80000"
            error={errors.internet}
            rightIcon={<span className="text-[11px] text-slate-400 select-none">đ/tháng</span>}
          />
        </div>
      </div>

      {/* 3. TIỆN ÍCH CÓ SẴN (Không cụt chữ) */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-800">
            Tiện ích có sẵn ({formData.amenities.length})
          </label>
          <span className="text-[11px] text-slate-400">
            Bấm để chọn / bỏ chọn tiện ích
          </span>
        </div>

        {/* Responsive grid with full text visibility */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {apiAmenities.map((amenity) => {
            const isSelected = formData.amenities.includes(amenity.name);
            const IconComp = AMENITY_ICON_MAP[amenity.name] || Sparkles;

            return (
              <button
                key={amenity.id}
                type="button"
                onClick={() => toggleAmenity(amenity.name)}
                className={cn(
                  "flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer min-h-[46px]",
                  isSelected
                    ? "border-[#e03c31] bg-red-50/70 text-[#e03c31] font-semibold ring-1 ring-[#e03c31]/30 shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/80 font-medium"
                )}
              >
                <IconComp
                  className={cn(
                    "w-4 h-4 shrink-0",
                    isSelected ? "text-[#e03c31]" : "text-slate-400"
                  )}
                />
                <span className="leading-snug whitespace-normal break-words flex-1">
                  {amenity.name}
                </span>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-[#e03c31] shrink-0 ml-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
