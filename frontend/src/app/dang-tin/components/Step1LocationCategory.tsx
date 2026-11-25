"use client";

import { describeRoomListing, floorLabel } from "@/components/dashboard/property/roomListingState";
import React, { useMemo, useState, useCallback, useRef, useEffect } from "react";
import {
  Building2,
  Home,
  DoorOpen,
  BedDouble,
  Users,
  LocateFixed,
  AlertTriangle,
  CheckCircle2,
  Search,
  Loader2,
  X,
  MapPin,
} from "lucide-react";
import { PostListingFormData, FormErrors } from "./types";
import { CATEGORIES_CONFIG, PROVINCES } from "@/lib/constants";
import { RentalProperty } from "@/types/property";
import { RoomCategory } from "@/types/listing";
import { Input } from "@/components/ui/Input";
import { CustomDropdown, DropdownOption } from "@/components/ui/CustomDropdown";
import { cn } from "@/lib/utils";
import { useUserLocation } from "@/hooks/useUserLocation";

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
        // roomNumber đã có sẵn chữ "Phòng" ở đầu
        label: `${r.roomNumber} · ${floorLabel(r.floor)}`,
        value: r.id,
        sublabel: `${r.area} m² · ${describeRoomListing(r.id, r.listing).label}`,
      })),
    ];
  }, [selectedProperty]);

  const provinceOptions: DropdownOption[] = useMemo(() => {
    const names = PROVINCES.map((p) => p.name);
    const current = formData.province?.trim();
    const all = current && !names.includes(current) ? [current, ...names] : names;
    return all.map((name) => ({ label: name, value: name }));
  }, [formData.province]);

  const districtOptionsList: DropdownOption[] = useMemo(() => {
    const names = currentProvinceObj?.districts || [];
    // Quận/huyện lấy từ dãy trọ hoặc tin đang sửa có thể không nằm trong danh sách rút gọn của tỉnh.
    // Vẫn phải hiện đúng giá trị đó thay vì để ô trống.
    const current = formData.district?.trim();
    const all = current && !names.includes(current) ? [current, ...names] : names;
    return all.map((d) => ({ label: d, value: d }));
  }, [currentProvinceObj, formData.district]);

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

  // Geolocation — chu nha gan toa do GPS khi dang tin
  const { location: geoLoc, status: geoStatus, hasLocation: geoGranted, requestLocation } = useUserLocation();

  const handleUseMyLocation = () => {
    if (geoGranted && geoLoc) {
      onChange("coordinateLat", geoLoc.lat);
      onChange("coordinateLng", geoLoc.lng);
    } else {
      // Yêu cầu quyền. Khi user chấp nhận trên trình duyệt, sẽ tự động điền.
      requestLocation();
    }
  };

  // Auto-fill CHỈ KHI: vừa chuyển từ "requesting" → "granted" (user vừa chấp nhận popup)
  // KHÔNG auto-fill từ cache restore (tránh anti-pattern: điền vị trí hiện tại thay vì vị trí phòng)
  // prevGeoStatusRef: luôn khởi tạo bằng "idle" — không dùng geoStatus vì nó có thể đã là "granted"
  // nếu cache restore chạy trước lần render đầu tiên của component
  const prevGeoStatusRef = React.useRef<typeof geoStatus>("idle");
  React.useEffect(() => {
    const wasRequesting = prevGeoStatusRef.current === "requesting";
    prevGeoStatusRef.current = geoStatus;
    if (wasRequesting && geoStatus === "granted" && geoLoc && !formData.coordinateLat) {
      onChange("coordinateLat", geoLoc.lat);
      onChange("coordinateLng", geoLoc.lng);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoStatus]);

  const hasCoords = Boolean(formData.coordinateLat && formData.coordinateLng);

  // ── Nominatim Geocoding Search (Batdongsan-style address search) ──────────────
  interface NominatimResult {
    place_id: number;
    display_name: string;
    lat: string;
    lon: string;
    type: string;
    address?: {
      road?: string;
      suburb?: string;
      city_district?: string;
      city?: string;
      state?: string;
    };
  }

  const [geoQuery, setGeoQuery] = useState("");
  const [geoResults, setGeoResults] = useState<NominatimResult[]>([]);
  const [geoSearching, setGeoSearching] = useState(false);
  const [showGeoResults, setShowGeoResults] = useState(false);
  const geoInputRef = useRef<HTMLInputElement>(null);
  const geoDropdownRef = useRef<HTMLDivElement>(null);
  const geoDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce search — 400ms sau khi user ngừng gõ mới gọi API
  const handleGeoSearch = useCallback((q: string) => {
    setGeoQuery(q);
    if (geoDebounceRef.current) clearTimeout(geoDebounceRef.current);
    if (!q.trim() || q.trim().length < 3) {
      setGeoResults([]);
      setShowGeoResults(false);
      return;
    }
    geoDebounceRef.current = setTimeout(async () => {
      setGeoSearching(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + " Việt Nam")}&countrycodes=vn&format=json&limit=8&addressdetails=1&accept-language=vi`;
        const res = await fetch(url, {
          headers: { "Accept-Language": "vi", "User-Agent": "TroMate/1.0" },
        });
        const data: NominatimResult[] = await res.json();
        setGeoResults(data);
        setShowGeoResults(data.length > 0);
      } catch {
        setGeoResults([]);
      } finally {
        setGeoSearching(false);
      }
    }, 400);
  }, []);

  const handleSelectGeoResult = useCallback((result: NominatimResult) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    onChange("coordinateLat", lat);
    onChange("coordinateLng", lng);
    setGeoQuery(result.display_name.split(",").slice(0, 3).join(","));
    setShowGeoResults(false);
    setGeoResults([]);
    // Auto-fill địa chỉ nếu mode NEW_PROPERTY
    if (formData.propertyMode === "NEW_PROPERTY") {
      const addr = result.address;
      if (addr?.road) onChange("street", addr.road);
      if (addr?.suburb || addr?.city_district) onChange("ward", addr.suburb || addr.city_district || "");
      if (addr?.city) onChange("province", addr.city);
    }
  }, [onChange, formData.propertyMode]);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        geoInputRef.current && !geoInputRef.current.contains(e.target as Node) &&
        geoDropdownRef.current && !geoDropdownRef.current.contains(e.target as Node)
      ) {
        setShowGeoResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (geoDebounceRef.current) clearTimeout(geoDebounceRef.current);
    };
  }, []);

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
              onClick={() => {
                onChange("propertyMode", "EXISTING_PROPERTY");
                if (userProperties.length > 0) {
                  const targetProp =
                    userProperties.find((p) => p.id === formData.selectedPropertyId) ||
                    userProperties[0];
                  handleSelectExistingProperty(targetProp.id);
                }
              }}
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

      {/* 2b. TOẠ ĐỘ GPS — Search địa chỉ style Batdongsan + GPS button */}
      <div className="pt-4 border-t border-slate-100 space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-slate-800">
            Tọa độ GPS{" "}
            <span className="text-slate-400 font-normal">(Giúp phòng hiển thị chính xác trên bản đồ)</span>
          </label>
          {hasCoords && (
            <button
              type="button"
              onClick={() => { onChange("coordinateLat", null); onChange("coordinateLng", null); setGeoQuery(""); }}
              className="text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer font-medium flex items-center gap-0.5"
            >
              <X className="w-3 h-3" /> Xóa vị trí
            </button>
          )}
        </div>

        {/* Search input như Batdongsan */}
        <div className="relative">
          <div className="relative flex items-center">
            <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              ref={geoInputRef}
              type="text"
              placeholder="Tìm địa chỉ để ghim vị trí (VD: 23 Lê Lợi, Quận 1)..."
              value={geoQuery}
              onChange={(e) => handleGeoSearch(e.target.value)}
              onFocus={() => geoResults.length > 0 && setShowGeoResults(true)}
              className="w-full h-10 pl-9 pr-10 text-sm border border-slate-300 rounded-lg bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#e03c31]/30 focus:border-[#e03c31] transition-colors"
            />
            {geoSearching && (
              <Loader2 className="absolute right-3 w-4 h-4 text-slate-400 animate-spin" />
            )}
            {!geoSearching && geoQuery && (
              <button
                type="button"
                onClick={() => { setGeoQuery(""); setGeoResults([]); setShowGeoResults(false); }}
                className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Dropdown kết quả — style giống Batdongsan */}
          {showGeoResults && geoResults.length > 0 && (
            <div
              ref={geoDropdownRef}
              className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-64 overflow-y-auto"
            >
              {geoResults.map((result) => (
                <button
                  key={result.place_id}
                  type="button"
                  onClick={() => handleSelectGeoResult(result)}
                  className="w-full flex items-start gap-2.5 px-4 py-2.5 hover:bg-slate-50 transition-colors text-left border-b border-slate-100 last:border-0"
                >
                  <MapPin className="w-4 h-4 text-[#e03c31] shrink-0 mt-0.5" />
                  <span className="text-sm text-slate-700 leading-snug line-clamp-2">
                    {result.display_name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Row: trạng thái GPS + nút dùng vị trí hiện tại */}
        <div className="flex items-center gap-2">
          <div className="flex-1">
            {hasCoords ? (
              <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-emerald-800 font-semibold">
                  Đã ghim: {formData.coordinateLat?.toFixed(5)}, {formData.coordinateLng?.toFixed(5)}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-amber-800">Chưa ghim vị trí — tìm địa chỉ hoặc dùng GPS bên phải</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={geoStatus === "requesting"}
            title="Dùng vị trí GPS hiện tại của bạn"
            className={cn(
              "shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
              hasCoords
                ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                : geoStatus === "requesting"
                ? "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed"
                : "bg-white border-slate-300 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800"
            )}
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>
              {geoStatus === "requesting" ? "Đang định vị..." : "Vị trí của tôi"}
            </span>
          </button>
        </div>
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
            min={-3}
            max={100}
            value={formData.floor}
            onChange={(e) => onChange("floor", Number(e.target.value))}
            error={errors.floor}
          />
        </div>
      </div>
    </div>
  );
};
