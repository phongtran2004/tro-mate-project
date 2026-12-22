"use client";

import React, { useState } from "react";
import { Filter, Search, RotateCcw, Check, ChevronDown } from "lucide-react";
import { FilterCriteria } from "@/types/filter";
import { AMENITIES_LIST, CATEGORIES_CONFIG, PRICE_RANGES, PROVINCES, AREA_RANGES } from "@/lib/constants";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";

interface ListingFiltersProps {
  filters: FilterCriteria;
  onFilterChange: (newFilters: FilterCriteria) => void;
  onReset: () => void;
  totalResults: number;
}

export function ListingFilters({ filters, onFilterChange, onReset, totalResults }: ListingFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const currentProvince = PROVINCES.find((p) => p.name === filters.province);
  const districts = currentProvince ? currentProvince.districts : [];

  const handleAmenityToggle = (amenityId: string) => {
    const existing = filters.amenities || [];
    const updated = existing.includes(amenityId)
      ? existing.filter((id) => id !== amenityId)
      : [...existing, amenityId];
    onFilterChange({ ...filters, amenities: updated });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 mb-6">
      {/* Search Input and Primary Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Keyword Search */}
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo khu vực, trường ĐH, tên đường..."
            value={filters.keyword || ""}
            onChange={(e) => onFilterChange({ ...filters, keyword: e.target.value })}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none transition-colors"
          />
        </div>

        {/* Tỉnh / Thành phố */}
        <div>
          <CustomDropdown
            value={filters.province || ""}
            options={[
              { label: "Toàn quốc", value: "" },
              ...PROVINCES.map((p) => ({ label: p.name, value: p.name })),
            ]}
            onChange={(val) => onFilterChange({ ...filters, province: val || undefined, district: undefined })}
            placeholder="Toàn quốc"
            variant="filter-white"
          />
        </div>

        {/* Quận / Huyện */}
        <div>
          <CustomDropdown
            value={filters.district || ""}
            options={[
              { label: "Tất cả Quận / Huyện", value: "" },
              ...districts.map((d) => ({ label: d, value: d })),
            ]}
            onChange={(val) => onFilterChange({ ...filters, district: val || undefined })}
            placeholder="Tất cả Quận / Huyện"
            disabled={!filters.province}
            variant="filter-white"
          />
        </div>

        {/* Mức giá */}
        <div>
          <CustomDropdown
            value={
              filters.minPrice !== undefined || filters.maxPrice !== undefined
                ? `${filters.minPrice || 0}-${filters.maxPrice || 999999999}`
                : ""
            }
            options={[
              { label: "Tất cả mức giá", value: "" },
              ...PRICE_RANGES.filter((r) => r.min !== undefined || r.max !== undefined).map((r) => ({
                label: r.label,
                value: `${r.min || 0}-${r.max || 999999999}`,
              })),
            ]}
            onChange={(val) => {
              if (!val) {
                onFilterChange({ ...filters, minPrice: undefined, maxPrice: undefined });
              } else {
                const [min, max] = val.split("-").map(Number);
                onFilterChange({
                  ...filters,
                  minPrice: min || undefined,
                  maxPrice: max === 999999999 ? undefined : max,
                });
              }
            }}
            placeholder="Tất cả mức giá"
            variant="filter-white"
          />
        </div>
      </div>

      {/* Quick Filters Bar & Advanced Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-slate-100">
        {/* Categories Chips */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onFilterChange({ ...filters, category: "ALL" })}
            className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${!filters.category || filters.category === "ALL"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
          >
            Tất cả
          </button>
          {CATEGORIES_CONFIG.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onFilterChange({ ...filters, category: cat.id })}
              className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${filters.category === cat.id
                ? "bg-[#e03c31] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Action buttons: Verified toggle switch + Advanced filter button */}
        <div className="flex items-center gap-3 max-sm:flex-wrap max-sm:gap-2 max-sm:whitespace-nowrap">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs">
            <ToggleSwitch
              size="sm"
              checked={!!filters.isVerifiedOnly}
              onChange={(checked) => onFilterChange({ ...filters, isVerifiedOnly: checked })}
              label="Tin xác thực"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-xs"
          >
            <Filter className="w-3.5 h-3.5 mr-1" />
            Lọc nâng cao {showAdvanced ? <ChevronDown className="w-3 h-3 ml-1 rotate-180 transition-transform" /> : <ChevronDown className="w-3 h-3 ml-1" />}
          </Button>

          <Button variant="ghost" size="sm" onClick={onReset} className="text-xs text-slate-500 hover:text-slate-900">
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Đặt lại
          </Button>
        </div>
      </div>

      {/* Advanced Filter Collapsible */}
      {showAdvanced && (
        <div className="mt-4 pt-4 border-t border-slate-200 animate-in fade-in duration-150">
          {/* Amenities Multi-select */}
          <div className="mb-4">
            <span className="block text-xs font-bold text-slate-700 mb-2">Tiện ích & Đặc điểm phòng:</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2">
              {AMENITIES_LIST.map((amenity) => {
                const isSelected = filters.amenities?.includes(amenity.id);
                return (
                  <button
                    key={amenity.id}
                    type="button"
                    onClick={() => handleAmenityToggle(amenity.id)}
                    className={`text-xs p-2 rounded-lg border text-left flex items-center justify-between transition-colors ${isSelected
                      ? "border-[#e03c31] bg-red-50 text-[#e03c31] font-semibold"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    <span>{amenity.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 ml-1" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Area filter */}
          <div>
            <span className="block text-xs font-bold text-slate-700 mb-2">Diện tích:</span>
            <div className="flex flex-wrap gap-2">
              {AREA_RANGES.map((area, idx) => {
                const isSelected =
                  (filters.minArea === area.min && filters.maxArea === area.max) ||
                  (!filters.minArea && !filters.maxArea && idx === 0);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onFilterChange({ ...filters, minArea: area.min, maxArea: area.max })}
                    className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${isSelected
                      ? "border-slate-900 bg-slate-900 text-white font-medium"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    {area.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

