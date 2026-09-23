import { Amenity, RoomCategory, VIPTier } from "@/types/listing";
import { AreaRangeOption, PriceRangeOption } from "@/types/filter";

export const APP_NAME = "Trọ Mate";
export const APP_TAGLINE = "Hệ thống Quản lý & Tìm kiếm Phòng trọ Thông minh AI tại Việt Nam";
export const HOTLINE = "1900 6868";
export const SUPPORT_EMAIL = "hotro@tromate.vn";

export const CATEGORIES_CONFIG: { id: RoomCategory; name: string; slug: string; description: string; count: number }[] = [
  { id: "PHONG_TRO", name: "Phòng trọ khép kín", slug: "phong-tro-khep-kin", description: "Phòng trọ riêng tư, có WC riêng, lối đi riêng", count: 18450 },
  { id: "CAN_HO_MINI", name: "Căn hộ mini / Studio", slug: "can-ho-mini-studio", description: "Căn hộ mini 1-2 phòng ngủ, Studio full nội thất cao cấp", count: 12600 },
  { id: "KTX_SLEEPBOX", name: "KTX & Sleepbox cao cấp", slug: "ktx-sleepbox", description: "Mô hình giường tầng hiện đại, đầy đủ tiện nghi, giá rẻ cho sinh viên", count: 8210 },
  { id: "O_GHEP", name: "Tìm bạn ở ghép", slug: "tim-ban-o-ghep", description: "Chia sẻ tiền phòng, kết nối sinh viên và người đi làm văn minh", count: 4320 },
];

export const AMENITIES_LIST: Amenity[] = [
  { id: "gac-lung", name: "Gác lửng", iconName: "BedDouble", category: "INTERIOR" },
  { id: "dieu-hoa", name: "Điều hòa / Máy lạnh", iconName: "Wind", category: "INTERIOR" },
  { id: "tu-lanh", name: "Tủ lạnh", iconName: "Refrigerator", category: "INTERIOR" },
  { id: "may-giat", name: "Máy giặt", iconName: "Waves", category: "INTERIOR" },
  { id: "wc-rieng", name: "WC khép kín", iconName: "Bath", category: "FACILITY" },
  { id: "nong-lanh", name: "Bình nóng lạnh", iconName: "Flame", category: "INTERIOR" },
  { id: "khong-chung-chu", name: "Không chung chủ", iconName: "KeyRound", category: "POLICY" },
  { id: "tu-do-gio-giac", name: "Tự do giờ giấc 24/7", iconName: "Clock", category: "POLICY" },
  { id: "thang-may", name: "Thang máy", iconName: "ArrowUpDown", category: "FACILITY" },
  { id: "cho-de-xe", name: "Nhà để xe có camera", iconName: "Bike", category: "FACILITY" },
  { id: "khoa-van-tay", name: "Khóa vân tay / Thẻ từ", iconName: "Fingerprint", category: "FACILITY" },
  { id: "nuoi-thu-cung", name: "Cho nuôi thú cưng", iconName: "Dog", category: "POLICY" },
  { id: "ban-cong", name: "Ban công / Cửa sổ thoáng", iconName: "SunMedium", category: "INTERIOR" },
  { id: "bep-rieng", name: "Khu bếp riêng", iconName: "Utensils", category: "INTERIOR" },
];

// Master Data Địa lý Quốc gia & Khu vực nổi bật
export { PROVINCES, FEATURED_PROVINCES } from "./geo/provinces";
export type { ProvinceItem } from "./geo/provinces";

export const PRICE_RANGES: PriceRangeOption[] = [
  { label: "Tất cả mức giá" },
  { label: "Dưới 1.5 triệu", max: 1500000 },
  { label: "1.5 - 2.5 triệu", min: 1500000, max: 2500000 },
  { label: "2.5 - 3.5 triệu", min: 2500000, max: 3500000 },
  { label: "3.5 - 5 triệu", min: 3500000, max: 5000000 },
  { label: "5 - 8 triệu", min: 5000000, max: 8000000 },
  { label: "Trên 8 triệu", min: 8000000 },
];

export const AREA_RANGES: AreaRangeOption[] = [
  { label: "Tất cả diện tích" },
  { label: "Dưới 15 m²", max: 15 },
  { label: "15 - 20 m²", min: 15, max: 20 },
  { label: "20 - 30 m²", min: 20, max: 30 },
  { label: "30 - 45 m²", min: 30, max: 45 },
  { label: "Trên 45 m²", min: 45 },
];

export const VIP_TIER_CONFIG: Record<VIPTier, { label: string; badgeColor: string; bgBadge: string; icon: string; boostFactor: string }> = {
  VIP_DIAMOND: {
    label: "VIP KIM CƯƠNG",
    badgeColor: "text-white bg-[#e03c31]",
    bgBadge: "bg-[#e03c31] text-white font-bold",
    icon: "Gem",
    boostFactor: "x30 lượt tiếp cận"
  },
  VIP_GOLD: {
    label: "VIP VÀNG",
    badgeColor: "text-white bg-amber-500",
    bgBadge: "bg-amber-500 text-white font-bold",
    icon: "Crown",
    boostFactor: "x15 lượt tiếp cận"
  },
  VIP_SILVER: {
    label: "VIP BẠC",
    badgeColor: "text-slate-800 bg-slate-200 border border-slate-300",
    bgBadge: "bg-slate-700 text-white font-semibold",
    icon: "Star",
    boostFactor: "x5 lượt tiếp cận"
  },
  NORMAL: {
    label: "TIN THƯỜNG",
    badgeColor: "text-neutral-600 bg-neutral-100",
    bgBadge: "bg-neutral-600 text-white",
    icon: "FileText",
    boostFactor: "Chuẩn"
  }
};

