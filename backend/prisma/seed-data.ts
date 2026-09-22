/**
 * ============================================================
 * Trọ Mate — Bulk Seed Data Generator
 * ============================================================
 * Sinh dữ liệu mẫu thực tế cho ~120 listings, 40 properties,
 * 15 owners, 40 renters, 18 amenities.
 * Sử dụng: import trong seed.ts → gọi hàm generate.
 * ============================================================
 */

import {
  RoomType,
  RentalType,
  ListingStatus,
  InteractionType,
  UserRole,
  ListingPackageTier,
  RecommendationStatus,
  ReportReason,
} from '@prisma/client';

// ─────────────────────────────────────────────────
//  TYPES
// ─────────────────────────────────────────────────

export interface UserSeedData {
  fullName: string;
  email: string;
  phone: string;
}

export interface ImageSeed {
  imageUrl: string;
  isCover: boolean;
  sortOrder: number;
}

export interface ListingSeed {
  title: string;
  description: string;
  rentalPrice: number;
  deposit: number;
  availableFrom: Date;
  status: ListingStatus;
  vipTier: ListingPackageTier;
  priorityLevel: number;
  packageExpiredAt?: Date;
  images: ImageSeed[];
}

export interface RoomSeed {
  roomNumber: string;
  floor: number;
  area: number;
  maxOccupants: number;
  roomType: RoomType;
  rentalType: RentalType;
  amenityNames: string[];
  listing?: ListingSeed;
}

export interface PropertySeed {
  name: string;
  description: string;
  address: string;
  ward: string;
  district: string;
  province: string;
  latitude: number;
  longitude: number;
  ownerIndex: number; // index vào mảng owners (0 = testOwner)
  rooms: RoomSeed[];
}

// ─────────────────────────────────────────────────
//  CLOUDINARY IMAGE URLS
// ─────────────────────────────────────────────────

const IMG = {
  // ─── Original 9 images ───
  studio_q5:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151947/tro-mate/listings/flh8az9y9jwqut0fd15t.jpg',
  sleepbox:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151948/tro-mate/listings/ydgjfsdkmflmqw3h0o5n.jpg',
  apartment_q1:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151950/tro-mate/listings/x3og2lhhqbr9pzj7b73e.jpg',
  room_hanoi:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151952/tro-mate/listings/drsiockod9ptzid5voea.jpg',
  room_thuduc:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151953/tro-mate/listings/sxnkr9lfcmlcf2ijjvwb.jpg',
  room_tanbinh:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151955/tro-mate/listings/jymfvgnqpxycsv2j7x4l.jpg',
  kitchen:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151957/tro-mate/listings/cojsa8vurzpmy0j1mht4.jpg',
  bathroom:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151958/tro-mate/listings/vpdob7e3hyiqfno9w6en.jpg',
  exterior:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151960/tro-mate/listings/sydiuweas1lhtttvikrc.jpg',
  // ─── New 15 images (diverse room/building types) ───
  studio_modern:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153746/tro-mate/listings/hpdbldyeu0dcgkgaip5u.jpg',
  mezzanine_loft:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153748/tro-mate/listings/fdaoyrpzh2q2vlg1enii.jpg',
  room_budget:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153749/tro-mate/listings/mcfbzftbnouwtrhxlxn5.jpg',
  apt_luxury:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153751/tro-mate/listings/kuwgwike7nrtp4kxclgb.jpg',
  sleepbox_pod:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153753/tro-mate/listings/yxrmrpa6k6nhfysjgcjm.jpg',
  dorm_bunks:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153754/tro-mate/listings/px04fdexd4wycsdseoir.jpg',
  kitchen_compact:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153756/tro-mate/listings/bxt1y6sdrx17bp8lumxd.jpg',
  bathroom_modern:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153757/tro-mate/listings/jkbdmp4r2nfsnujx4dvw.jpg',
  balcony:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153759/tro-mate/listings/clzperb0ldewnfj69dqb.jpg',
  building_alley:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153760/tro-mate/listings/koxlaekzmmywewe4t6vl.jpg',
  parking:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153762/tro-mate/listings/qszh7uzgrony6ejs7hqs.jpg',
  room_furnished:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153764/tro-mate/listings/oklitzpegzle4gprwgw2.jpg',
  apt_bedroom:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153766/tro-mate/listings/wryo0twjnonz6fezerm8.jpg',
  common_area:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153767/tro-mate/listings/ei0g9bnt64zqqchhn2j0.jpg',
  building_modern:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789153768/tro-mate/listings/wzpieani4awasgc6ofne.jpg',
  // ─── New 18 images (batch 2 — diverse scenes) ───
  room_clean_modern:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155425/tro-mate/listings/room_clean_modern.jpg',
  studio_loft_cozy:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155426/tro-mate/listings/studio_loft_cozy.jpg',
  room_balcony_view:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155427/tro-mate/listings/room_balcony_view.jpg',
  apartment_living:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155428/tro-mate/listings/apartment_living.jpg',
  dorm_room_shared:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155429/tro-mate/listings/dorm_room_shared.jpg',
  sleepbox_capsule:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155430/tro-mate/listings/sleepbox_capsule.jpg',
  kitchen_full:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155431/tro-mate/listings/kitchen_full.jpg',
  bathroom_tiled:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155432/tro-mate/listings/bathroom_tiled.jpg',
  building_entrance:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155433/tro-mate/listings/building_entrance.jpg',
  room_double_bed:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155434/tro-mate/listings/room_double_bed.jpg',
  building_rooftop:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155436/tro-mate/listings/building_rooftop.jpg',
  room_minimal_white:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155437/tro-mate/listings/room_minimal_white.jpg',
  parking_motorbike:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155438/tro-mate/listings/parking_motorbike.jpg',
  hallway_corridor:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155439/tro-mate/listings/hallway_corridor.jpg',
  room_budget_basic:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155440/tro-mate/listings/room_budget_basic.jpg',
  apt_kitchen_modern:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155441/tro-mate/listings/apt_kitchen_modern.jpg',
  building_facade:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155442/tro-mate/listings/building_facade.jpg',
  laundry_shared:
    'https://res.cloudinary.com/di0mexkyu/image/upload/v1789155443/tro-mate/listings/laundry_shared.jpg',
};

// ─────────────────────────────────────────────────
//  SEEDED PRNG (deterministic output)
// ─────────────────────────────────────────────────

function createRng(seed: number) {
  let s = seed;
  return {
    next(): number {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    },
    int(min: number, max: number): number {
      return Math.floor(this.next() * (max - min + 1)) + min;
    },
    pick<T>(arr: T[]): T {
      return arr[this.int(0, arr.length - 1)];
    },
    shuffle<T>(arr: T[]): T[] {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = this.int(0, i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    pickN<T>(arr: T[], n: number): T[] {
      return this.shuffle(arr).slice(0, Math.min(n, arr.length));
    },
  };
}

// ─────────────────────────────────────────────────
//  ADDITIONAL USERS
// ─────────────────────────────────────────────────

export const ADDITIONAL_OWNERS: UserSeedData[] = [
  { fullName: 'Lê Minh Tuấn', email: 'le.tuan@tromate.vn', phone: '0934567891' },
  { fullName: 'Phạm Thị Hồng', email: 'pham.hong@tromate.vn', phone: '0945678902' },
  { fullName: 'Trần Đức Anh', email: 'tran.anh@tromate.vn', phone: '0956789013' },
  { fullName: 'Nguyễn Hải Yến', email: 'nguyen.yen@tromate.vn', phone: '0967890124' },
  { fullName: 'Võ Văn Hùng', email: 'vo.hung@tromate.vn', phone: '0978901235' },
  { fullName: 'Đặng Thị Mai', email: 'dang.mai@tromate.vn', phone: '0989012346' },
  { fullName: 'Bùi Quốc Bảo', email: 'bui.bao@tromate.vn', phone: '0390123457' },
  { fullName: 'Hoàng Văn Nam', email: 'hoang.nam@tromate.vn', phone: '0701234568' },
  { fullName: 'Ngô Thị Linh', email: 'ngo.linh@tromate.vn', phone: '0812345679' },
  { fullName: 'Đỗ Minh Khang', email: 'do.khang@tromate.vn', phone: '0823456780' },
  { fullName: 'Huỳnh Thị Ngọc', email: 'huynh.ngoc@tromate.vn', phone: '0784567891' },
  { fullName: 'Phan Văn Đạt', email: 'phan.dat@tromate.vn', phone: '0795678902' },
];

export const ADDITIONAL_RENTERS: UserSeedData[] = [
  { fullName: 'Nguyễn Minh Phúc', email: 'phuc.nguyen@student.vn', phone: '0361234567' },
  { fullName: 'Trần Thị Hương', email: 'huong.tran@student.vn', phone: '0372345678' },
  { fullName: 'Lê Hoàng Long', email: 'long.le@student.vn', phone: '0383456789' },
  { fullName: 'Phạm Thùy Dung', email: 'dung.pham@student.vn', phone: '0394567890' },
  { fullName: 'Đặng Văn Hải', email: 'hai.dang@student.vn', phone: '0705678901' },
  { fullName: 'Vũ Thị Ngân', email: 'ngan.vu@student.vn', phone: '0716789012' },
  { fullName: 'Bùi Thanh Tâm', email: 'tam.bui@student.vn', phone: '0727890123' },
  { fullName: 'Ngô Quốc Khánh', email: 'khanh.ngo@student.vn', phone: '0738901234' },
  { fullName: 'Hoàng Anh Thư', email: 'thu.hoang@student.vn', phone: '0749012345' },
  { fullName: 'Đỗ Bá Dũng', email: 'dung.do@student.vn', phone: '0850123456' },
  { fullName: 'Trịnh Thị Lan', email: 'lan.trinh@student.vn', phone: '0861234567' },
  { fullName: 'Đinh Quang Huy', email: 'huy.dinh@student.vn', phone: '0872345678' },
  { fullName: 'Lý Thị Thanh', email: 'thanh.ly@student.vn', phone: '0883456789' },
  { fullName: 'Trương Minh Đức', email: 'duc.truong@student.vn', phone: '0894567890' },
  { fullName: 'Mai Thị Quỳnh', email: 'quynh.mai@student.vn', phone: '0335678901' },
  { fullName: 'Tạ Văn Sơn', email: 'son.ta@student.vn', phone: '0346789012' },
  { fullName: 'Phan Thị Diệu', email: 'dieu.phan@student.vn', phone: '0357890123' },
  { fullName: 'Lương Đình Khải', email: 'khai.luong@student.vn', phone: '0368901234' },
  { fullName: 'Chu Thị Mỹ', email: 'my.chu@student.vn', phone: '0379012345' },
  { fullName: 'Dương Trọng Nghĩa', email: 'nghia.duong@student.vn', phone: '0780123456' },
  { fullName: 'Hồ Thị Uyên', email: 'uyen.ho@student.vn', phone: '0791234567' },
  { fullName: 'Tô Đức Trí', email: 'tri.to@student.vn', phone: '0302345678' },
  { fullName: 'Lại Thanh Hà', email: 'ha.lai@student.vn', phone: '0313456789' },
  { fullName: 'Phùng Minh Quân', email: 'quan.phung@student.vn', phone: '0324567890' },
  { fullName: 'Kiều Thị Hạnh', email: 'hanh.kieu@student.vn', phone: '0765678901' },
  { fullName: 'Cao Bá Phong', email: 'phong.cao@student.vn', phone: '0776789012' },
  { fullName: 'Lưu Ngọc Bích', email: 'bich.luu@student.vn', phone: '0787890123' },
  { fullName: 'Tăng Anh Kiệt', email: 'kiet.tang@student.vn', phone: '0698901234' },
  { fullName: 'Thái Thị Vy', email: 'vy.thai@student.vn', phone: '0899012345' },
  { fullName: 'Giang Minh Trí', email: 'tri.giang@student.vn', phone: '0580123456' },
  { fullName: 'Quách Thị Diễm', email: 'diem.quach@student.vn', phone: '0591234567' },
  { fullName: 'Từ Đức Mạnh', email: 'manh.tu@student.vn', phone: '0562345678' },
  { fullName: 'Hà Thanh Ngọc', email: 'ngoc.ha@student.vn', phone: '0573456789' },
  { fullName: 'La Minh Hiếu', email: 'hieu.la@student.vn', phone: '0854567890' },
  { fullName: 'Mạc Thị Kim', email: 'kim.mac@student.vn', phone: '0565678901' },
  { fullName: 'Đoàn Quốc Vinh', email: 'vinh.doan@student.vn', phone: '0576789012' },
  { fullName: 'Trịnh Bảo Ngọc', email: 'bngoc.trinh@student.vn', phone: '0587890123' },
  { fullName: 'Lâm Quang Huy', email: 'huy.lam@student.vn', phone: '0598901234' },
  { fullName: 'Ông Minh Châu', email: 'chau.ong@student.vn', phone: '0549012345' },
  { fullName: 'Nguyễn Thế Vinh', email: 'vinh.nguyen@student.vn', phone: '0530123456' },
];

// ─────────────────────────────────────────────────
//  ADDITIONAL AMENITIES (10 hiện có → 18 tổng)
// ─────────────────────────────────────────────────

export const ADDITIONAL_AMENITIES = [
  { name: 'Bình nóng lạnh', iconUrl: 'water-heater' },
  { name: 'Ban công / Sân phơi', iconUrl: 'balcony' },
  { name: 'Bếp riêng', iconUrl: 'kitchen' },
  { name: 'Tivi', iconUrl: 'tv' },
  { name: 'Máy giặt riêng', iconUrl: 'private-washer' },
  { name: 'Giường + Nệm', iconUrl: 'bed' },
  { name: 'Tủ quần áo', iconUrl: 'wardrobe' },
  { name: 'Bàn học / Bàn làm việc', iconUrl: 'desk' },
];

// ─────────────────────────────────────────────────
//  DISTRICT TEMPLATES
// ─────────────────────────────────────────────────

interface DistrictDef {
  district: string;
  province: string;
  wards: string[];
  streets: string[];
  lat: number;
  lng: number;
  priceMin: number;
  priceMax: number;
  landmarks: string[];
  propertyCount: number;
}

const DISTRICTS: DistrictDef[] = [
  // ─── TP. HỒ CHÍ MINH ───
  {
    district: 'Quận 1', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Bến Nghé', 'Phường Bến Thành', 'Phường Cầu Ông Lãnh', 'Phường Nguyễn Cư Trinh', 'Phường Phạm Ngũ Lão'],
    streets: ['Nguyễn Huệ', 'Lê Lai', 'Lý Tự Trọng', 'Cống Quỳnh', 'Trần Hưng Đạo'],
    lat: 10.776, lng: 106.700, priceMin: 4500000, priceMax: 9000000,
    landmarks: ['ĐH Khoa học Tự nhiên', 'chợ Bến Thành', 'Bitexco Financial Tower'],
    propertyCount: 2,
  },
  {
    district: 'Quận 3', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 1', 'Phường 5', 'Phường 9', 'Phường 12', 'Phường 14'],
    streets: ['Võ Văn Tần', 'Nguyễn Đình Chiểu', 'Trương Định', 'Lê Văn Sỹ', 'Nguyễn Thị Minh Khai'],
    lat: 10.780, lng: 106.683, priceMin: 4000000, priceMax: 7500000,
    landmarks: ['ĐH Kinh tế TP.HCM', 'ĐH Sư Phạm Kỹ Thuật', 'chợ Vườn Chuối'],
    propertyCount: 2,
  },
  {
    district: 'Quận 7', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Tân Phong', 'Phường Tân Hưng', 'Phường Bình Thuận', 'Phường Tân Phú', 'Phường Phú Mỹ'],
    streets: ['Nguyễn Thị Thập', 'Huỳnh Tấn Phát', 'Nguyễn Hữu Thọ', 'Lê Văn Lương', 'Phạm Hữu Lầu'],
    lat: 10.738, lng: 106.722, priceMin: 3500000, priceMax: 7000000,
    landmarks: ['ĐH Tôn Đức Thắng', 'ĐH RMIT', 'Crescent Mall Phú Mỹ Hưng'],
    propertyCount: 3,
  },
  {
    district: 'Quận 10', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 1', 'Phường 4', 'Phường 7', 'Phường 12', 'Phường 14'],
    streets: ['3 Tháng 2', 'Cao Thắng', 'Lý Thái Tổ', 'Thành Thái', 'Tô Hiến Thành'],
    lat: 10.773, lng: 106.667, priceMin: 2500000, priceMax: 5000000,
    landmarks: ['ĐH Bách Khoa (CS Lý Thường Kiệt)', 'BV Nhi Đồng 1', 'chợ Nhật Tảo'],
    propertyCount: 2,
  },
  {
    district: 'Quận Bình Thạnh', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 1', 'Phường 7', 'Phường 11', 'Phường 13', 'Phường 25', 'Phường 26'],
    streets: ['Điện Biên Phủ', 'Xô Viết Nghệ Tĩnh', 'Nguyễn Huy Tưởng', 'Bùi Đình Túy', 'Nơ Trang Long'],
    lat: 10.802, lng: 106.714, priceMin: 2500000, priceMax: 5500000,
    landmarks: ['ĐH Hutech', 'ĐH Giao Thông Vận Tải', 'ĐH Ngoại Thương'],
    propertyCount: 3,
  },
  {
    district: 'Quận Tân Bình', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 2', 'Phường 4', 'Phường 6', 'Phường 12', 'Phường 15'],
    streets: ['Hoàng Hoa Thám', 'Cộng Hòa', 'Trường Chinh', 'Lạc Long Quân', 'Âu Cơ'],
    lat: 10.802, lng: 106.653, priceMin: 2000000, priceMax: 4500000,
    landmarks: ['sân bay Tân Sơn Nhất', 'ĐH Bách Khoa CS2', 'ĐH Văn Lang'],
    propertyCount: 3,
  },
  {
    district: 'Quận Phú Nhuận', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 1', 'Phường 4', 'Phường 7', 'Phường 9', 'Phường 15'],
    streets: ['Phan Xích Long', 'Nguyễn Kiệm', 'Hoàng Văn Thụ', 'Phan Đình Phùng', 'Đào Duy Anh'],
    lat: 10.800, lng: 106.680, priceMin: 3000000, priceMax: 6000000,
    landmarks: ['ĐH Hồng Bàng', 'chợ Phú Nhuận', 'Trường THPT Phú Nhuận'],
    propertyCount: 2,
  },
  {
    district: 'Quận Gò Vấp', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 3', 'Phường 5', 'Phường 7', 'Phường 10', 'Phường 12', 'Phường 15'],
    streets: ['Quang Trung', 'Nguyễn Oanh', 'Lê Đức Thọ', 'Phan Văn Trị', 'Nguyễn Thái Sơn'],
    lat: 10.837, lng: 106.650, priceMin: 2000000, priceMax: 4000000,
    landmarks: ['ĐH Công Nghiệp TP.HCM', 'ĐH Mở TP.HCM', 'chợ Gò Vấp'],
    propertyCount: 3,
  },
  {
    district: 'Quận Bình Tân', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Bình Trị Đông A', 'Phường Bình Trị Đông B', 'Phường An Lạc', 'Phường An Lạc A', 'Phường Tân Tạo'],
    streets: ['Kinh Dương Vương', 'Hương lộ 2', 'Lê Văn Quới', 'Tỉnh lộ 10', 'Lê Trọng Tấn'],
    lat: 10.766, lng: 106.599, priceMin: 1500000, priceMax: 3000000,
    landmarks: ['ĐH Tài chính Marketing', 'KCN Tân Tạo', 'AEON Mall Bình Tân'],
    propertyCount: 2,
  },
  {
    district: 'Thành phố Thủ Đức', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Linh Trung', 'Phường Linh Chiểu', 'Phường Đông Hòa', 'Phường Bình Thọ', 'Phường Hiệp Bình Chánh'],
    streets: ['Tô Vĩnh Diện', 'Hoàng Diệu 2', 'Đặng Văn Bi', 'Kha Vạn Cân', 'Võ Văn Ngân'],
    lat: 10.874, lng: 106.799, priceMin: 2000000, priceMax: 4500000,
    landmarks: ['ĐH Bách Khoa', 'ĐH KHTN', 'ĐH KHXH-NV', 'ĐH Nông Lâm'],
    propertyCount: 3,
  },
  {
    district: 'Quận 12', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Tân Thới Hiệp', 'Phường Hiệp Thành', 'Phường Thạnh Lộc', 'Phường An Phú Đông'],
    streets: ['Lê Thị Riêng', 'Nguyễn Ảnh Thủ', 'Hà Huy Giáp', 'Tô Ký', 'Lê Văn Khương'],
    lat: 10.867, lng: 106.650, priceMin: 1500000, priceMax: 3000000,
    landmarks: ['ĐH Nguyễn Tất Thành', 'KCN Tân Thới Hiệp', 'chợ 12'],
    propertyCount: 2,
  },
  // ─── HÀ NỘI ───
  {
    district: 'Quận Đống Đa', province: 'Hà Nội',
    wards: ['Phường Láng Hạ', 'Phường Ô Chợ Dừa', 'Phường Khâm Thiên', 'Phường Trung Phụng', 'Phường Quang Trung'],
    streets: ['Xã Đàn', 'Khâm Thiên', 'Tôn Đức Thắng', 'Tây Sơn', 'Nguyễn Lương Bằng'],
    lat: 21.017, lng: 105.830, priceMin: 2500000, priceMax: 5000000,
    landmarks: ['ĐH Bách Khoa Hà Nội', 'ĐH Y Hà Nội', 'ĐH Thủy Lợi'],
    propertyCount: 3,
  },
  {
    district: 'Quận Thanh Xuân', province: 'Hà Nội',
    wards: ['Phường Khương Trung', 'Phường Thanh Xuân Bắc', 'Phường Thanh Xuân Nam', 'Phường Hạ Đình'],
    streets: ['Nguyễn Trãi', 'Lê Văn Lương', 'Khuất Duy Tiến', 'Vũ Tông Phan', 'Hoàng Đạo Thành'],
    lat: 20.993, lng: 105.810, priceMin: 2000000, priceMax: 4500000,
    landmarks: ['ĐH Hà Nội', 'Học viện Ngân hàng', 'Royal City'],
    propertyCount: 2,
  },
  {
    district: 'Quận Hai Bà Trưng', province: 'Hà Nội',
    wards: ['Phường Bạch Đằng', 'Phường Đồng Nhân', 'Phường Lê Đại Hành', 'Phường Minh Khai'],
    streets: ['Bạch Mai', 'Minh Khai', 'Trương Định', 'Lạc Trung', 'Thanh Nhàn'],
    lat: 21.005, lng: 105.855, priceMin: 2500000, priceMax: 5000000,
    landmarks: ['ĐH Xây Dựng', 'ĐH Kinh tế Quốc dân', 'BV Bạch Mai'],
    propertyCount: 2,
  },
  // ─── KHU VỰC KHÁC ───
  {
    district: 'Quận Hải Châu', province: 'Đà Nẵng',
    wards: ['Phường Thạch Thang', 'Phường Thanh Bình', 'Phường Hải Châu 1', 'Phường Hòa Thuận Đông'],
    streets: ['Nguyễn Văn Linh', 'Trần Phú', 'Lê Duẩn', 'Bạch Đằng', 'Hoàng Diệu'],
    lat: 16.047, lng: 108.220, priceMin: 2000000, priceMax: 4000000,
    landmarks: ['ĐH Đà Nẵng', 'cầu Rồng', 'bãi biển Mỹ Khê'],
    propertyCount: 1,
  },
  {
    district: 'Quận Ninh Kiều', province: 'Cần Thơ',
    wards: ['Phường An Phú', 'Phường Xuân Khánh', 'Phường An Hòa', 'Phường Cái Khế'],
    streets: ['3 Tháng 2', 'Nguyễn Văn Cừ', 'Lý Tự Trọng', 'Mậu Thân', 'Trần Hưng Đạo'],
    lat: 10.033, lng: 105.769, priceMin: 1500000, priceMax: 3500000,
    landmarks: ['ĐH Cần Thơ', 'bến Ninh Kiều', 'chợ cổ Cần Thơ'],
    propertyCount: 1,
  },
];

// ─────────────────────────────────────────────────
//  PROPERTY NAME & DESCRIPTION TEMPLATES
// ─────────────────────────────────────────────────

const PROP_NAME_PREFIXES = [
  'Nhà trọ', 'Phòng trọ', 'KTX', 'Căn hộ dịch vụ', 'Khu trọ', 'Homestay',
  'Residence', 'House', 'Ký túc xá',
];

const PROP_NAME_SUFFIXES = [
  'An Khang', 'Phúc Lộc', 'Minh Tâm', 'Bình An', 'Hạnh Phúc',
  'Thanh Bình', 'Kim Long', 'Hoàng Gia', 'Việt Nhật', 'New Life',
  'Happy Home', 'Green House', 'Sun Home', 'Lucky Star', 'Đại Phát',
  'Tân Tiến', 'Vạn Phúc', 'Thịnh Vượng', 'Phú Quý', 'Trí Đức',
  'An Lạc', 'Đức Thịnh', 'Minh Quang', 'Hoa Sen', 'Tuấn Phát',
  'Nhất Tâm', 'Bảo Ngọc', 'Kim Anh', 'Phương Nam', 'Đông Đô',
  'Hùng Cường', 'Thái Hà', 'Ngọc Lan', 'Thanh Xuân', 'Mai Hương',
  'Tường Vi', 'Phong Phú', 'Đức Huy', 'Thành Đạt', 'An Bình',
];

// ─────────────────────────────────────────────────
//  LISTING TITLE & DESCRIPTION HELPERS
// ─────────────────────────────────────────────────

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  STUDIO: 'Phòng studio',
  APARTMENT: 'Căn hộ mini',
  HOUSE: 'Phòng trọ',
  DORMITORY: 'Phòng KTX',
  SLEEPBOX: 'Sleepbox',
  OTHER: 'Phòng cho thuê',
};

const FEATURES = [
  'full nội thất', 'mới xây', 'ban công thoáng', 'giá rẻ',
  'có gác lửng', 'máy lạnh', 'khép kín', 'bếp riêng', 'an ninh 24/7',
  'có thang máy', 'view đẹp', 'sạch sẽ thoáng mát', 'giờ tự do',
];

function generateTitle(
  rng: ReturnType<typeof createRng>,
  roomType: RoomType,
  area: number,
  price: number,
  district: string,
  landmarks: string[],
): string {
  const typeLabel = ROOM_TYPE_LABELS[roomType];
  const priceText = `${(price / 1000000).toFixed(1)} triệu`.replace('.0', '');
  const feature = rng.pick(FEATURES);
  const landmark = rng.pick(landmarks);

  const templates = [
    `${typeLabel} ${feature} ${district} gần ${landmark} — ${priceText}`,
    `Cho thuê ${typeLabel.toLowerCase()} ${area}m² ${district} ${feature}`,
    `${typeLabel} ${feature} ${district} chỉ ${priceText}/tháng`,
    `${typeLabel} ${area}m² ${district} — ${feature}, gần ${landmark}`,
    `${district}: ${typeLabel.toLowerCase()} ${feature} giá ${priceText}`,
  ];
  return rng.pick(templates);
}

function generateDescription(
  rng: ReturnType<typeof createRng>,
  roomType: RoomType,
  area: number,
  floor: number,
  price: number,
  amenityNames: string[],
  landmarks: string[],
): string {
  const elecPrice = rng.pick([3000, 3500, 3800, 4000]);
  const waterPrice = rng.pick([20000, 25000, 30000]);
  const landmark = rng.pick(landmarks);
  const distance = rng.pick(['200m', '300m', '500m', '800m', '1km', '1.2km', '1.5km']);
  const amenityStr = amenityNames.slice(0, 4).join(', ');
  const rules = rng.pick([
    'Giờ giấc tự do, không chung chủ.',
    'Giờ đóng cửa 23h, có bảo vệ.',
    'Tự do giờ giấc, cho nuôi thú nhỏ.',
    'Không nấu ăn nặng mùi, giờ tự do.',
    'Tự do sinh hoạt, bãi xe miễn phí.',
  ]);

  return `Phòng ${area}m² tầng ${floor}, trang bị: ${amenityStr}. ` +
    `Điện ${elecPrice.toLocaleString('vi-VN')}đ/kWh, nước ${waterPrice.toLocaleString('vi-VN')}đ/m³. ` +
    `Cách ${landmark} ${distance}. ${rules} ` +
    `Liên hệ xem phòng bất cứ lúc nào.`;
}

// ─────────────────────────────────────────────────
//  IMAGE ASSIGNMENT BY ROOM TYPE
// ─────────────────────────────────────────────────

function getImagesForRoom(
  rng: ReturnType<typeof createRng>,
  roomType: RoomType,
): ImageSeed[] {
  // Cover image pool — multiple options per room type
  const coverMap: Record<RoomType, string[]> = {
    STUDIO: [IMG.studio_q5, IMG.studio_modern, IMG.mezzanine_loft, IMG.room_thuduc, IMG.studio_loft_cozy, IMG.room_minimal_white, IMG.room_clean_modern],
    APARTMENT: [IMG.apartment_q1, IMG.apt_luxury, IMG.apt_bedroom, IMG.apartment_living, IMG.room_minimal_white, IMG.room_double_bed],
    HOUSE: [IMG.room_hanoi, IMG.room_furnished, IMG.room_budget, IMG.room_thuduc, IMG.room_clean_modern, IMG.room_balcony_view, IMG.room_budget_basic, IMG.room_double_bed],
    DORMITORY: [IMG.room_tanbinh, IMG.dorm_bunks, IMG.dorm_room_shared],
    SLEEPBOX: [IMG.sleepbox, IMG.sleepbox_pod, IMG.sleepbox_capsule],
    OTHER: [IMG.room_hanoi, IMG.studio_modern, IMG.room_furnished, IMG.room_clean_modern, IMG.room_balcony_view],
  };

  // Supplementary image pools — varies by room type for realism
  const supplementaryMap: Record<RoomType, string[]> = {
    STUDIO: [IMG.kitchen, IMG.kitchen_compact, IMG.kitchen_full, IMG.bathroom, IMG.bathroom_modern, IMG.bathroom_tiled, IMG.balcony, IMG.exterior, IMG.building_modern, IMG.building_facade, IMG.parking, IMG.parking_motorbike, IMG.hallway_corridor, IMG.building_rooftop],
    APARTMENT: [IMG.kitchen, IMG.kitchen_compact, IMG.apt_kitchen_modern, IMG.kitchen_full, IMG.bathroom_modern, IMG.bathroom_tiled, IMG.balcony, IMG.building_modern, IMG.building_facade, IMG.parking, IMG.parking_motorbike, IMG.apt_bedroom, IMG.hallway_corridor, IMG.building_rooftop],
    HOUSE: [IMG.bathroom, IMG.bathroom_modern, IMG.bathroom_tiled, IMG.balcony, IMG.exterior, IMG.building_alley, IMG.building_entrance, IMG.parking, IMG.parking_motorbike, IMG.kitchen_full, IMG.hallway_corridor, IMG.building_rooftop],
    DORMITORY: [IMG.common_area, IMG.bathroom, IMG.bathroom_tiled, IMG.parking, IMG.parking_motorbike, IMG.building_alley, IMG.building_modern, IMG.building_entrance, IMG.hallway_corridor, IMG.laundry_shared, IMG.building_rooftop],
    SLEEPBOX: [IMG.common_area, IMG.bathroom, IMG.bathroom_tiled, IMG.building_modern, IMG.building_facade, IMG.parking, IMG.parking_motorbike, IMG.hallway_corridor, IMG.laundry_shared],
    OTHER: [IMG.kitchen_compact, IMG.kitchen_full, IMG.bathroom, IMG.bathroom_tiled, IMG.balcony, IMG.exterior, IMG.parking, IMG.parking_motorbike, IMG.building_entrance, IMG.hallway_corridor],
  };

  const cover = rng.pick(coverMap[roomType]);
  const supplements = supplementaryMap[roomType];
  const imageCount = rng.int(2, 4); // 2-4 supplementary images (more photos per listing)

  const images: ImageSeed[] = [
    { imageUrl: cover, isCover: true, sortOrder: 0 },
  ];

  const extras = rng.pickN(supplements, imageCount);
  extras.forEach((url, idx) => {
    images.push({ imageUrl: url, isCover: false, sortOrder: idx + 1 });
  });

  return images;
}

// ─────────────────────────────────────────────────
//  ROOM TYPE CONFIGURATION
// ─────────────────────────────────────────────────

interface RoomConfig {
  roomType: RoomType;
  rentalType: RentalType;
  areaRange: [number, number];
  occupantsRange: [number, number];
  priceMult: number; // multiplier on district base price
  amenityPool: string[];
  amenityCount: [number, number];
}

const ROOM_CONFIGS: RoomConfig[] = [
  {
    roomType: RoomType.STUDIO, rentalType: RentalType.PRIVATE,
    areaRange: [18, 30], occupantsRange: [1, 2], priceMult: 1.0,
    amenityPool: ['Wifi tốc độ cao', 'Điều hòa / Máy lạnh', 'Vệ sinh khép kín', 'Gác lửng / Gác xép', 'Chỗ để xe máy', 'Bình nóng lạnh', 'Ban công / Sân phơi', 'Bàn học / Bàn làm việc', 'Giường + Nệm'],
    amenityCount: [4, 7],
  },
  {
    roomType: RoomType.APARTMENT, rentalType: RentalType.PRIVATE,
    areaRange: [30, 50], occupantsRange: [2, 4], priceMult: 1.6,
    amenityPool: ['Wifi tốc độ cao', 'Điều hòa / Máy lạnh', 'Vệ sinh khép kín', 'Thang máy', 'Tủ lạnh', 'Bếp riêng', 'Máy giặt riêng', 'Tivi', 'Khóa vân tay / Thẻ từ', 'Ban công / Sân phơi'],
    amenityCount: [5, 8],
  },
  {
    roomType: RoomType.HOUSE, rentalType: RentalType.PRIVATE,
    areaRange: [15, 25], occupantsRange: [1, 2], priceMult: 0.85,
    amenityPool: ['Wifi tốc độ cao', 'Điều hòa / Máy lạnh', 'Vệ sinh khép kín', 'Chỗ để xe máy', 'Camera an ninh 24/7', 'Bình nóng lạnh', 'Giường + Nệm', 'Tủ quần áo'],
    amenityCount: [3, 6],
  },
  {
    roomType: RoomType.DORMITORY, rentalType: RentalType.SHARED,
    areaRange: [25, 40], occupantsRange: [2, 4], priceMult: 0.55,
    amenityPool: ['Wifi tốc độ cao', 'Điều hòa / Máy lạnh', 'Máy giặt chung', 'Chỗ để xe máy', 'Camera an ninh 24/7', 'Giường + Nệm', 'Tủ quần áo', 'Bàn học / Bàn làm việc'],
    amenityCount: [4, 6],
  },
  {
    roomType: RoomType.SLEEPBOX, rentalType: RentalType.SHARED,
    areaRange: [6, 14], occupantsRange: [1, 1], priceMult: 0.45,
    amenityPool: ['Wifi tốc độ cao', 'Điều hòa / Máy lạnh', 'Khóa vân tay / Thẻ từ', 'Máy giặt chung', 'Camera an ninh 24/7'],
    amenityCount: [3, 5],
  },
];

// ─────────────────────────────────────────────────
//  MAIN GENERATOR — BULK PROPERTIES
// ─────────────────────────────────────────────────

export function generateBulkProperties(): PropertySeed[] {
  const rng = createRng(202609); // fixed seed
  const result: PropertySeed[] = [];
  let usedNames = new Set<string>();
  let globalPropertyIdx = 0;

  for (const dist of DISTRICTS) {
    for (let p = 0; p < dist.propertyCount; p++) {
      globalPropertyIdx++;

      // Generate unique property name
      let propName: string;
      do {
        const prefix = rng.pick(PROP_NAME_PREFIXES);
        const suffix = rng.pick(PROP_NAME_SUFFIXES);
        propName = `${prefix} ${suffix}`;
      } while (usedNames.has(propName));
      usedNames.add(propName);

      const street = rng.pick(dist.streets);
      const ward = rng.pick(dist.wards);
      const houseNum = `${rng.int(1, 300)}/${rng.int(1, 50)}`;
      const latOffset = (rng.next() - 0.5) * 0.015;
      const lngOffset = (rng.next() - 0.5) * 0.015;

      // 2–5 rooms per property
      const roomCount = rng.int(2, 5);
      const rooms: RoomSeed[] = [];

      // Distribution: ~40% studio, 20% house, 15% apartment, 15% dormitory, 10% sleepbox
      const roomTypeWeights = rng.shuffle([
        RoomType.STUDIO, RoomType.STUDIO,
        RoomType.HOUSE,
        rng.pick([RoomType.APARTMENT, RoomType.DORMITORY]),
        rng.pick([RoomType.SLEEPBOX, RoomType.STUDIO]),
      ]);

      for (let r = 0; r < roomCount; r++) {
        const roomType = roomTypeWeights[r % roomTypeWeights.length];
        const config = ROOM_CONFIGS.find((c) => c.roomType === roomType)!;

        const floor = rng.int(1, 5);
        const roomNumber = `${floor}${String(r + 1).padStart(2, '0')}`;
        const area = rng.int(config.areaRange[0], config.areaRange[1]);
        const maxOccupants = rng.int(config.occupantsRange[0], config.occupantsRange[1]);

        // Price: district base * room type multiplier * slight random variation
        const basePrice = (dist.priceMin + dist.priceMax) / 2;
        const rawPrice = basePrice * config.priceMult * (0.8 + rng.next() * 0.4);
        const rentalPrice = Math.round(rawPrice / 100000) * 100000; // round to 100k

        const amenityCount = rng.int(config.amenityCount[0], config.amenityCount[1]);
        const amenityNames = rng.pickN(config.amenityPool, amenityCount);

        // ~85% rooms have a listing, ~15% DRAFT/empty
        const hasListing = rng.next() < 0.88;

        // Status: 80% PUBLISHED, 8% DRAFT, 5% PENDING, 4% HIDDEN, 3% EXPIRED
        let status: ListingStatus;
        const statusRoll = rng.next();
        if (statusRoll < 0.80) status = ListingStatus.PUBLISHED;
        else if (statusRoll < 0.88) status = ListingStatus.DRAFT;
        else if (statusRoll < 0.93) status = ListingStatus.PENDING;
        else if (statusRoll < 0.97) status = ListingStatus.HIDDEN;
        else status = ListingStatus.EXPIRED;

        // VIP Tier distribution for published listings:
        // ~6% Diamond (priority 3), ~14% Gold (priority 2), ~25% Silver (priority 1), ~55% Normal (priority 0)
        let vipTier: ListingPackageTier = ListingPackageTier.NORMAL;
        let priorityLevel = 0;
        let packageExpiredAt: Date | undefined;

        if (status === ListingStatus.PUBLISHED) {
          const tierRoll = rng.next();
          const expDate = new Date();
          expDate.setDate(expDate.getDate() + rng.int(7, 30));

          if (tierRoll < 0.06) {
            vipTier = ListingPackageTier.VIP_DIAMOND;
            priorityLevel = 3;
            packageExpiredAt = expDate;
          } else if (tierRoll < 0.20) {
            vipTier = ListingPackageTier.VIP_GOLD;
            priorityLevel = 2;
            packageExpiredAt = expDate;
          } else if (tierRoll < 0.45) {
            vipTier = ListingPackageTier.VIP_SILVER;
            priorityLevel = 1;
            packageExpiredAt = expDate;
          }
        }

        const daysOffset = rng.int(-10, 30);
        const availableFrom = new Date();
        availableFrom.setDate(availableFrom.getDate() + daysOffset);

        const listing: ListingSeed | undefined = hasListing
          ? {
            title: generateTitle(rng, roomType, area, rentalPrice, dist.district, dist.landmarks),
            description: generateDescription(rng, roomType, area, floor, rentalPrice, amenityNames, dist.landmarks),
            rentalPrice,
            deposit: rentalPrice,
            availableFrom,
            status,
            vipTier,
            priorityLevel,
            packageExpiredAt,
            images: getImagesForRoom(rng, roomType),
          }
          : undefined;

        rooms.push({
          roomNumber,
          floor,
          area,
          maxOccupants,
          roomType,
          rentalType: config.rentalType,
          amenityNames,
          listing,
        });
      }

      result.push({
        name: propName,
        description: `${propName} — ${dist.district}, ${dist.province}. Gần ${dist.landmarks.slice(0, 2).join(', ')}. Liên hệ xem phòng bất cứ lúc nào.`,
        address: `${houseNum} Đường ${street}`,
        ward,
        district: dist.district,
        province: dist.province,
        latitude: +(dist.lat + latOffset).toFixed(6),
        longitude: +(dist.lng + lngOffset).toFixed(6),
        ownerIndex: globalPropertyIdx % 13, // distribute across 13 owners (0 = testOwner + 12 new)
        rooms,
      });
    }
  }

  return result;
}

// ─────────────────────────────────────────────────
//  INTERACTION GENERATORS
// ─────────────────────────────────────────────────

export interface FavoriteSeed {
  renterIndex: number;
  listingIndex: number;
}

export interface InteractionSeed {
  renterIndex: number;
  listingIndex: number;
  type: InteractionType;
}

export interface RecommendationSeed {
  renterIndex: number;
  listingIndex: number;
  score: number;
  reason: string;
}

export interface LeadSeed {
  renterIndex: number;
  listingIndex: number;
  label: string;
  note: string;
}

export interface ReportSeed {
  renterIndex: number;
  listingIndex: number;
  reason: ReportReason;
  description: string;
}

const RECOMMENDATION_REASONS = [
  'Phù hợp ngân sách và khu vực mong muốn',
  'Gần trường đại học, tiện di chuyển',
  'Giá tốt trong khu vực, nhiều tiện ích',
  'Loại phòng phù hợp với nhu cầu tìm kiếm',
  'Điểm đánh giá khu vực cao, an ninh tốt',
  'Giá dưới mức trung bình khu vực, đáng xem xét',
  'Có đầy đủ tiện ích ưa thích: wifi, máy lạnh, khép kín',
  'Khoảng cách lý tưởng đến trường/cơ quan',
];

const LEAD_LABELS = [
  'Sinh viên ĐH Bách Khoa', 'Sinh viên ĐH KHTN', 'Sinh viên năm nhất',
  'Nhân viên văn phòng', 'Cặp đôi tìm phòng', 'Sinh viên ĐH Hutech',
  'Sinh viên ĐH Kinh tế', 'Freelancer tìm phòng', 'Sinh viên ĐH Ngoại Thương',
  'Sinh viên ĐH Sư Phạm', 'Sinh viên ĐH Y Dược', 'Nhóm 3 bạn tìm phòng',
];

const LEAD_NOTES = [
  'Muốn xem phòng cuối tuần, liên hệ qua Zalo.',
  'Quan tâm giá điện nước, thủ tục nhận phòng.',
  'Đã xem ảnh, muốn đến xem thực tế sáng thứ 7.',
  'Hỏi về chính sách nuôi thú cưng, muốn ở 1 mình.',
  'Tìm phòng ở ghép 2 người, hỏi giá chia đôi.',
  'Cần gấp, muốn dọn vào đầu tháng tới.',
  'Đã so sánh nhiều phòng, đang cân nhắc.',
  'Hỏi về tình trạng an ninh khu vực.',
];

const REPORT_DESCS = [
  'Ảnh không đúng thực tế, phòng cũ hơn nhiều so với ảnh đăng.',
  'Giá đăng 2.5 triệu nhưng liên hệ báo giá 3.5 triệu.',
  'Đã hết phòng nhưng tin vẫn đăng trạng thái còn phòng.',
  'Thông tin tiện ích sai — không có máy lạnh như mô tả.',
  'Nghi ngờ lừa đảo — yêu cầu chuyển tiền cọc trước khi xem phòng.',
  'Địa chỉ không tồn tại, không tìm được khu trọ.',
  'Tin đăng trùng lặp nội dung với tin khác.',
  'Sai thông tin diện tích — quảng cáo 25m² thực tế chỉ 18m².',
];

export function generateInteractions(
  totalListings: number,
  totalRenters: number,
): {
  favorites: FavoriteSeed[];
  interactions: InteractionSeed[];
  recommendations: RecommendationSeed[];
  leads: LeadSeed[];
  reports: ReportSeed[];
} {
  const rng = createRng(123456);
  const favorites: FavoriteSeed[] = [];
  const interactions: InteractionSeed[] = [];
  const recommendations: RecommendationSeed[] = [];
  const leads: LeadSeed[] = [];
  const reports: ReportSeed[] = [];

  const favSet = new Set<string>();
  const leadSet = new Set<string>();

  for (let r = 0; r < totalRenters; r++) {
    // Each renter views 8-20 random listings
    const viewCount = rng.int(8, 20);
    const viewedListings = rng.pickN(
      Array.from({ length: totalListings }, (_, i) => i),
      viewCount,
    );

    for (const li of viewedListings) {
      interactions.push({ renterIndex: r, listingIndex: li, type: InteractionType.VIEW });

      // 30% chance of a second VIEW (revisit)
      if (rng.next() < 0.3) {
        interactions.push({ renterIndex: r, listingIndex: li, type: InteractionType.VIEW });
      }
    }

    // Each renter favorites 2-8 listings
    const favCount = rng.int(2, 8);
    const favListings = rng.pickN(viewedListings, favCount);
    for (const li of favListings) {
      const key = `${r}-${li}`;
      if (!favSet.has(key)) {
        favSet.add(key);
        favorites.push({ renterIndex: r, listingIndex: li });
      }
    }

    // 40% of renters generate recommendations (1-3 listings)
    if (rng.next() < 0.4) {
      const recCount = rng.int(1, 3);
      const recListings = rng.pickN(viewedListings, recCount);
      for (const li of recListings) {
        recommendations.push({
          renterIndex: r,
          listingIndex: li,
          score: +(0.5 + rng.next() * 0.49).toFixed(2),
          reason: rng.pick(RECOMMENDATION_REASONS),
        });
      }
    }

    // 25% of renters become leads (1-2 listings)
    if (rng.next() < 0.25) {
      const leadCount = rng.int(1, 2);
      const leadListings = rng.pickN(favListings.length > 0 ? favListings : viewedListings, leadCount);
      for (const li of leadListings) {
        const key = `${r}-${li}`;
        if (!leadSet.has(key)) {
          leadSet.add(key);
          leads.push({
            renterIndex: r,
            listingIndex: li,
            label: rng.pick(LEAD_LABELS),
            note: rng.pick(LEAD_NOTES),
          });
        }
      }
    }
  }

  // 10-15 reports from random renters
  const reportCount = rng.int(10, 15);
  for (let i = 0; i < reportCount; i++) {
    const reportReasons = [
      ReportReason.WRONG_INFO,
      ReportReason.WRONG_INFO,
      ReportReason.FAKE_LISTING,
      ReportReason.DUPLICATED,
      ReportReason.WRONG_INFO,
    ];
    reports.push({
      renterIndex: rng.int(0, totalRenters - 1),
      listingIndex: rng.int(0, totalListings - 1),
      reason: rng.pick(reportReasons),
      description: rng.pick(REPORT_DESCS),
    });
  }

  return { favorites, interactions, recommendations, leads, reports };
}
