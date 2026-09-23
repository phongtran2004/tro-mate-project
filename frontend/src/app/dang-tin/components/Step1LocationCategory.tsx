"use client";

import React, { useMemo } from "react";
import {
  Building2,
  Home,
  DoorOpen,
  BedDouble,
  Users,
} from "lucide-react";
import { PostListingFormData, FormErrors } from "./types";
import { CATEGORIES_CONFIG, PROVINCES } from "@/lib/constants";
import { RentalProperty } from "@/types/property";
import { RoomCategory } from "@/types/listing";
import { Input } from "@/components/ui/Input";
import { CustomDropdown, DropdownOption } from "@/components/ui/CustomDropdown";
import { cn } from "@/lib/utils";

interface Step1Props {
  formData: PostListingFormData;
  onChange: <K extends keyof PostListingFormData>(
    field: K,
    value: PostListingFormData[K]
  ) => void;
  errors: FormErrors;
  userProperties: RentalProperty[];
  isLoadingProperties?: boolean;
  isEditMode?: boolean;
}

export const Step1LocationCategory: React.FC<Step1Props> = ({
  formData,
  onChange,
  errors,
  userProperties,
  isLoadingProperties,
  isEditMode = false,
}) => {
  const currentProvinceObj = useMemo(() => {
    return PROVINCES.find((p) => p.name === formData.province) || PROVINCES[0];
  }, [formData.province]);

  const selectedProperty = useMemo(() => {
    return userProperties.find((p) => p.id === formData.selectedPropertyId);
  }, [userProperties, formData.selectedPropertyId]);

  // Dropdown options
  const propertyOptions: DropdownOption[] = useMemo(() => {
    return [
      { label: "-- Chọn toà nhà --", value: "" },
      ...userProperties.map((p) => ({
        label: p.name,
        value: p.id,
        sublabel: p.address,
      })),
    ];
  }, [userProperties]);

  const roomOptions: DropdownOption[] = useMemo(() => {
    if (!selectedProperty?.rooms || selectedProperty.rooms.length === 0) return [];
    return [
      { label: "-- Phòng mới trong toà này --", value: "" },
      ...selectedProperty.rooms.map((r) => ({
        label: `Phòng ${r.roomNumber} - Tầng ${r.floor}`,
        value: r.id,
        sublabel: `${r.area} m² · ${r.status === "OCCUPIED" ? "Đang thuê" : "Trống"}`,
      })),
    ];
  }, [selectedProperty]);

  const provinceOptions: DropdownOption[] = useMemo(() => {
    return PROVINCES.map((p) => ({
      label: p.name,
      value: p.name,
    }));
  }, []);

  const districtOptionsList: DropdownOption[] = useMemo(() => {
    return (currentProvinceObj?.districts || []).map((d) => ({
      label: d,
      value: d,
    }));
  }, [currentProvinceObj]);

  const handleSelectExistingProperty = (propertyId: string) => {
    onChange("selectedPropertyId", propertyId);
    const prop = userProperties.find((p) => p.id === propertyId);
    if (prop) {
      if (prop.province) onChange("province", prop.province);
      if (prop.district) onChange("district", prop.district);
      if (prop.ward) onChange("ward", prop.ward);
      if (prop.address) onChange("street", prop.address);
      onChange("selectedRoomId", "");
    }
  };

  const handleSelectExistingRoom = (roomId: string) => {
    onChange("selectedRoomId", roomId);
    if (selectedProperty && selectedProperty.rooms) {
      const room = selectedProperty.rooms.find((r) => r.id === roomId);
      if (room) {
        if (room.roomNumber) onChange("roomNumber", room.roomNumber);
        if (room.floor) onChange("floor", room.floor);
        if (room.area) onChange("area", room.area);
        if (room.amenities && room.amenities.length > 0) {
          onChange("amenities", room.amenities);
        }
      }
    }
  };

  const getCategoryIcon = (catId: RoomCategory) => {
    switch (catId) {
      case "PHONG_TRO":
        return DoorOpen;
      case "CAN_HO_MINI":
        return Building2;
      case "KTX_SLEEPBOX":
        return BedDouble;
      case "O_GHEP":
        return Users;
      default:
        return Home;
    }
  };

  const isLockedAddress =
    formData.propertyMode === "EXISTING_PROPERTY" && !!formData.selectedPropertyId;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-6">
      {/* 1. CHỌN NHÀ TRỌ HOẶC TẠO MỚI */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="text-xs font-semibold text-slate-800">
            Cơ sở nhà trọ / Toà nhà
          </label>
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => onChange("propertyMode", "EXISTING_PROPERTY")}
              className={cn(
                "px-3 py-1 rounded-md font-medium transition-colors cursor-pointer",
                formData.propertyMode === "EXISTING_PROPERTY"
                  ? "bg-white text-slate-900 shadow-xs font-semibold"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              Nhà trọ của tôi
            </button>
            <button
              type="button"
              onClick={() => {
                onChange("propertyMode", "NEW_PROPERTY");
                onChange("selectedPropertyId", "");
                onChange("selectedRoomId", "");
              }}
              className={cn(
                "px-3 py-1 rounded-md font-medium transition-colors cursor-pointer",
                formData.propertyMode === "NEW_PROPERTY"
                  ? "bg-white text-slate-900 shadow-xs font-semibold"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              Tạo mới
            </button>
          </div>
        </div>

        {formData.propertyMode === "EXISTING_PROPERTY" ? (
          <div>
            {isLoadingProperties ? (
              <p className="text-xs text-slate-400 py-2">Đang tải...</p>
            ) : userProperties.length === 0 ? (
              <div className="p-3 border border-dashed border-slate-200 rounded-lg text-center">
                <span className="text-xs text-slate-500 mr-2">
                  Bạn chưa có nhà trọ nào trong hệ thống.
                </span>
                <button
                  type="button"
                  onClick={() => onChange("propertyMode", "NEW_PROPERTY")}
                  className="text-xs font-semibold text-[#e03c31] hover:underline cursor-pointer"
                >
                  Tạo nhà trọ mới
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomDropdown
                  variant="form"
                  value={formData.selectedPropertyId}
                  options={propertyOptions}
                  onChange={handleSelectExistingProperty}
                  placeholder="-- Chọn toà nhà --"
                  error={errors.selectedPropertyId}
                  searchable={true}
                  searchPlaceholder="Tìm toà nhà..."
                />

                {selectedProperty && selectedProperty.rooms && selectedProperty.rooms.length > 0 ? (
                  <CustomDropdown
                    variant="form"
                    value={formData.selectedRoomId}
                    options={roomOptions}
                    onChange={handleSelectExistingRoom}
                    placeholder="-- Phòng mới trong toà này --"
                  />
                ) : (
                  <div className="h-10 flex items-center px-3.5 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">
                    Chưa có danh sách phòng sẵn có
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <Input
            placeholder="Tên toà nhà (VD: Nhà trọ Hoa Mai, Chung cư mini Tân Bình...)"
            value={formData.newPropertyName}
            onChange={(e) => onChange("newPropertyName", e.target.value)}
            error={errors.newPropertyName}
          />
        )}
      </div>

      {/* 2. ĐỊA CHỈ */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-slate-800">
            Địa chỉ phòng trọ <span className="text-rose-500">*</span>
          </label>
          {isLockedAddress && (
            <span className="text-[11px] text-slate-400">
              Được tự động điền từ toà nhà đã chọn
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <CustomDropdown
            variant="form"
            disabled={isLockedAddress}
            value={formData.province}
            options={provinceOptions}
            onChange={(val) => {
              onChange("province", val);
              const found = PROVINCES.find((p) => p.name === val);
              if (found && found.districts.length > 0) {
                onChange("district", found.districts[0]);
              }
            }}
            searchable={true}
            searchPlaceholder="Tìm tỉnh / thành phố..."
          />

          <CustomDropdown
            variant="form"
            disabled={isLockedAddress}
            value={formData.district}
            options={districtOptionsList}
            onChange={(val) => onChange("district", val)}
            searchable={true}
            searchPlaceholder="Tìm quận / huyện..."
          />

          <Input
            placeholder="Phường / Xã *"
            disabled={isLockedAddress}
            value={formData.ward}
            onChange={(e) => onChange("ward", e.target.value)}
            error={errors.ward}
          />
        </div>

        <Input
          placeholder="Số nhà, tên đường *"
          disabled={isLockedAddress}
          value={formData.street}
          onChange={(e) => onChange("street", e.target.value)}
          error={errors.street}
        />
      </div>

      {/* 3. LOẠI HÌNH & SỐ PHÒNG */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <label className="block text-xs font-semibold text-slate-800">
          Loại hình phòng <span className="text-rose-500">*</span>
        </label>

        {/* Categories selector: NO text truncation, clean 4-column balanced grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
          {CATEGORIES_CONFIG.map((cat) => {
            const isSelected = formData.category === cat.id;
            const CatIcon = getCategoryIcon(cat.id);

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChange("category", cat.id)}
                className={cn(
                  "flex flex-col sm:flex-row items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs transition-all cursor-pointer text-center sm:text-left min-h-[50px]",
                  isSelected
                    ? "border-[#e03c31] bg-red-50/70 text-[#e03c31] font-bold shadow-xs ring-1 ring-[#e03c31]/30"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/80 font-medium"
                )}
              >
                <CatIcon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    isSelected ? "text-[#e03c31]" : "text-slate-500"
                  )}
                />
                <span className="leading-snug whitespace-normal break-words">
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Input
            label="Số phòng / Tên phòng *"
            placeholder="VD: Phòng 102"
            value={formData.roomNumber}
            onChange={(e) => onChange("roomNumber", e.target.value)}
            error={errors.roomNumber}
          />

          <Input
            label="Tầng"
            type="number"
            min={0}
            max={50}
            value={formData.floor}
            onChange={(e) => onChange("floor", Number(e.target.value) || 0)}
          />
        </div>
      </div>
    </div>
  );
};
