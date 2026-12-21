export type VIPTier = "NORMAL" | "VIP_SILVER" | "VIP_GOLD" | "VIP_DIAMOND";

export type ListingStatus = 
  | "ALL"
  | "DRAFT"            // Nháp / Chờ thanh toán
  | "PENDING"          // Chờ duyệt
  | "PUBLISHED"        // Đang hiển thị
  | "REJECTED"         // Không duyệt
  | "HIDDEN"           // Đã hạ
  | "EXPIRED";         // Hết hạn

export type RoomCategory = 
  | "PHONG_TRO"       // Phòng trọ khép kín / truyền thống
  | "CAN_HO_MINI"     // Căn hộ mini / Studio full nội thất
  | "KTX_SLEEPBOX"    // Ký túc xá / Sleepbox cao cấp
  | "O_GHEP";         // Tìm bạn ở ghép

export interface Amenity {
  id: string;
  name: string;
  iconName: string;
  category: "INTERIOR" | "FACILITY" | "POLICY";
}

export interface ListingPrice {
  monthly: number;        // VNĐ/tháng
  deposit?: number;       // Tiền cọc (VNĐ)
  electricity?: number;   // VNĐ/kWh
  water?: number;         // VNĐ/tháng hoặc m3
  internet?: number;      // VNĐ/tháng
  serviceFee?: number;    // Phí dịch vụ/vệ sinh
}

export interface LandlordContact {
  id: string;
  name: string;
  avatar?: string;
  phoneNumber: string;
  zaloNumber?: string;
  isVerified: boolean;
  joinDate?: string;
  activeListingsCount?: number;
  responseRate?: number; // % phản hồi
}

export interface ListingLocation {
  province: string;     // Tỉnh / Thành phố (TP.HCM, Hà Nội,...)
  district: string;     // Quận / Huyện (Quận 1, Cầu Giấy,...)
  ward: string;         // Phường / Xã
  street: string;       // Tên đường & số nhà
  fullAddress: string;  // Địa chỉ đầy đủ hiển thị
  coordinates: {
    lat: number;
    lng: number;
  };
  /** Tọa độ GPS thực tế từ database (null nếu chỉ là fallback từ district centroid) */
  rawCoordinates?: { lat: number; lng: number } | null;
  nearbyLandmarks?: string[]; // Gần ĐH Bách Khoa, Bến xe Miền Đông,...
}

export interface ListingPerformance {
  views: number;
  leadsCount: number;
  savedCount: number;
  rankPosition?: number;
  rankTotal?: number;
}

export interface RoomListing {
  /** Lý do tin này được gợi ý cho người dùng (chỉ có ở các mục gợi ý). */
  recommendationReason?: string;
  id: string;
  slug: string;
  title: string;
  description: string;
  category: RoomCategory;
  price: ListingPrice;
  area: number; // m²
  capacity?: number; // Số người ở tối đa
  bedroomsCount?: number;
  bathroomsCount?: number;
  floor?: number;
  totalFloors?: number;
  
  // Property & Room references (for edit mode)
  propertyId?: string;
  propertyName?: string;
  roomId?: string;
  roomNumber?: string;
  
  images: string[];
  videoUrl?: string;
  videoThumbnail?: string;
  
  location: ListingLocation;
  amenities: string[]; // List of amenity IDs
  
  vipTier: VIPTier;
  isVerified: boolean; // Nhãn "XÁC THỰC"
  verificationStatus?: 'NONE' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  verificationNote?: string | null;
  verificationSubmittedAt?: string | null;
  verificationRejectionReason?: string | null;
  isDirectOwner: boolean; // Chính chủ
  
  status: ListingStatus;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Thời điểm tin được đăng hoặc đăng lại gần nhất (dùng để hiển thị "x phút trước"). */
  postedAt?: string;
  expiresAt: string;
  autoRenew?: boolean;
  autoRepostEnabled?: boolean;
  /** Thời điểm hệ thống hỏi "phòng còn trống không?" mà chủ trọ chưa trả lời. */
  availabilityAskedAt?: string | null;
  /** Tình trạng cho thuê của phòng (chủ trọ ghi nhận khi chốt khách / trả phòng). */
  roomStatus?: 'VACANT' | 'OCCUPIED';
  roomOccupiedAt?: string | null;
  
  // Spotlight Boost (Cơ chế 1)
  isSpotlight?: boolean;
  spotlightExpiresAt?: string | null;
  spotlightRemainingSeconds?: number;
  boostCount?: number;
  lastRepostedAt?: string | null;

  landlord: LandlordContact;
  performance: ListingPerformance;
}

export interface BoostQuotaResponse {
  freeBoostsLimit: number;
  freeBoostsUsedToday: number;
  freeBoostsUsed?: number;
  freeBoostsRemaining: number;
  walletBalance: number;
  standardPrice: number;
  durationMinutes: number;
  quotaPeriod?: 'day' | 'month';
  isMember?: boolean;
}

export interface BoostListingResponse {
  success: boolean;
  message: string;
  listingId: string;
  spotlightExpiresAt: string;
  remainingSeconds: number;
  boostCount: number;
  isFree: boolean;
  cost: number;
}

