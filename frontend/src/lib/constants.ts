import { Amenity, RoomCategory, VIPTier } from "@/types/listing";
import { AreaRangeOption, PriceRangeOption } from "@/types/filter";

export const APP_NAME = "Trọ Mate";
export const APP_TAGLINE = "Hệ thống Quản lý & Tìm kiếm Phòng trọ Thông minh AI tại Việt Nam";
export const HOTLINE = "1900 6868";
export const SUPPORT_EMAIL = "hotro@tromate.vn";

export const CATEGORIES_CONFIG: { id: RoomCategory; name: string; slug: string; description: string; count: number }[] = [
  { id: "PHONG_TRO", name: "Phòng trọ khép kín", slug: "phong-tro-khep-kin", description: "Phòng trọ riêng tư, có WC riêng, lối đi riêng", count: 18450 },
  { id: "KTX_SLEEPBOX", name: "KTX & Sleepbox cao cấp", slug: "ktx-sleepbox", description: "Mô hình giường tầng hiện đại, đầy đủ tiện nghi, giá rẻ cho sinh viên", count: 8210 },
  { id: "CAN_HO_MINI", name: "Căn hộ mini / Studio", slug: "can-ho-mini-studio", description: "Căn hộ mini 1-2 phòng ngủ, Studio full nội thất cao cấp", count: 12600 },
  { id: "O_GHEP", name: "Tìm bạn ở ghép", slug: "tim-ban-o-ghep", description: "Chia sẻ tiền phòng, kết nối sinh viên và người đi làm văn minh", count: 4320 },
  { id: "NHA_NGUYEN_CAN", name: "Nhà nguyên căn chia phòng", slug: "nha-nguyen-can", description: "Nhà phố, biệt thự nguyên căn cho thuê theo tầng hoặc theo nhóm", count: 5120 },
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

export const PROVINCES = [
  {
    name: "TP. Hồ Chí Minh",
    code: "hcm",
    image: "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=800&q=80",
    totalCount: 52125,
    districts: [
      "Quận 1", "Quận 3", "Quận 4", "Quận 5", "Quận 6", "Quận 7", "Quận 8", "Quận 10", 
      "Quận 11", "Quận 12", "Quận Bình Thạnh", "Quận Gò Vấp", "Quận Tân Bình", "Quận Tân Phú", 
      "Quận Phú Nhuận", "TP. Thủ Đức", "Huyện Bình Chánh", "Huyện Hóc Môn", "Huyện Nhà Bè"
    ]
  },
  {
    name: "Hà Nội",
    code: "hn",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
    totalCount: 38412,
    districts: [
      "Quận Cầu Giấy", "Quận Đống Đa", "Quận Ba Đình", "Quận Hai Bà Trưng", "Quận Hoàng Mai",
      "Quận Thanh Xuân", "Quận Nam Từ Liêm", "Quận Bắc Từ Liêm", "Quận Tây Hồ", "Quận Long Biên", "Quận Hà Đông"
    ]
  },
  {
    name: "Đà Nẵng",
    code: "dn",
    image: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80",
    totalCount: 6984,
    districts: ["Quận Hải Châu", "Quận Thanh Khê", "Quận Sơn Trà", "Quận Ngũ Hành Sơn", "Quận Liên Chiểu", "Quận Cẩm Lệ"]
  },
  {
    name: "Bình Dương",
    code: "bd",
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80",
    totalCount: 4210,
    districts: ["TP. Thủ Dầu Một", "TP. Thuận An", "TP. Dĩ An", "TP. Bến Cát", "TP. Tân Uyên"]
  },
  {
    name: "Cần Thơ",
    code: "ct",
    image: "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=800&q=80",
    totalCount: 2850,
    districts: ["Quận Ninh Kiều", "Quận Bình Thủy", "Quận Cái Răng", "Quận Ô Môn", "Quận Thốt Nốt"]
  }
];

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

