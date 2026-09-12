import { RoomType, RentalType } from '@prisma/client';

/**
 * Search Configuration & Constants
 *
 * Tập trung tất cả constants, synonym dictionaries, và config
 * cho search parser tại một nơi để dễ maintain và điều chỉnh.
 */

// ═══════════════════════════════════════════════════
//  PRICE CONFIGURATION
// ═══════════════════════════════════════════════════

/** Tolerance ±20% cho target price (khi user nói "4 triệu" → 3.2m - 4.8m) */
export const PRICE_TARGET_TOLERANCE = 0.20;

// ═══════════════════════════════════════════════════
//  RELEVANCE CONFIGURATION
// ═══════════════════════════════════════════════════

/** Minimum relevance score để listing xuất hiện trong kết quả text search */
export const RELEVANCE_THRESHOLD = 2;

/** Relevance scoring weights */
export const RELEVANCE_WEIGHTS = {
  EXACT_TITLE_PHRASE: 15,
  TITLE_TOKEN: 10,
  DISTRICT: 8,
  WARD: 6,
  PROPERTY_NAME: 5,
  ADDRESS: 4,
  AMENITY: 7,
  DESCRIPTION: 2,
  VIP_DIAMOND_BOOST: 20,
  VIP_GOLD_BOOST: 12,
  VIP_SILVER_BOOST: 6,
  VERIFIED_BOOST: 10,
} as const;

// ═══════════════════════════════════════════════════
//  ROOM TYPE SYNONYMS
// ═══════════════════════════════════════════════════

/**
 * Map từ normalized keyword → RoomType enum.
 * Phrases dài hơn phải đứng trước để match trước.
 */
export const ROOM_TYPE_SYNONYMS: Array<{
  patterns: string[];
  roomType: RoomType;
  rentalType?: RentalType;
}> = [
  // Multi-word patterns first
  {
    patterns: ['can ho mini', 'can ho dich vu', 'chung cu mini'],
    roomType: RoomType.APARTMENT,
  },
  {
    patterns: ['nha nguyen can', 'nguyen can'],
    roomType: RoomType.HOUSE,
  },
  {
    patterns: ['ky tuc xa', 'ki tuc xa'],
    roomType: RoomType.DORMITORY,
  },
  {
    patterns: ['o ghep', 'tim ban o ghep', 'share phong'],
    roomType: RoomType.HOUSE,
    rentalType: RentalType.SHARED,
  },
  {
    patterns: ['sleep box', 'sleepbox'],
    roomType: RoomType.SLEEPBOX,
  },
  // Single-word patterns
  {
    patterns: ['studio'],
    roomType: RoomType.STUDIO,
  },
  {
    patterns: ['apartment'],
    roomType: RoomType.APARTMENT,
  },
  {
    patterns: ['ktx', 'dorm'],
    roomType: RoomType.DORMITORY,
  },
  {
    patterns: ['phong tro'],
    roomType: RoomType.HOUSE,
  },
];

// ═══════════════════════════════════════════════════
//  AMENITY SYNONYMS
// ═══════════════════════════════════════════════════

/**
 * Map từ normalized keyword → Amenity name (đúng trong DB).
 * Mỗi entry: { dbName: tên chính xác trong DB, patterns: các cách viết thường gặp }
 */
export const AMENITY_SYNONYMS: Array<{
  dbName: string;
  patterns: string[];
}> = [
  {
    dbName: 'Wifi tốc độ cao',
    patterns: ['wifi', 'internet', 'mang', 'wi-fi', 'wi fi'],
  },
  {
    dbName: 'Điều hòa / Máy lạnh',
    patterns: ['may lanh', 'dieu hoa', 'dieu hoa may lanh', 'air conditioner', 'air con'],
  },
  {
    dbName: 'Máy giặt chung',
    patterns: ['may giat chung'],
  },
  {
    dbName: 'Chỗ để xe máy',
    patterns: ['cho de xe', 'giu xe', 'bai xe', 'de xe', 'gui xe'],
  },
  {
    dbName: 'Thang máy',
    patterns: ['thang may', 'elevator', 'lift'],
  },
  {
    dbName: 'Tủ lạnh',
    patterns: ['tu lanh'],
  },
  {
    dbName: 'Vệ sinh khép kín',
    patterns: ['khep kin', 'khep kinh', 'wc rieng', 'toilet rieng', 've sinh rieng', 'vs rieng', 'nha ve sinh rieng', 'khep'],
  },
  {
    dbName: 'Khóa vân tay / Thẻ từ',
    patterns: ['khoa van tay', 'the tu', 'van tay', 'smart lock'],
  },
  {
    dbName: 'Camera an ninh 24/7',
    patterns: ['camera', 'an ninh'],
  },
  {
    dbName: 'Gác lửng / Gác xép',
    patterns: ['gac lung', 'gac xep', 'gac', 'loft'],
  },
  {
    dbName: 'Bình nóng lạnh',
    patterns: ['binh nong lanh', 'nong lanh', 'nuoc nong', 'nong lang'],
  },
  {
    dbName: 'Ban công / Sân phơi',
    patterns: ['ban cong', 'san phoi', 'balcony'],
  },
  {
    dbName: 'Bếp riêng',
    patterns: ['bep rieng', 'nau an'],
  },
  {
    dbName: 'Tivi',
    patterns: ['tivi', 'tv', 'ti vi'],
  },
  {
    dbName: 'Máy giặt riêng',
    patterns: ['may giat rieng', 'may giat'],
  },
  {
    dbName: 'Giường + Nệm',
    patterns: ['giuong', 'nem', 'giuong nem'],
  },
  {
    dbName: 'Tủ quần áo',
    patterns: ['tu quan ao'],
  },
  {
    dbName: 'Bàn học / Bàn làm việc',
    patterns: ['ban hoc', 'ban lam viec'],
  },
];

// ═══════════════════════════════════════════════════
//  DISTRICT SYNONYMS
// ═══════════════════════════════════════════════════

/**
 * Map từ normalized keyword → district name (đúng trong DB).
 * Patterns dài hơn đứng trước để match ưu tiên.
 */
export const DISTRICT_SYNONYMS: Array<{
  dbName: string;
  province: string;
  patterns: string[];
}> = [
  // TP. Hồ Chí Minh — Named districts
  { dbName: 'Quận Bình Thạnh', province: 'TP. Hồ Chí Minh', patterns: ['binh thanh', 'quan binh thanh'] },
  { dbName: 'Quận Tân Bình', province: 'TP. Hồ Chí Minh', patterns: ['tan binh', 'quan tan binh'] },
  { dbName: 'Quận Phú Nhuận', province: 'TP. Hồ Chí Minh', patterns: ['phu nhuan', 'quan phu nhuan'] },
  { dbName: 'Quận Gò Vấp', province: 'TP. Hồ Chí Minh', patterns: ['go vap', 'quan go vap'] },
  { dbName: 'Quận Bình Tân', province: 'TP. Hồ Chí Minh', patterns: ['binh tan', 'quan binh tan'] },
  { dbName: 'Thành phố Thủ Đức', province: 'TP. Hồ Chí Minh', patterns: ['thu duc', 'tp thu duc', 'thanh pho thu duc', 'tp. thu duc'] },

  // TP. Hồ Chí Minh — Numbered districts
  { dbName: 'Quận 1', province: 'TP. Hồ Chí Minh', patterns: ['quan 1', 'q1', 'q 1', 'q.1'] },
  { dbName: 'Quận 3', province: 'TP. Hồ Chí Minh', patterns: ['quan 3', 'q3', 'q 3', 'q.3'] },
  { dbName: 'Quận 7', province: 'TP. Hồ Chí Minh', patterns: ['quan 7', 'q7', 'q 7', 'q.7'] },
  { dbName: 'Quận 10', province: 'TP. Hồ Chí Minh', patterns: ['quan 10', 'q10', 'q 10', 'q.10'] },
  { dbName: 'Quận 12', province: 'TP. Hồ Chí Minh', patterns: ['quan 12', 'q12', 'q 12', 'q.12'] },

  // Hà Nội
  { dbName: 'Quận Đống Đa', province: 'Hà Nội', patterns: ['dong da', 'quan dong da'] },
  { dbName: 'Quận Thanh Xuân', province: 'Hà Nội', patterns: ['thanh xuan', 'quan thanh xuan'] },
  { dbName: 'Quận Hai Bà Trưng', province: 'Hà Nội', patterns: ['hai ba trung', 'quan hai ba trung'] },

  // Đà Nẵng
  { dbName: 'Quận Hải Châu', province: 'Đà Nẵng', patterns: ['hai chau', 'quan hai chau'] },

  // Cần Thơ
  { dbName: 'Quận Ninh Kiều', province: 'Cần Thơ', patterns: ['ninh kieu', 'quan ninh kieu'] },
];

// ═══════════════════════════════════════════════════
//  PROVINCE SYNONYMS
// ═══════════════════════════════════════════════════

export const PROVINCE_SYNONYMS: Array<{
  dbName: string;
  patterns: string[];
}> = [
  { dbName: 'TP. Hồ Chí Minh', patterns: ['tphcm', 'tp hcm', 'tp.hcm', 'ho chi minh', 'sai gon', 'tp. ho chi minh', 'thanh pho ho chi minh'] },
  { dbName: 'Hà Nội', patterns: ['ha noi', 'hn'] },
  { dbName: 'Đà Nẵng', patterns: ['da nang', 'dn'] },
  { dbName: 'Cần Thơ', patterns: ['can tho', 'ct'] },
];

// ═══════════════════════════════════════════════════
//  STOP WORDS
// ═══════════════════════════════════════════════════

/**
 * Từ chức năng không có giá trị tìm kiếm — loại sau khi extract concepts.
 * KHÔNG loại nếu thuộc phrase có ý nghĩa (ví dụ "phòng trọ", "nhà nguyên căn").
 */
export const STOP_WORDS = new Set([
  'tim', 'cho', 'toi', 'co', 'muon', 'can', 'mot', 'o', 'thue',
  'cho thue', 'tai', 'voi', 'va', 'cua', 'la', 'nay', 'kia',
  'duoc', 'nhung', 'ma', 'thi', 'de', 'cac', 'nhu',
  'bao', 'nhieu', 'nao', 'gi', 'day', 'khi', 'vay',
  'gia', 'phong', 'khoang', 'gan',
]);

// ═══════════════════════════════════════════════════
//  PRICE KEYWORDS
// ═══════════════════════════════════════════════════

/** Từ khóa chỉ "dưới" / max price */
export const PRICE_BELOW_KEYWORDS = ['duoi', 'khong qua', 'toi da', 'max', 'duoi muc', 'be hon'];

/** Từ khóa chỉ "trên" / min price */
export const PRICE_ABOVE_KEYWORDS = ['tren', 'tu', 'it nhat', 'min', 'hon', 'toi thieu'];

/** Từ khóa chỉ "đến" / range separator */
export const PRICE_RANGE_KEYWORDS = ['den', 'toi', '-'];

/** Đơn vị tiền */
export const PRICE_UNITS: Array<{ pattern: string; multiplier: number }> = [
  { pattern: 'trieu', multiplier: 1_000_000 },
  { pattern: 'tr', multiplier: 1_000_000 },
  { pattern: 'nghìn', multiplier: 1_000 },
  { pattern: 'nghin', multiplier: 1_000 },
  { pattern: 'k', multiplier: 1_000 },
];
