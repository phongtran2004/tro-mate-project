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
  { dbName: 'Quận Tân Phú', province: 'TP. Hồ Chí Minh', patterns: ['tan phu', 'quan tan phu'] },
  { dbName: 'Quận Phú Nhuận', province: 'TP. Hồ Chí Minh', patterns: ['phu nhuan', 'quan phu nhuan'] },
  { dbName: 'Quận Gò Vấp', province: 'TP. Hồ Chí Minh', patterns: ['go vap', 'quan go vap'] },
  { dbName: 'Quận Bình Tân', province: 'TP. Hồ Chí Minh', patterns: ['binh tan', 'quan binh tan'] },
  { dbName: 'Thành phố Thủ Đức', province: 'TP. Hồ Chí Minh', patterns: ['thu duc', 'tp thu duc', 'thanh pho thu duc', 'tp. thu duc', 'quan 2', 'quan 9'] },

  // TP. Hồ Chí Minh — Numbered districts & suburbs
  { dbName: 'Quận 1', province: 'TP. Hồ Chí Minh', patterns: ['quan 1', 'q1', 'q 1', 'q.1'] },
  { dbName: 'Quận 3', province: 'TP. Hồ Chí Minh', patterns: ['quan 3', 'q3', 'q 3', 'q.3'] },
  { dbName: 'Quận 4', province: 'TP. Hồ Chí Minh', patterns: ['quan 4', 'q4', 'q 4', 'q.4'] },
  { dbName: 'Quận 5', province: 'TP. Hồ Chí Minh', patterns: ['quan 5', 'q5', 'q 5', 'q.5'] },
  { dbName: 'Quận 6', province: 'TP. Hồ Chí Minh', patterns: ['quan 6', 'q6', 'q 6', 'q.6'] },
  { dbName: 'Quận 7', province: 'TP. Hồ Chí Minh', patterns: ['quan 7', 'q7', 'q 7', 'q.7'] },
  { dbName: 'Quận 8', province: 'TP. Hồ Chí Minh', patterns: ['quan 8', 'q8', 'q 8', 'q.8'] },
  { dbName: 'Quận 10', province: 'TP. Hồ Chí Minh', patterns: ['quan 10', 'q10', 'q 10', 'q.10'] },
  { dbName: 'Quận 11', province: 'TP. Hồ Chí Minh', patterns: ['quan 11', 'q11', 'q 11', 'q.11'] },
  { dbName: 'Quận 12', province: 'TP. Hồ Chí Minh', patterns: ['quan 12', 'q12', 'q 12', 'q.12'] },
  { dbName: 'Huyện Bình Chánh', province: 'TP. Hồ Chí Minh', patterns: ['binh chanh', 'huyen binh chanh'] },
  { dbName: 'Huyện Hóc Môn', province: 'TP. Hồ Chí Minh', patterns: ['hoc mon', 'huyen hoc mon'] },
  { dbName: 'Huyện Nhà Bè', province: 'TP. Hồ Chí Minh', patterns: ['nha be', 'huyen nha be'] },

  // Hà Nội
  { dbName: 'Quận Cầu Giấy', province: 'Hà Nội', patterns: ['cau giay', 'quan cau giay'] },
  { dbName: 'Quận Đống Đa', province: 'Hà Nội', patterns: ['dong da', 'quan dong da'] },
  { dbName: 'Quận Thanh Xuân', province: 'Hà Nội', patterns: ['thanh xuan', 'quan thanh xuan'] },
  { dbName: 'Quận Hai Bà Trưng', province: 'Hà Nội', patterns: ['hai ba trung', 'quan hai ba trung'] },
  { dbName: 'Quận Nam Từ Liêm', province: 'Hà Nội', patterns: ['nam tu liem', 'quan nam tu liem'] },
  { dbName: 'Quận Bắc Từ Liêm', province: 'Hà Nội', patterns: ['bac tu liem', 'quan bac tu liem'] },
  { dbName: 'Quận Hà Đông', province: 'Hà Nội', patterns: ['ha dong', 'quan ha dong'] },
  { dbName: 'Quận Hoàng Mai', province: 'Hà Nội', patterns: ['hoang mai', 'quan hoang mai'] },
  { dbName: 'Quận Ba Đình', province: 'Hà Nội', patterns: ['ba dinh', 'quan ba dinh'] },
  { dbName: 'Quận Tây Hồ', province: 'Hà Nội', patterns: ['tay ho', 'quan tay ho'] },
  { dbName: 'Quận Long Biên', province: 'Hà Nội', patterns: ['long bien', 'quan long bien'] },
  { dbName: 'Huyện Gia Lâm', province: 'Hà Nội', patterns: ['gia lam', 'huyen gia lam'] },
  { dbName: 'Huyện Đông Anh', province: 'Hà Nội', patterns: ['dong anh', 'huyen dong anh'] },

  // Đà Nẵng
  { dbName: 'Quận Hải Châu', province: 'Đà Nẵng', patterns: ['hai chau', 'quan hai chau'] },
  { dbName: 'Quận Liên Chiểu', province: 'Đà Nẵng', patterns: ['lien chieu', 'quan lien chieu'] },
  { dbName: 'Quận Ngũ Hành Sơn', province: 'Đà Nẵng', patterns: ['ngu hanh son', 'quan ngu hanh son'] },
  { dbName: 'Quận Sơn Trà', province: 'Đà Nẵng', patterns: ['son tra', 'quan son tra'] },
  { dbName: 'Quận Cẩm Lệ', province: 'Đà Nẵng', patterns: ['cam le', 'quan cam le'] },
  { dbName: 'Quận Thanh Khê', province: 'Đà Nẵng', patterns: ['thanh khe', 'quan thanh khe'] },

  // Cần Thơ
  { dbName: 'Quận Ninh Kiều', province: 'Cần Thơ', patterns: ['ninh kieu', 'quan ninh kieu'] },
  { dbName: 'Quận Cái Răng', province: 'Cần Thơ', patterns: ['cai rang', 'quan cai rang'] },
  { dbName: 'Quận Bình Thủy', province: 'Cần Thơ', patterns: ['binh thuy', 'quan binh thuy'] },

  // Bình Dương
  { dbName: 'TP. Thủ Dầu Một', province: 'Bình Dương', patterns: ['thu dau mot', 'tp thu dau mot'] },
  { dbName: 'TP. Thuận An', province: 'Bình Dương', patterns: ['thuan an', 'tp thuan an'] },
  { dbName: 'TP. Dĩ An', province: 'Bình Dương', patterns: ['di an', 'tp di an'] },
  { dbName: 'TP. Bến Cát', province: 'Bình Dương', patterns: ['ben cat', 'tp ben cat'] },
  { dbName: 'TP. Tân Uyên', province: 'Bình Dương', patterns: ['tan uyen', 'tp tan uyen'] },

  // Đồng Nai
  { dbName: 'TP. Biên Hòa', province: 'Đồng Nai', patterns: ['bien hoa', 'tp bien hoa'] },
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
  { dbName: 'Bình Dương', patterns: ['binh duong', 'bd'] },
  { dbName: 'Cần Thơ', patterns: ['can tho', 'ct'] },
  { dbName: 'Đồng Nai', patterns: ['dong nai'] },
  { dbName: 'Hải Phòng', patterns: ['hai phong', 'hp'] },
  { dbName: 'Thừa Thiên Huế', patterns: ['hue', 'thua thien hue'] },
  { dbName: 'Khánh Hòa', patterns: ['khanh hoa', 'nha trang'] },
  { dbName: 'Lâm Đồng', patterns: ['lam dong', 'da lat'] },
  { dbName: 'Bà Rịa - Vũng Tàu', patterns: ['vung tau', 'ba ria vung tau'] },
  { dbName: 'Thái Nguyên', patterns: ['thai nguyen'] },
  { dbName: 'Hà Tĩnh', patterns: ['ha tinh', 'tp ha tinh'] },
  { dbName: 'Nghệ An', patterns: ['nghe an', 'vinh', 'tp vinh'] },
  { dbName: 'Bình Định', patterns: ['binh dinh', 'quy nhon'] },
  { dbName: 'Tiền Giang', patterns: ['tien giang', 'my tho'] },
  { dbName: 'An Giang', patterns: ['an giang', 'long xuyen'] },
  { dbName: 'Bắc Ninh', patterns: ['bac ninh'] },
  { dbName: 'Quảng Ninh', patterns: ['quang ninh', 'ha long'] },
  { dbName: 'Hải Dương', patterns: ['hai duong'] },
  { dbName: 'Hưng Yên', patterns: ['hung yen', 'my hao', 'pho noi'] },
  { dbName: 'Vĩnh Phúc', patterns: ['vinh phuc', 'vinh yen'] },
  { dbName: 'Nam Định', patterns: ['nam dinh'] },
  { dbName: 'Thái Bình', patterns: ['thai binh'] },
  { dbName: 'Phú Thọ', patterns: ['phu tho', 'viet tri'] },
  { dbName: 'Thanh Hóa', patterns: ['thanh hoa', 'tp thanh hoa'] },
  { dbName: 'Quảng Nam', patterns: ['quang nam', 'tam ky', 'hoi an'] },
  { dbName: 'Quảng Ngãi', patterns: ['quang ngai'] },
  { dbName: 'Phú Yên', patterns: ['phu yen', 'tuy hoa'] },
  { dbName: 'Bình Thuận', patterns: ['binh thuan', 'phan thiet'] },
  { dbName: 'Đắk Lắk', patterns: ['dak lak', 'daklak', 'buon ma thuot', 'bmt'] },
  { dbName: 'Gia Lai', patterns: ['gia lai', 'pleiku'] },
  { dbName: 'Tây Ninh', patterns: ['tay ninh'] },
  { dbName: 'Bình Phước', patterns: ['binh phuoc', 'dong xoai'] },
  { dbName: 'Long An', patterns: ['long an', 'tan an', 'ben luc', 'duc hoa'] },
  { dbName: 'Vĩnh Long', patterns: ['vinh long'] },
  { dbName: 'Trà Vinh', patterns: ['tra vinh'] },
  { dbName: 'Kiên Giang', patterns: ['kien giang', 'rach gia', 'phu quoc'] },
  { dbName: 'Đồng Tháp', patterns: ['dong thap', 'cao lanh', 'sa dec'] },
  { dbName: 'Bến Tre', patterns: ['ben tre'] },
  { dbName: 'Bạc Liêu', patterns: ['bac lieu'] },
  { dbName: 'Cà Mau', patterns: ['ca mau'] },
  { dbName: 'Ninh Bình', patterns: ['ninh binh'] },
  { dbName: 'Lào Cai', patterns: ['lao cai', 'sa pa', 'sapa'] },
  { dbName: 'Sơn La', patterns: ['son la'] },
  { dbName: 'Lạng Sơn', patterns: ['lang son'] },
  { dbName: 'Hòa Bình', patterns: ['hoa binh'] },
  { dbName: 'Tuyên Quang', patterns: ['tuyen quang'] },
  { dbName: 'Hà Nam', patterns: ['ha nam', 'phu ly'] },
  { dbName: 'Quảng Trị', patterns: ['quang tri', 'dong ha'] },
  { dbName: 'Quảng Bình', patterns: ['quang binh', 'dong hoi'] },
  { dbName: 'Sóc Trăng', patterns: ['soc trang'] },
  { dbName: 'Hậu Giang', patterns: ['hau giang', 'vi thanh'] },
  { dbName: 'Kon Tum', patterns: ['kon tum', 'kontum'] },
  { dbName: 'Đắk Nông', patterns: ['dak nong', 'daknong', 'gia nghia'] },
  { dbName: 'Ninh Thuận', patterns: ['ninh thuan', 'phan rang'] },
  { dbName: 'Yên Bái', patterns: ['yen bai'] },
  { dbName: 'Bắc Giang', patterns: ['bac giang'] },
  { dbName: 'Bắc Kạn', patterns: ['bac kan'] },
  { dbName: 'Cao Bằng', patterns: ['cao bang'] },
  { dbName: 'Hà Giang', patterns: ['ha giang'] },
  { dbName: 'Điện Biên', patterns: ['dien bien', 'dien bien phu'] },
  { dbName: 'Lai Châu', patterns: ['lai chau'] },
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
  'khoang',
  // Từ bổ nghĩa trong câu tìm kiếm tự nhiên ("chỉ 5.3 triệu/tháng")
  // không mang thêm ngữ nghĩa nội dung sau khi giá đã được extract.
  'chi',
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
