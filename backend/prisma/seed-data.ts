/**
 * ============================================================
 * Trọ Mate — Bulk Seed Data Generator
 * ============================================================
 * Sinh dữ liệu mẫu thực tế cho ~120 listings, 40 properties,
 * 15 owners, 40 renters, 18 amenities.
 * Sử dụng: import trong seed.ts → gọi hàm generate.
 * ============================================================
 */

import { composeDescription, composeTitle, ListingCopyFacts } from './listing-copy';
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
  electricityPrice?: number;
  waterPrice?: number;
  internetPrice?: number;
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
//  DISTRICT TEMPLATES (16 Tỉnh/Thành Trọng Điểm Cả Nước)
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
  // ─── 1. TP. HỒ CHÍ MINH (11 Quận/Huyện Trọng Điểm) ───
  {
    district: 'Quận 1', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Bến Nghé', 'Phường Bến Thành', 'Phường Cầu Ông Lãnh', 'Phường Đa Kao', 'Phường Tân Định'],
    streets: ['Nguyễn Huệ', 'Lê Lai', 'Lý Tự Trọng', 'Cống Quỳnh', 'Trần Hưng Đạo', 'Đinh Tiên Hoàng'],
    lat: 10.7765, lng: 106.7005, priceMin: 4500000, priceMax: 9500000,
    landmarks: ['ĐH Khoa học Xã hội & Nhân văn', 'Chợ Bến Thành', 'Tòa nhà Bitexco', 'Thảo Cầm Viên'],
    propertyCount: 3,
  },
  {
    district: 'Quận 3', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Võ Thị Sáu', 'Phường 1', 'Phường 5', 'Phường 9', 'Phường 14'],
    streets: ['Võ Văn Tần', 'Nguyễn Đình Chiểu', 'Trương Định', 'Lê Văn Sỹ', 'Nguyễn Thị Minh Khai', 'Điện Biên Phủ'],
    lat: 10.7812, lng: 106.6835, priceMin: 4000000, priceMax: 8000000,
    landmarks: ['ĐH Kinh tế TP.HCM (CS A)', 'ĐH Kiến Trúc TP.HCM', 'Ga Sài Gòn', 'Hồ Con Rùa'],
    propertyCount: 3,
  },
  {
    district: 'Quận 5', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 1', 'Phường 4', 'Phường 7', 'Phường 10', 'Phường 11'],
    streets: ['An Dương Vương', 'Trần Phú', 'Nguyễn Trãi', 'Hồng Bàng', 'Huỳnh Mẫn Đạt', 'Lê Hồng Phong'],
    lat: 10.7558, lng: 106.6672, priceMin: 3000000, priceMax: 6500000,
    landmarks: ['ĐH Sư Phạm TP.HCM', 'ĐH Khoa học Tự nhiên Q5', 'ĐH Sài Gòn', 'Bệnh viện Chợ Rẫy'],
    propertyCount: 3,
  },
  {
    district: 'Quận 7', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Tân Phong', 'Phường Tân Hưng', 'Phường Bình Thuận', 'Phường Tân Phú', 'Phường Phú Thuận'],
    streets: ['Nguyễn Thị Thập', 'Huỳnh Tấn Phát', 'Nguyễn Hữu Thọ', 'Lê Văn Lương', 'Phạm Hữu Lầu', 'Lâm Văn Bền'],
    lat: 10.7382, lng: 106.7225, priceMin: 3500000, priceMax: 7500000,
    landmarks: ['ĐH Tôn Đức Thắng', 'ĐH RMIT', 'Crescent Mall Phú Mỹ Hưng', 'Lotte Mart Quận 7'],
    propertyCount: 4,
  },
  {
    district: 'Quận 10', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 1', 'Phường 4', 'Phường 7', 'Phường 12', 'Phường 14', 'Phường 15'],
    streets: ['3 Tháng 2', 'Cao Thắng', 'Lý Thái Tổ', 'Thành Thái', 'Tô Hiến Thành', 'Sư Vạn Hạnh'],
    lat: 10.7732, lng: 106.6675, priceMin: 3000000, priceMax: 6200000,
    landmarks: ['ĐH Bách Khoa TP.HCM (CS1)', 'ĐH Kinh tế TP.HCM (CS B)', 'Vạn Hạnh Mall', 'Bệnh viện Nhi Đồng 1'],
    propertyCount: 4,
  },
  {
    district: 'Quận Bình Thạnh', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 25', 'Phường 26', 'Phường 19', 'Phường 2', 'Phường 14', 'Phường 15'],
    streets: ['Điện Biên Phủ', 'Nguyễn Gia Trí (D2)', 'Xô Viết Nghệ Tĩnh', 'Bạch Đằng', 'Ung Văn Khiêm', 'Bùi Đình Túy'],
    lat: 10.8025, lng: 106.7145, priceMin: 3000000, priceMax: 6500000,
    landmarks: ['ĐH HUTECH', 'ĐH Ngoại Thương (CS2)', 'ĐH Giao Thông Vận Tải', 'Landmark 81'],
    propertyCount: 4,
  },
  {
    district: 'Thành phố Thủ Đức', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Linh Trung', 'Phường Linh Chiểu', 'Phường Hiệp Phú', 'Phường Tăng Nhơn Phú A', 'Phường Bình Thọ'],
    streets: ['Võ Văn Ngân', 'Hoàng Diệu 2', 'Kha Vạn Cân', 'Đỗ Xuân Hợp', 'Lê Văn Việt', 'Man Thiện'],
    lat: 10.8525, lng: 106.7725, priceMin: 2200000, priceMax: 5000000,
    landmarks: ['ĐH Sư Phạm Kỹ Thuật (HCMUTE)', 'Khu Đô thị ĐHQG TP.HCM', 'Khu Công Nghệ Cao TP.HCM', 'Vincom Thủ Đức'],
    propertyCount: 5,
  },
  {
    district: 'Quận Tân Bình', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 2', 'Phường 4', 'Phường 12', 'Phường 13', 'Phường 15'],
    streets: ['Cộng Hòa', 'Hoàng Hoa Thám', 'Trường Chinh', 'Bạch Đằng', 'Lạc Long Quân', 'Âu Cơ'],
    lat: 10.8020, lng: 106.6535, priceMin: 2500000, priceMax: 5200000,
    landmarks: ['Sân bay Tân Sơn Nhất', 'ĐH Tài chính - Marketing', 'ĐH Văn Hiến', 'Công viên Hoàng Văn Thụ'],
    propertyCount: 3,
  },
  {
    district: 'Quận Gò Vấp', province: 'TP. Hồ Chí Minh',
    wards: ['Phường 3', 'Phường 5', 'Phường 7', 'Phường 10', 'Phường 11', 'Phường 15'],
    streets: ['Nguyễn Thái Sơn', 'Quang Trung', 'Phan Văn Trị', 'Lê Đức Thọ', 'Nguyễn Oanh', 'Dương Quảng Hàm'],
    lat: 10.8222, lng: 106.6874, priceMin: 2200000, priceMax: 4500000,
    landmarks: ['ĐH Công Nghiệp TP.HCM (IUH)', 'ĐH Mở TP.HCM CS Gò Vấp', 'Chợ Gò Vấp', 'Emart Phan Văn Trị'],
    propertyCount: 4,
  },
  {
    district: 'Quận Bình Tân', province: 'TP. Hồ Chí Minh',
    wards: ['Phường An Lạc', 'Phường An Lạc A', 'Phường Bình Trị Đông', 'Phường Bình Trị Đông B', 'Phường Tân Tạo'],
    streets: ['Kinh Dương Vương', 'Tên Lửa', 'Tỉnh Lộ 10', 'Hương Lộ 2', 'Lê Văn Quới'],
    lat: 10.7665, lng: 106.5995, priceMin: 1800000, priceMax: 3800000,
    landmarks: ['Bến xe Miền Tây', 'AEON Mall Bình Tân', 'KCN Tân Tạo', 'Bệnh viện Triều An'],
    propertyCount: 3,
  },
  {
    district: 'Quận 12', province: 'TP. Hồ Chí Minh',
    wards: ['Phường Tân Chánh Hiệp', 'Phường Trung Mỹ Tây', 'Phường Thạnh Lộc', 'Phường An Phú Đông', 'Phường Hiệp Thành'],
    streets: ['Tô Ký', 'Nguyễn Ảnh Thủ', 'Hà Huy Giáp', 'Lê Văn Khương', 'Quốc lộ 1A'],
    lat: 10.8675, lng: 106.6505, priceMin: 1800000, priceMax: 3600000,
    landmarks: ['Công viên Phần mềm Quang Trung', 'ĐH Lao Động - Xã Hội (CS2)', 'ĐH GTVT TP.HCM CS3', 'Chợ Tân Chánh Hiệp'],
    propertyCount: 3,
  },

  // ─── 2. HÀ NỘI (7 Quận Trung Tâm & Sinh Viên) ───
  {
    district: 'Quận Cầu Giấy', province: 'Hà Nội',
    wards: ['Phường Dịch Vọng Hậu', 'Phường Mai Dịch', 'Phường Quan Hoa', 'Phường Nghĩa Tân', 'Phường Dịch Vọng'],
    streets: ['Xuân Thủy', 'Cầu Giấy', 'Trần Thái Tông', 'Hồ Tùng Mậu', 'Nguyễn Khánh Toàn', 'Duy Tân'],
    lat: 21.0368, lng: 105.7826, priceMin: 3200000, priceMax: 7000000,
    landmarks: ['ĐH Quốc Gia Hà Nội', 'ĐH Sư Phạm Hà Nội', 'Học viện Báo chí & Tuyên truyền', 'ĐH Thương Mại'],
    propertyCount: 4,
  },
  {
    district: 'Quận Đống Đa', province: 'Hà Nội',
    wards: ['Phường Láng Thượng', 'Phường Ô Chợ Dừa', 'Phường Nam Đồng', 'Phường Quang Trung', 'Phường Trung Tự'],
    streets: ['Chùa Bộc', 'Tây Sơn', 'Xã Đàn', 'Chùa Láng', 'Thái Hà', 'Tôn Đức Thắng'],
    lat: 21.0182, lng: 105.8285, priceMin: 3000000, priceMax: 6500000,
    landmarks: ['ĐH Ngoại Thương Hà Nội', 'Học viện Ngân Hàng', 'ĐH Thủy Lợi', 'ĐH Y Hà Nội', 'ĐH Công Đoàn'],
    propertyCount: 4,
  },
  {
    district: 'Quận Hai Bà Trưng', province: 'Hà Nội',
    wards: ['Phường Bách Khoa', 'Phường Đồng Tâm', 'Phường Minh Khai', 'Phường Trương Định', 'Phường Lê Đại Hành'],
    streets: ['Đại Cồ Việt', 'Bạch Mai', 'Minh Khai', 'Tạ Quang Bửu', 'Trần Đại Nghĩa', 'Phố Huế'],
    lat: 21.0044, lng: 105.8433, priceMin: 2800000, priceMax: 6000000,
    landmarks: ['ĐH Bách Khoa Hà Nội (HUST)', 'ĐH Kinh Tế Quốc Dân (NEU)', 'ĐH Xây Dựng Hà Nội (HUCE)', 'BV Bạch Mai'],
    propertyCount: 4,
  },
  {
    district: 'Quận Thanh Xuân', province: 'Hà Nội',
    wards: ['Phường Khương Trung', 'Phường Thanh Xuân Bắc', 'Phường Nhân Chính', 'Phường Kim Giang', 'Phường Hạ Đình'],
    streets: ['Nguyễn Trãi', 'Lê Văn Lương', 'Khuất Duy Tiến', 'Vũ Tông Phan', 'Nguyễn Xiển', 'Hoàng Đạo Thúy'],
    lat: 20.9985, lng: 105.8085, priceMin: 2500000, priceMax: 5500000,
    landmarks: ['ĐH Khoa học Tự nhiên Hà Nội', 'ĐH Khoa học Xã hội & Nhân văn', 'ĐH Hà Nội', 'Royal City Mega Mall'],
    propertyCount: 3,
  },
  {
    district: 'Quận Nam Từ Liêm', province: 'Hà Nội',
    wards: ['Phường Mỹ Đình 1', 'Phường Mỹ Đình 2', 'Phường Trung Văn', 'Phường Mễ Trì', 'Phường Tây Mỗ'],
    streets: ['Lê Đức Thọ', 'Phạm Hùng', 'Hàm Nghi', 'Mễ Trì', 'Tố Hữu', 'Nguyễn Cơ Thạch'],
    lat: 21.0195, lng: 105.7665, priceMin: 2500000, priceMax: 5500000,
    landmarks: ['Bến xe Mỹ Đình', 'Sân vận động Quốc gia Mỹ Đình', 'Tòa nhà Keangnam', 'The Garden Shopping Center'],
    propertyCount: 3,
  },
  {
    district: 'Quận Bắc Từ Liêm', province: 'Hà Nội',
    wards: ['Phường Cổ Nhuế 1', 'Phường Cổ Nhuế 2', 'Phường Minh Khai', 'Phường Đức Thắng', 'Phường Xuân Đỉnh'],
    streets: ['Cổ Nhuế', 'Phạm Văn Đồng', 'Cầu Diễn', 'Lê Văn Hiến', 'Hoàng Quốc Việt kéo dài'],
    lat: 21.0715, lng: 105.7725, priceMin: 2000000, priceMax: 4500000,
    landmarks: ['Học viện Tài Chính', 'ĐH Mỏ - Địa Chất', 'ĐH Công Nghiệp Hà Nội (HaUI)', 'Công viên Hòa Bình'],
    propertyCount: 3,
  },
  {
    district: 'Quận Hà Đông', province: 'Hà Nội',
    wards: ['Phường Mộ Lao', 'Phường Văn Quán', 'Phường Quang Trung', 'Phường La Khê', 'Phường Yết Kiêu'],
    streets: ['Trần Phú', 'Quang Trung', 'Nguyễn Văn Lộc', 'Phùng Hưng', 'Vũ Trọng Khánh'],
    lat: 20.9725, lng: 105.7785, priceMin: 2200000, priceMax: 4800000,
    landmarks: ['Học viện Bưu Chính Viễn Thông (PTIT)', 'ĐH Kiến Trúc Hà Nội', 'Học viện An Ninh Nhân Dân', 'Hồ Gươm Plaza'],
    propertyCount: 3,
  },

  // ─── 3. HÀ TĨNH (TP. Hà Tĩnh & ĐH Hà Tĩnh) ───
  {
    district: 'Thành phố Hà Tĩnh', province: 'Hà Tĩnh',
    wards: ['Phường Đại Nài', 'Phường Trần Phú', 'Phường Bắc Hà', 'Xã Thạch Trung', 'Phường Nam Hà', 'Phường Hà Huy Tập'],
    streets: ['26 Tháng 3', 'Mai Thúc Loan', 'Hà Huy Tập', 'Trần Phú', 'Phan Đình Phùng', 'Vũ Quang'],
    lat: 18.3195, lng: 105.9085, priceMin: 1200000, priceMax: 3000000,
    landmarks: ['Đại học Hà Tĩnh (CS Đại Nài)', 'Bệnh viện Đa khoa tỉnh Hà Tĩnh', 'Vincom Plaza Hà Tĩnh', 'Bến xe TP. Hà Tĩnh'],
    propertyCount: 4,
  },

  // ─── 4. NGHỆ AN (TP. Vinh & ĐH Vinh) ───
  {
    district: 'Thành phố Vinh', province: 'Nghệ An',
    wards: ['Phường Bến Thủy', 'Phường Hưng Bình', 'Phường Trường Thi', 'Phường Lê Mao', 'Phường Quán Bàu'],
    streets: ['Lê Duẩn', 'Nguyễn Du', 'Phong Định Cảng', 'Nguyễn Văn Cừ', 'Mai Hắc Đế', 'Trần Phú'],
    lat: 18.6605, lng: 105.6945, priceMin: 1300000, priceMax: 3200000,
    landmarks: ['Đại học Vinh (CS Bến Thủy)', 'ĐH Y Khoa Vinh', 'Quảng trường Hồ Chí Minh', 'Ga Vinh'],
    propertyCount: 4,
  },

  // ─── 5. THỪA THIÊN HUẾ (TP. Huế & Đại Học Huế) ───
  {
    district: 'Thành phố Huế', province: 'Thừa Thiên Huế',
    wards: ['Phường Vĩnh Ninh', 'Phường Phú Nhuận', 'Phường Tây Lộc', 'Phường Xuân Phú', 'Phường An Cựu'],
    streets: ['Lê Lợi', 'Nguyễn Huệ', 'Hùng Vương', 'Đống Đa', 'Ngô Quyền', 'Hồ Đắc Di'],
    lat: 16.4637, lng: 107.5909, priceMin: 1500000, priceMax: 3500000,
    landmarks: ['ĐH Y Dược - Đại học Huế', 'ĐH Sư Phạm Huế', 'ĐH Kinh Tế Huế', 'Bệnh viện Trung Ương Huế', 'Ga Huế'],
    propertyCount: 4,
  },

  // ─── 6. ĐÀ NẴNG (3 Quận Trọng Điểm Miền Trung) ───
  {
    district: 'Quận Hải Châu', province: 'Đà Nẵng',
    wards: ['Phường Thạch Thang', 'Phường Hải Châu 1', 'Phường Hòa Thuận Tây', 'Phường Thuận Phước'],
    streets: ['Nguyễn Văn Linh', 'Bạch Đằng', 'Lê Duẩn', 'Hoàng Diệu', '2 Tháng 9', 'Trần Phú'],
    lat: 16.0595, lng: 108.2205, priceMin: 2500000, priceMax: 5500000,
    landmarks: ['ĐH Sư Phạm Kỹ Thuật Đà Nẵng', 'Cầu Rồng', 'Cầu Sông Hàn', 'Bảo tàng Điêu khắc Chăm'],
    propertyCount: 3,
  },
  {
    district: 'Quận Liên Chiểu', province: 'Đà Nẵng',
    wards: ['Phường Hòa Khánh Bắc', 'Phường Hòa Khánh Nam', 'Phường Hòa Minh'],
    streets: ['Tôn Đức Thắng', 'Nguyễn Lương Bằng', 'Ngô Văn Sở', 'Đồng Kệ', 'Phan Văn Định'],
    lat: 16.0745, lng: 108.1495, priceMin: 1600000, priceMax: 3500000,
    landmarks: ['ĐH Bách Khoa - ĐH Đà Nẵng', 'ĐH Sư Phạm - ĐH Đà Nẵng', 'Đại học Duy Tân (CS Hòa Khánh)', 'Chợ Hòa Khánh'],
    propertyCount: 4,
  },
  {
    district: 'Quận Ngũ Hành Sơn', province: 'Đà Nẵng',
    wards: ['Phường Mỹ An', 'Phường Khuê Mỹ', 'Phường Hòa Hải', 'Phường Hòa Quý'],
    streets: ['Ngô Quyền', 'Châu Thị Vĩnh Tế', 'Lê Văn Hiến', 'Nam Kỳ Khởi Nghĩa', 'Hồ Xuân Hương'],
    lat: 16.0505, lng: 108.2435, priceMin: 2200000, priceMax: 5000000,
    landmarks: ['ĐH Kinh Tế - ĐH Đà Nẵng', 'ĐH FPT Đà Nẵng', 'Bãi biển Mỹ Khê', 'Làng Đại học Đà Nẵng'],
    propertyCount: 3,
  },

  // ─── 7. BÌNH DƯƠNG (TP. Dĩ An & Thủ Dầu Một) ───
  {
    district: 'Thành phố Dĩ An', province: 'Bình Dương',
    wards: ['Phường Đông Hòa', 'Phường Dĩ An', 'Phường Tân Đông Hiệp', 'Phường Bình An'],
    streets: ['Quốc lộ 1K', 'Nguyễn Du', 'Trần Hưng Đạo', 'Nguyễn An Ninh', 'Thống Nhất', 'Hai Bà Trưng'],
    lat: 10.8985, lng: 106.7865, priceMin: 1800000, priceMax: 4200000,
    landmarks: ['Ký túc xá Khu B ĐHQG TP.HCM', 'Ký túc xá Khu A ĐHQG', 'Trung tâm Giáo dục Quốc phòng', 'Ga Dĩ An'],
    propertyCount: 4,
  },
  {
    district: 'Thành phố Thủ Dầu Một', province: 'Bình Dương',
    wards: ['Phường Phú Hòa', 'Phường Phú Cường', 'Phường Hiệp Thành', 'Phường Chánh Nghĩa'],
    streets: ['Lê Hồng Phong', '30 Tháng 4', 'Đại lộ Bình Dương', 'Yersin', 'Cách Mạng Tháng 8'],
    lat: 10.9805, lng: 106.6745, priceMin: 2000000, priceMax: 4500000,
    landmarks: ['Trường Đại học Thủ Dầu Một (TDMU)', 'ĐH Bình Dương (BDU)', 'Tòa nhà Becamex Tower', 'Chợ Thủ Dầu Một'],
    propertyCount: 4,
  },

  // ─── 8. CẦN THƠ (Ninh Kiều & Cái Răng) ───
  {
    district: 'Quận Ninh Kiều', province: 'Cần Thơ',
    wards: ['Phường Xuân Khánh', 'Phường An Khánh', 'Phường Hưng Lợi', 'Phường An Hòa', 'Phường Tân An'],
    streets: ['3 Tháng 2', 'Nguyễn Văn Cừ', '30 Tháng 4', 'Trần Hưng Đạo', 'Mậu Thân', 'Lý Tự Trọng'],
    lat: 10.0305, lng: 105.7695, priceMin: 1800000, priceMax: 4000000,
    landmarks: ['ĐH Cần Thơ (Khu II)', 'ĐH Y Dược Cần Thơ', 'Bến Ninh Kiều', 'Vincom Plaza Xuân Khánh'],
    propertyCount: 4,
  },
  {
    district: 'Quận Cái Răng', province: 'Cần Thơ',
    wards: ['Phường Lê Bình', 'Phường Hưng Thạnh', 'Phường Ba Láng'],
    streets: ['Quốc lộ 1A', 'Phạm Hùng', 'Võ Nguyên Giáp', 'Nguyễn Thị Sáu'],
    lat: 10.0035, lng: 105.7485, priceMin: 1400000, priceMax: 3000000,
    landmarks: ['ĐH Nam Cần Thơ (DNC)', 'ĐH Tây Đô', 'Bến xe Trung tâm Cần Thơ', 'Chợ nổi Cái Răng'],
    propertyCount: 2,
  },

  // ─── 9. KHÁNH HÒA (TP. Nha Trang) ───
  {
    district: 'Thành phố Nha Trang', province: 'Khánh Hòa',
    wards: ['Phường Vĩnh Hải', 'Phường Vĩnh Thọ', 'Phường Phương Sài', 'Phường Phước Hải', 'Phường Tân Lập'],
    streets: ['2 Tháng 4', 'Trần Phú', 'Đoàn Trần Nghiệp', 'Nguyễn Đình Chiểu', 'Đường Đệ'],
    lat: 12.2685, lng: 109.2015, priceMin: 1800000, priceMax: 4500000,
    landmarks: ['Đại học Nha Trang (NTU)', 'Đại học Khánh Hòa', 'Chợ Đầm Nha Trang', 'Tháp Bà Ponagar'],
    propertyCount: 4,
  },

  // ─── 10. LÂM ĐỒNG (TP. Đà Lạt) ───
  {
    district: 'Thành phố Đà Lạt', province: 'Lâm Đồng',
    wards: ['Phường 1', 'Phường 2', 'Phường 8', 'Phường 9'],
    streets: ['Phù Đổng Thiên Vương', 'Bùi Thị Xuân', 'Yersin', 'Nguyễn Công Trứ', 'Phan Đình Phùng'],
    lat: 11.9565, lng: 108.4445, priceMin: 2000000, priceMax: 4500000,
    landmarks: ['Đại học Đà Lạt (DLU)', 'Trường Cao đẳng Sư phạm Đà Lạt', 'Hồ Xuân Hương', 'Chợ Đà Lạt'],
    propertyCount: 3,
  },

  // ─── 11. HẢI PHÒNG (Ngô Quyền & Lê Chân) ───
  {
    district: 'Quận Ngô Quyền', province: 'Hải Phòng',
    wards: ['Phường Lạch Tray', 'Phường Đông Khê', 'Phường Cầu Tre'],
    streets: ['Lạch Tray', 'Lê Hồng Phong', 'Đà Nẵng', 'Nguyễn Bỉnh Khiêm'],
    lat: 20.8385, lng: 106.6975, priceMin: 2200000, priceMax: 4800000,
    landmarks: ['ĐH Hàng Hải Việt Nam (VMU)', 'ĐH Y Dược Hải Phòng', 'Sân vận động Lạch Tray'],
    propertyCount: 3,
  },
  {
    district: 'Quận Lê Chân', province: 'Hải Phòng',
    wards: ['Phường Niệm Nghĩa', 'Phường Dư Hàng Kênh', 'Phường Kênh Dương'],
    streets: ['Tô Hiệu', 'Trần Nguyên Hãn', 'Nguyễn Văn Linh', 'Hồ Sen'],
    lat: 20.8350, lng: 106.6700, priceMin: 2000000, priceMax: 4500000,
    landmarks: ['ĐH Quản Lý & Công Nghệ Hải Phòng', 'BV Hữu Nghị Việt Tiệp', 'AEON Mall Lê Chân'],
    propertyCount: 2,
  },

  // ─── 12. THÁI NGUYÊN (TP. Thái Nguyên) ───
  {
    district: 'Thành phố Thái Nguyên', province: 'Thái Nguyên',
    wards: ['Phường Quang Trung', 'Phường Tân Thịnh', 'Phường Hoàng Văn Thụ', 'Phường Gia Sàng'],
    streets: ['Lương Ngọc Quyến', 'Quang Trung', 'Việt Bắc', 'Hoàng Văn Thụ', 'Z115'],
    lat: 21.5865, lng: 105.8175, priceMin: 1200000, priceMax: 2800000,
    landmarks: ['Đại học Thái Nguyên (TNU)', 'ĐH Y Dược Thái Nguyên', 'ĐH Kỹ Thuật Công Nghiệp', 'Bệnh viện Trung ương Thái Nguyên'],
    propertyCount: 3,
  },

  // ─── 13. ĐỒNG NAI (TP. Biên Hòa) ───
  {
    district: 'Thành phố Biên Hòa', province: 'Đồng Nai',
    wards: ['Phường Bửu Long', 'Phường Tam Hiệp', 'Phường Trảng Dài', 'Phường Tân Phong'],
    streets: ['Đồng Khởi', 'Huỳnh Văn Nghệ', 'Nguyễn Ái Quốc', 'Phạm Văn Thuận'],
    lat: 10.9635, lng: 106.8045, priceMin: 1700000, priceMax: 3800000,
    landmarks: ['Đại học Lạc Hồng (LHU Bửu Long)', 'Đại học Đồng Nai', 'KCN Amata Biên Hòa', 'Bệnh viện Đa khoa Đồng Nai'],
    propertyCount: 3,
  },

  // ─── 14. BÌNH ĐỊNH (TP. Quy Nhơn) ───
  {
    district: 'Thành phố Quy Nhơn', province: 'Bình Định',
    wards: ['Phường Ngô Mây', 'Phường Quang Trung', 'Phường Ghềnh Ráng', 'Phường Lê Lợi'],
    streets: ['An Dương Vương', 'Ngô Mây', 'Nguyễn Thái Học', 'Tây Sơn', 'Xuân Diệu'],
    lat: 13.7595, lng: 109.2185, priceMin: 1400000, priceMax: 3200000,
    landmarks: ['Đại học Quy Nhơn (QNU)', 'Quảng trường Quy Nhơn', 'Bãi biển Ghềnh Ráng', 'Chợ Đêm Quy Nhơn'],
    propertyCount: 3,
  },

  // ─── 15. TIỀN GIANG (TP. Mỹ Tho) ───
  {
    district: 'Thành phố Mỹ Tho', province: 'Tiền Giang',
    wards: ['Phường 4', 'Phường 5', 'Phường 6', 'Xã Đạo Thạnh'],
    streets: ['Ấp Bắc', 'Lý Thường Kiệt', 'Hùng Vương', 'Tết Mậu Thân'],
    lat: 10.3645, lng: 106.3475, priceMin: 1300000, priceMax: 2800000,
    landmarks: ['Đại học Tiền Giang (TGU)', 'Bệnh viện Đa khoa Tiền Giang', 'Chợ Đêm Mỹ Tho', 'Vincom Plaza Mỹ Tho'],
    propertyCount: 3,
  },

  // ─── 16. AN GIANG (TP. Long Xuyên) ───
  {
    district: 'Thành phố Long Xuyên', province: 'An Giang',
    wards: ['Phường Đông Xuyên', 'Phường Mỹ Xuyên', 'Phường Mỹ Bình', 'Phường Bình Khánh'],
    streets: ['Ung Văn Khiêm', 'Trần Hưng Đạo', 'Hà Hoàng Hổ', 'Thoại Ngọc Hầu'],
    lat: 10.3725, lng: 105.4335, priceMin: 1300000, priceMax: 2800000,
    landmarks: ['Đại học An Giang (AGU - ĐHQG TP.HCM)', 'Chợ Long Xuyên', 'Bệnh viện Đa khoa Trung tâm An Giang'],
    propertyCount: 3,
  },

  // ─── 17. BẮC NINH (TP. Bắc Ninh & KCN Quế Võ/Yên Phong) ───
  {
    district: 'Thành phố Bắc Ninh', province: 'Bắc Ninh',
    wards: ['Phường Ninh Xá', 'Phường Tiền An', 'Phường Võ Cường', 'Phường Suối Hoa', 'Phường Kinh Bắc'],
    streets: ['Trần Hưng Đạo', 'Lý Thái Tổ', 'Ngô Gia Tự', 'Nguyễn Gia Thiều', 'Lê Thái Tổ'],
    lat: 21.1861, lng: 106.0763, priceMin: 1500000, priceMax: 3500000,
    landmarks: ['ĐH Kinh Bắc', 'KCN Quế Võ', 'KCN Yên Phong (Samsung)', 'Vincom Plaza Bắc Ninh'],
    propertyCount: 3,
  },

  // ─── 18. QUẢNG NINH (TP. Hạ Long) ───
  {
    district: 'Thành phố Hạ Long', province: 'Quảng Ninh',
    wards: ['Phường Bãi Cháy', 'Phường Hồng Gai', 'Phường Cao Xanh', 'Phường Hà Lầm'],
    streets: ['Hạ Long', 'Lê Thánh Tông', 'Trần Hưng Đạo', 'Nguyễn Văn Cừ', 'Hoàng Quốc Việt'],
    lat: 20.9505, lng: 107.0734, priceMin: 1800000, priceMax: 4200000,
    landmarks: ['Trường Đại học Hạ Long', 'Bệnh viện Đa khoa tỉnh Quảng Ninh', 'Cầu Bãi Cháy', 'Chợ Hạ Long 1'],
    propertyCount: 3,
  },

  // ─── 19. HẢI DƯƠNG (TP. Hải Dương) ───
  {
    district: 'Thành phố Hải Dương', province: 'Hải Dương',
    wards: ['Phường Lê Thanh Nghị', 'Phường Hải Tân', 'Phường Thanh Bình', 'Phường Nguyễn Trãi'],
    streets: ['Nguyễn Lương Bằng', 'Lê Thanh Nghị', 'Trần Hưng Đạo', 'Thanh Niên', 'Bạch Đằng'],
    lat: 20.9372, lng: 106.3145, priceMin: 1300000, priceMax: 3000000,
    landmarks: ['ĐH Kỹ Thuật Y Tế Hải Dương', 'ĐH Sư Phạm Kỹ Thuật Hưng Yên (CS Hải Dương)', 'Bệnh viện Đa khoa tỉnh Hải Dương'],
    propertyCount: 3,
  },

  // ─── 20. HƯNG YÊN (Thị xã Mỹ Hào & TP. Hưng Yên) ───
  {
    district: 'Thị xã Mỹ Hào', province: 'Hưng Yên',
    wards: ['Phường Nhân Hòa', 'Phường Bần Yên Nhân', 'Phường Phan Đình Phùng'],
    streets: ['Nguyễn Thiện Thuật', 'Phạm Ngũ Lão', 'Đường 39A', 'Đường 379'],
    lat: 20.9458, lng: 106.0682, priceMin: 1400000, priceMax: 3200000,
    landmarks: ['ĐH Sư Phạm Kỹ Thuật Hưng Yên', 'KCN Phố Nối A', 'ĐH Anh Quốc Việt Nam (BUV)'],
    propertyCount: 3,
  },

  // ─── 21. VĨNH PHÚC (TP. Vĩnh Yên) ───
  {
    district: 'Thành phố Vĩnh Yên', province: 'Vĩnh Phúc',
    wards: ['Phường Liên Bảo', 'Phường Tích Sơn', 'Phường Khai Quang', 'Phường Định Trung'],
    streets: ['Mê Linh', 'Hùng Vương', 'Tôn Đức Thắng', 'Nguyễn Tất Thành'],
    lat: 21.3093, lng: 105.5968, priceMin: 1300000, priceMax: 3000000,
    landmarks: ['ĐH Công Nghệ Giao Thông Vận Tải (CS Vĩnh Phúc)', 'KCN Khai Quang', 'Vincom Plaza Vĩnh Yên'],
    propertyCount: 3,
  },

  // ─── 22. NAM ĐỊNH (TP. Nam Định) ───
  {
    district: 'Thành phố Nam Định', province: 'Nam Định',
    wards: ['Phường Lộc Vượng', 'Phường Vị Hoàng', 'Phường Trần Tế Xương', 'Phường Năng Tĩnh'],
    streets: ['Trần Hưng Đạo', 'Quang Trung', 'Điện Biên', 'Trần Đăng Ninh'],
    lat: 20.4345, lng: 106.1772, priceMin: 1200000, priceMax: 2800000,
    landmarks: ['ĐH Kinh Tế Kỹ Thuật Công Nghiệp (UNETI)', 'ĐH Điều Dưỡng Nam Định', 'ĐH Sư Phạm Kỹ Thuật Nam Định'],
    propertyCount: 3,
  },

  // ─── 23. THÁI BÌNH (TP. Thái Bình) ───
  {
    district: 'Thành phố Thái Bình', province: 'Thái Bình',
    wards: ['Phường Lê Hồng Phong', 'Phường Kỳ Bá', 'Phường Bồ Xuyên', 'Phường Trần Lãm'],
    streets: ['Lê Lợi', 'Lý Bôn', 'Trần Hưng Đạo', 'Quang Trung', 'Hai Bà Trưng'],
    lat: 20.4464, lng: 106.3365, priceMin: 1300000, priceMax: 2900000,
    landmarks: ['Trường Đại học Y Dược Thái Bình', 'Đại học Thái Bình', 'Bệnh viện Đa khoa tỉnh Thái Bình'],
    propertyCount: 3,
  },

  // ─── 24. PHÚ THỌ (TP. Việt Trì) ───
  {
    district: 'Thành phố Việt Trì', province: 'Phú Thọ',
    wards: ['Phường Tiên Cát', 'Phường Tân Dân', 'Phường Gia Cẩm', 'Phường Nông Trang'],
    streets: ['Hùng Vương', 'Nguyễn Tất Thành', 'Trần Phú', 'Châu Phong'],
    lat: 21.3228, lng: 105.4019, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường Đại học Hùng Vương', 'Bệnh viện Đa khoa tỉnh Phú Thọ', 'Vincom Plaza Việt Trì'],
    propertyCount: 3,
  },

  // ─── 25. THANH HÓA (TP. Thanh Hóa) ───
  {
    district: 'Thành phố Thanh Hóa', province: 'Thanh Hóa',
    wards: ['Phường Đông Vệ', 'Phường Điện Biên', 'Phường Ba Đình', 'Phường Lam Sơn'],
    streets: ['Quang Trung', 'Trần Phú', 'Lê Hoàn', 'Bà Triệu', 'Nguyễn Trãi'],
    lat: 19.8067, lng: 105.7852, priceMin: 1300000, priceMax: 3000000,
    landmarks: ['Trường Đại học Hồng Đức', 'ĐH Văn Hóa Thể Thao & Du Lịch Thanh Hóa', 'Bệnh viện Đa khoa tỉnh Thanh Hóa'],
    propertyCount: 3,
  },

  // ─── 26. QUẢNG NAM (TP. Tam Kỳ) ───
  {
    district: 'Thành phố Tam Kỳ', province: 'Quảng Nam',
    wards: ['Phường An Mỹ', 'Phường Tân Thạnh', 'Phường An Xuân', 'Phường Phước Hòa'],
    streets: ['Hùng Vương', 'Trần Cao Vân', 'Phan Châu Trinh', 'Huỳnh Thúc Kháng'],
    lat: 15.5652, lng: 108.4825, priceMin: 1200000, priceMax: 2800000,
    landmarks: ['Trường Đại học Quảng Nam', 'Bệnh viện Đa khoa tỉnh Quảng Nam', 'Quảng trường 24 Tháng 3'],
    propertyCount: 3,
  },

  // ─── 27. QUẢNG NGÃI (TP. Quảng Ngãi) ───
  {
    district: 'Thành phố Quảng Ngãi', province: 'Quảng Ngãi',
    wards: ['Phường Trần Phú', 'Phường Lê Hồng Phong', 'Phường Nghĩa Chánh'],
    streets: ['Quang Trung', 'Hùng Vương', 'Lê Lợi', 'Phan Đình Phùng'],
    lat: 15.1205, lng: 108.7923, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường Đại học Phạm Văn Đồng', 'ĐH Tài Chính Kế Toán', 'Bệnh viện Đa khoa tỉnh Quảng Ngãi'],
    propertyCount: 3,
  },

  // ─── 28. PHÚ YÊN (TP. Tuy Hòa) ───
  {
    district: 'Thành phố Tuy Hòa', province: 'Phú Yên',
    wards: ['Phường 5', 'Phường 7', 'Phường 9', 'Phường Phú Thạnh'],
    streets: ['Trần Hưng Đạo', 'Hùng Vương', 'Nguyễn Huệ', 'Lê Duẩn'],
    lat: 13.0882, lng: 109.3087, priceMin: 1200000, priceMax: 2800000,
    landmarks: ['Trường Đại học Phú Yên', 'ĐH Xây Dựng Miền Trung', 'Bãi biển Tuy Hòa'],
    propertyCount: 3,
  },

  // ─── 29. BÌNH THUẬN (TP. Phan Thiết) ───
  {
    district: 'Thành phố Phan Thiết', province: 'Bình Thuận',
    wards: ['Phường Phú Thủy', 'Phường Xuân An', 'Phường Đức Nghĩa', 'Phường Hàm Tiến'],
    streets: ['Trần Hưng Đạo', 'Tôn Đức Thắng', 'Thủ Khoa Huân', 'Nguyễn Tất Thành'],
    lat: 10.9333, lng: 108.1000, priceMin: 1400000, priceMax: 3200000,
    landmarks: ['Trường Đại học Phan Thiết', 'Bệnh viện Đa khoa tỉnh Bình Thuận', 'Lotte Mart Phan Thiết'],
    propertyCount: 3,
  },

  // ─── 30. ĐẮK LẮK (TP. Buôn Ma Thuột) ───
  {
    district: 'Thành phố Buôn Ma Thuột', province: 'Đắk Lắk',
    wards: ['Phường Tân An', 'Phường Tự An', 'Phường Thắng Lợi', 'Phường Tân Lợi'],
    streets: ['Lê Duẩn', 'Nguyễn Tất Thành', 'Phan Chu Trinh', 'Y Wang'],
    lat: 12.6675, lng: 108.0383, priceMin: 1300000, priceMax: 3000000,
    landmarks: ['Trường Đại học Tây Nguyên', 'ĐH Y Dược Buôn Ma Thuột', 'Bệnh viện Đa khoa Vùng Tây Nguyên'],
    propertyCount: 3,
  },

  // ─── 31. GIA LAI (TP. Pleiku) ───
  {
    district: 'Thành phố Pleiku', province: 'Gia Lai',
    wards: ['Phường Diên Hồng', 'Phường Hoa Lư', 'Phường Tây Sơn', 'Phường Hội Thương'],
    streets: ['Lê Duẩn', 'Hùng Vương', 'Trần Phú', 'Phạm Văn Đồng'],
    lat: 13.9833, lng: 108.0000, priceMin: 1200000, priceMax: 2800000,
    landmarks: ['Phân hiệu ĐH Nông Lâm TP.HCM tại Gia Lai', 'Bệnh viện Đa khoa tỉnh Gia Lai', 'Quảng trường Đại Đoàn Kết'],
    propertyCount: 3,
  },

  // ─── 32. BÀ RỊA - VŨNG TÀU (TP. Vũng Tàu) ───
  {
    district: 'Thành phố Vũng Tàu', province: 'Bà Rịa - Vũng Tàu',
    wards: ['Phường 7', 'Phường 8', 'Phường 9', 'Phường Thắng Tam'],
    streets: ['3 Tháng 2', 'Lê Hồng Phong', 'Nguyễn An Ninh', 'Trương Công Định', 'Thùy Vân'],
    lat: 10.3460, lng: 107.0843, priceMin: 1800000, priceMax: 4500000,
    landmarks: ['Trường ĐH Bà Rịa - Vũng Tàu (BVU)', 'Trường CĐ Kỹ Thuật Công Nghệ BRVT', 'Bãi Sau Vũng Tàu'],
    propertyCount: 3,
  },

  // ─── 33. TÂY NINH (TP. Tây Ninh) ───
  {
    district: 'Thành phố Tây Ninh', province: 'Tây Ninh',
    wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường Hiệp Ninh'],
    streets: ['Cách Mạng Tháng 8', '30 Tháng 4', 'Bời Lời', 'Trần Hưng Đạo'],
    lat: 11.3103, lng: 106.0983, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Bệnh viện Đa khoa tỉnh Tây Ninh', 'Vincom Plaza Tây Ninh', 'Tòa Thánh Tây Ninh'],
    propertyCount: 3,
  },

  // ─── 34. BÌNH PHƯỚC (TP. Đồng Xoài) ───
  {
    district: 'Thành phố Đồng Xoài', province: 'Bình Phước',
    wards: ['Phường Tân Phú', 'Phường Tân Bình', 'Phường Tiến Thành'],
    streets: ['Phú Riềng Đỏ', 'Hùng Vương', 'Quốc lộ 14', 'Lê Quý Đôn'],
    lat: 11.5333, lng: 106.8833, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường CĐ Bình Phước', 'Bệnh viện Đa khoa tỉnh Bình Phước', 'Quảng trường 23 Tháng 3'],
    propertyCount: 3,
  },

  // ─── 35. LONG AN (TP. Tân An) ───
  {
    district: 'Thành phố Tân An', province: 'Long An',
    wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 6'],
    streets: ['Hùng Vương', 'Quốc lộ 1A', 'Nguyễn Đình Chiểu', 'Trương Định'],
    lat: 10.5333, lng: 106.4000, priceMin: 1300000, priceMax: 3000000,
    landmarks: ['Trường ĐH Kinh Tế Công Nghiệp Long An', 'KCN Thuận Đạo (Bến Lức)', 'Vincom Plaza Tân An'],
    propertyCount: 3,
  },

  // ─── 36. VĨNH LONG (TP. Vĩnh Long) ───
  {
    district: 'Thành phố Vĩnh Long', province: 'Vĩnh Long',
    wards: ['Phường 1', 'Phường 2', 'Phường 4', 'Phường 8', 'Phường 9'],
    streets: ['Phạm Thái Bường', 'Nguyễn Huệ', 'Lê Thái Tổ', 'Trần Đại Nghĩa'],
    lat: 10.2537, lng: 105.9722, priceMin: 1300000, priceMax: 2800000,
    landmarks: ['Trường ĐH Sư Phạm Kỹ Thuật Vĩnh Long (VLUTE)', 'Trường ĐH Xây Dựng Miền Tây', 'ĐH Kinh Tế TP.HCM Phân hiệu Vĩnh Long'],
    propertyCount: 3,
  },

  // ─── 37. TRÀ VINH (TP. Trà Vinh) ───
  {
    district: 'Thành phố Trà Vinh', province: 'Trà Vinh',
    wards: ['Phường 1', 'Phường 5', 'Phường 6', 'Phường 7'],
    streets: ['Nguyễn Thị Minh Khai', 'Điện Biên Phủ', 'Phạm Ngũ Lão', 'Võ Văn Kiệt'],
    lat: 9.9347, lng: 106.3456, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường Đại học Trà Vinh (TVU)', 'Bệnh viện Đa khoa tỉnh Trà Vinh', 'Vincom Plaza Trà Vinh'],
    propertyCount: 3,
  },

  // ─── 38. KIÊN GIANG (TP. Rạch Giá) ───
  {
    district: 'Thành phố Rạch Giá', province: 'Kiên Giang',
    wards: ['Phường Vĩnh Thanh Vân', 'Phường An Hòa', 'Phường Vĩnh Lạc', 'Phường Rạch Sỏi'],
    streets: ['Nguyễn Trung Trực', 'Trần Phú', 'Lâm Quang Ky', 'Lạc Hồng', '3 Tháng 2'],
    lat: 10.0125, lng: 105.0809, priceMin: 1400000, priceMax: 3200000,
    landmarks: ['Trường Đại học Kiên Giang', 'Bệnh viện Đa khoa tỉnh Kiên Giang', 'Khu Lấn biển Rạch Giá'],
    propertyCount: 3,
  },

  // ─── 39. ĐỒNG THÁP (TP. Cao Lãnh) ───
  {
    district: 'Thành phố Cao Lãnh', province: 'Đồng Tháp',
    wards: ['Phường 1', 'Phường 2', 'Phường 4', 'Phường Hòa Thuận'],
    streets: ['Nguyễn Huệ', 'Lý Thường Kiệt', '30 Tháng 4', 'Phạm Hữu Lầu'],
    lat: 10.4602, lng: 105.6328, priceMin: 1200000, priceMax: 2800000,
    landmarks: ['Trường Đại học Đồng Tháp (DThU)', 'Bệnh viện Đa khoa Đồng Tháp', 'Vincom Plaza Cao Lãnh'],
    propertyCount: 3,
  },

  // ─── 40. BẾN TRE (TP. Bến Tre) ───
  {
    district: 'Thành phố Bến Tre', province: 'Bến Tre',
    wards: ['Phường An Hội', 'Phường 6', 'Phường Phú Khương', 'Phường Phú Tân'],
    streets: ['Đồng Văn Cống', 'Đại Lộ Đồng Khởi', 'Nguyễn Huệ', 'Hùng Vương'],
    lat: 10.2415, lng: 106.3758, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Phân hiệu ĐHQG TP.HCM tại Bến Tre', 'Bệnh viện Nguyễn Đình Chiểu', 'Chợ Bến Tre'],
    propertyCount: 3,
  },

  // ─── 41. BẠC LIÊU (TP. Bạc Liêu) ───
  {
    district: 'Thành phố Bạc Liêu', province: 'Bạc Liêu',
    wards: ['Phường 1', 'Phường 3', 'Phường 7', 'Phường 8'],
    streets: ['Trần Phú', 'Hòa Bình', 'Hai Bà Trưng', 'Nguyễn Tất Thành'],
    lat: 9.2941, lng: 105.7278, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường Đại học Bạc Liêu (BLU)', 'Bệnh viện Đa khoa tỉnh Bạc Liêu', 'Quảng trường Hùng Vương Bạc Liêu'],
    propertyCount: 3,
  },

  // ─── 42. CÀ MAU (TP. Cà Mau) ───
  {
    district: 'Thành phố Cà Mau', province: 'Cà Mau',
    wards: ['Phường 1', 'Phường 2', 'Phường 5', 'Phường 6'],
    streets: ['Trần Hưng Đạo', 'Phan Ngọc Hiển', 'Nguyễn Trãi', 'Ngô Quyền'],
    lat: 9.1769, lng: 105.1524, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Bệnh viện Đa khoa tỉnh Cà Mau', 'Trường CĐ Cộng đồng Cà Mau', 'Vincom Plaza Cà Mau'],
    propertyCount: 3,
  },

  // ─── 43. NINH BÌNH (TP. Ninh Bình) ───
  {
    district: 'Thành phố Ninh Bình', province: 'Ninh Bình',
    wards: ['Phường Vân Giang', 'Phường Nam Thành', 'Phường Đông Thành', 'Phường Bích Đào'],
    streets: ['Trần Hưng Đạo', 'Lê Đại Hành', 'Tuệ Tĩnh', 'Lương Văn Tụy'],
    lat: 20.2506, lng: 105.9745, priceMin: 1300000, priceMax: 2800000,
    landmarks: ['Trường Đại học Hoa Lư', 'Bệnh viện Đa khoa tỉnh Ninh Bình', 'Cố đô Hoa Lư'],
    propertyCount: 3,
  },

  // ─── 44. LÀO CAI (TP. Lào Cai) ───
  {
    district: 'Thành phố Lào Cai', province: 'Lào Cai',
    wards: ['Phường Cốc Lếu', 'Phường Kim Tân', 'Phường Bắc Lệnh'],
    streets: ['Hoàng Liên', 'Quy Hóa', 'Nguyễn Huệ', 'Trần Hưng Đạo'],
    lat: 22.4856, lng: 103.9707, priceMin: 1300000, priceMax: 2800000,
    landmarks: ['Phân hiệu ĐH Thái Nguyên tại Lào Cai', 'Bệnh viện Đa khoa tỉnh Lào Cai', 'Cửa khẩu Quốc tế Lào Cai'],
    propertyCount: 3,
  },

  // ─── 45. SƠN LA (TP. Sơn La) ───
  {
    district: 'Thành phố Sơn La', province: 'Sơn La',
    wards: ['Phường Quyết Thắng', 'Phường Tô Hiệu', 'Phường Chiềng Lề'],
    streets: ['Chu Văn Thịnh', 'Tô Hiệu', 'Giảng Lắc', 'Hoàng Quốc Việt'],
    lat: 21.3283, lng: 103.9148, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường Đại học Tây Bắc', 'Bệnh viện Đa khoa tỉnh Sơn La', 'Vincom Plaza Sơn La'],
    propertyCount: 3,
  },

  // ─── 46. LẠNG SƠN (TP. Lạng Sơn) ───
  {
    district: 'Thành phố Lạng Sơn', province: 'Lạng Sơn',
    wards: ['Phường Hoàng Văn Thụ', 'Phường Tam Thanh', 'Phường Vĩnh Trại'],
    streets: ['Trần Phú', 'Bà Triệu', 'Lê Lợi', 'Hùng Vương'],
    lat: 21.8537, lng: 106.7618, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường CĐ Sư phạm Lạng Sơn', 'Bệnh viện Đa khoa tỉnh Lạng Sơn', 'Chợ Đông Kinh'],
    propertyCount: 3,
  },

  // ─── 47. HÒA BÌNH (TP. Hòa Bình) ───
  {
    district: 'Thành phố Hòa Bình', province: 'Hòa Bình',
    wards: ['Phường Phương Lâm', 'Phường Đồng Tiến', 'Phường Tân Thịnh'],
    streets: ['Cù Chính Lan', 'Chi Lăng', 'An Dương Vương', 'Trần Hưng Đạo'],
    lat: 20.8172, lng: 105.3376, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường CĐ Sư phạm Hòa Bình', 'Thủy điện Hòa Bình', 'Vincom Plaza Hòa Bình'],
    propertyCount: 3,
  },

  // ─── 48. TUYÊN QUANG (TP. Tuyên Quang) ───
  {
    district: 'Thành phố Tuyên Quang', province: 'Tuyên Quang',
    wards: ['Phường Tân Quang', 'Phường Minh Xuân', 'Phường Phan Thiết'],
    streets: ['Bình Thuận', 'Quang Trung', 'Tân Trào', 'Lê Lợi'],
    lat: 21.8236, lng: 105.2144, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Trường Đại học Tân Trào', 'Bệnh viện Đa khoa tỉnh Tuyên Quang'],
    propertyCount: 3,
  },

  // ─── 49. HÀ NAM (TP. Phủ Lý) ───
  {
    district: 'Thành phố Phủ Lý', province: 'Hà Nam',
    wards: ['Phường Minh Khai', 'Phường Lương Khánh Thiện', 'Phường Quang Trung'],
    streets: ['Biên Hòa', 'Lê Hoàn', 'Đinh Tiên Hoàng', 'Trần Phú'],
    lat: 20.5413, lng: 105.9137, priceMin: 1300000, priceMax: 2800000,
    landmarks: ['Khu Y tế Kỹ thuật cao (CS2 Bệnh viện Bạch Mai & Việt Đức)', 'ĐH Sư Phạm Hà Nội (CS Hà Nam)', 'ĐH Thương Mại (CS Hà Nam)'],
    propertyCount: 3,
  },

  // ─── 50. QUẢNG TRỊ (TP. Đông Hà) ───
  {
    district: 'Thành phố Đông Hà', province: 'Quảng Trị',
    wards: ['Phường 1', 'Phường 2', 'Phường 5', 'Phường Đông Lương'],
    streets: ['Lê Duẩn', 'Hùng Vương', 'Trần Hưng Đạo', 'Quốc lộ 9'],
    lat: 16.8172, lng: 107.0984, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Phân hiệu ĐH Huế tại Quảng Trị', 'Bệnh viện Đa khoa tỉnh Quảng Trị', 'Vincom Plaza Đông Hà'],
    propertyCount: 3,
  },

  // ─── 51. QUẢNG BÌNH (TP. Đồng Hới) ───
  {
    district: 'Thành phố Đồng Hới', province: 'Quảng Bình',
    wards: ['Phường Đồng Phú', 'Phường Hải Đình', 'Phường Bắc Lý'],
    streets: ['Lý Thường Kiệt', 'Quang Trung', 'Trần Hưng Đạo', 'Hữu Nghị'],
    lat: 17.4690, lng: 106.6225, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Trường Đại học Quảng Bình', 'Bệnh viện Hữu nghị Việt Nam - Cu Ba Đồng Hới', 'Ga Đồng Hới'],
    propertyCount: 3,
  },

  // ─── 52. SÓC TRĂNG (TP. Sóc Trăng) ───
  {
    district: 'Thành phố Sóc Trăng', province: 'Sóc Trăng',
    wards: ['Phường 1', 'Phường 2', 'Phường 3', 'Phường 6'],
    streets: ['Hai Bà Trưng', 'Hùng Vương', 'Lê Duẩn', 'Trần Hưng Đạo'],
    lat: 9.6033, lng: 105.9722, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Trường CĐ Cộng đồng Sóc Trăng', 'Bệnh viện Đa khoa tỉnh Sóc Trăng', 'Chợ Trung tâm Sóc Trăng'],
    propertyCount: 3,
  },

  // ─── 53. HẬU GIANG (TP. Vị Thanh) ───
  {
    district: 'Thành phố Vị Thanh', province: 'Hậu Giang',
    wards: ['Phường 1', 'Phường 3', 'Phường 4', 'Phường 5'],
    streets: ['Trần Hưng Đạo', '3 Tháng 2', 'Nguyễn Công Trứ', 'Lê Hồng Phong'],
    lat: 9.7844, lng: 105.4703, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Bệnh viện Đa khoa tỉnh Hậu Giang', 'Vincom Plaza Vị Thanh'],
    propertyCount: 3,
  },

  // ─── 54. KON TUM (TP. Kon Tum) ───
  {
    district: 'Thành phố Kon Tum', province: 'Kon Tum',
    wards: ['Phường Quyết Thắng', 'Phường Quang Trung', 'Phường Thắng Lợi'],
    streets: ['Phan Đình Phùng', 'Bà Triệu', 'Trần Hưng Đạo', 'Lê Hồng Phong'],
    lat: 14.3544, lng: 108.0078, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Phân hiệu ĐH Đà Nẵng tại Kon Tum', 'Bệnh viện Đa khoa tỉnh Kon Tum', 'Cầu treo Kon Klor'],
    propertyCount: 3,
  },

  // ─── 55. ĐẮK NÔNG (TP. Gia Nghĩa) ───
  {
    district: 'Thành phố Gia Nghĩa', province: 'Đắk Nông',
    wards: ['Phường Nghĩa Thành', 'Phường Nghĩa Đức', 'Phường Nghĩa Phú'],
    streets: ['23 Tháng 3', 'Hùng Vương', 'Tôn Đức Thắng', 'Quang Trung'],
    lat: 11.9922, lng: 107.6961, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Bệnh viện Đa khoa tỉnh Đắk Nông', 'Tượng đài N Trang Lơng', 'Hồ Thiên Nga'],
    propertyCount: 3,
  },

  // ─── 56. NINH THUẬN (TP. Phan Rang - Tháp Chàm) ───
  {
    district: 'Thành phố Phan Rang - Tháp Chàm', province: 'Ninh Thuận',
    wards: ['Phường Kinh Dinh', 'Phường Thanh Sơn', 'Phường Phước Mỹ'],
    streets: ['Thống Nhất', '21 Tháng 8', 'Ngô Gia Tự', 'Yên Ninh'],
    lat: 11.5658, lng: 108.9886, priceMin: 1200000, priceMax: 2600000,
    landmarks: ['Phân hiệu ĐH Nông Lâm TP.HCM tại Ninh Thuận', 'Bệnh viện Đa khoa tỉnh Ninh Thuận', 'Tháp Po Klong Garai'],
    propertyCount: 3,
  },

  // ─── 57. YÊN BÁI (TP. Yên Bái) ───
  {
    district: 'Thành phố Yên Bái', province: 'Yên Bái',
    wards: ['Phường Đồng Tâm', 'Phường Yên Ninh', 'Phường Minh Tân'],
    streets: ['Đinh Tiên Hoàng', 'Điện Biên', 'Nguyễn Thái Học', 'Trần Hưng Đạo'],
    lat: 21.7228, lng: 104.9114, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Trường CĐ Sư phạm Yên Bái', 'Bệnh viện Đa khoa tỉnh Yên Bái', 'Vincom Plaza Yên Bái'],
    propertyCount: 3,
  },

  // ─── 58. BẮC GIANG (TP. Bắc Giang & KCN Vân Trung/Quang Châu) ───
  {
    district: 'Thành phố Bắc Giang', province: 'Bắc Giang',
    wards: ['Phường Ngô Quyền', 'Phường Trần Phú', 'Phường Lê Lợi', 'Phường Dĩnh Kế'],
    streets: ['Hùng Vương', 'Nguyễn Thị Lưu', 'Lê Lợi', 'Hoàng Văn Thụ', 'Trần Nguyên Hãn'],
    lat: 21.2731, lng: 106.1946, priceMin: 1400000, priceMax: 3500000,
    landmarks: ['KCN Quang Châu (Foxconn/Luxshare)', 'KCN Vân Trung', 'Bệnh viện Đa khoa tỉnh Bắc Giang', 'Vincom Plaza Bắc Giang'],
    propertyCount: 3,
  },

  // ─── 59. BẮC KẠN (TP. Bắc Kạn) ───
  {
    district: 'Thành phố Bắc Kạn', province: 'Bắc Kạn',
    wards: ['Phường Đức Xuân', 'Phường Sông Cầu', 'Phường Phùng Chí Kiên'],
    streets: ['Trường Chinh', 'Kon Tum', 'Đội Kỳ', 'Hùng Vương'],
    lat: 22.1472, lng: 105.8344, priceMin: 1100000, priceMax: 2400000,
    landmarks: ['Bệnh viện Đa khoa tỉnh Bắc Kạn', 'Quảng trường Nhà văn hóa Bắc Kạn'],
    propertyCount: 2,
  },

  // ─── 60. CAO BẰNG (TP. Cao Bằng) ───
  {
    district: 'Thành phố Cao Bằng', province: 'Cao Bằng',
    wards: ['Phường Hợp Giang', 'Phường Sông Bằng', 'Phường Sông Hiến'],
    streets: ['Bế Văn Đàn', 'Kim Đồng', 'Xuân Trường', 'Hoàng Đình Giong'],
    lat: 22.6658, lng: 106.2575, priceMin: 1100000, priceMax: 2500000,
    landmarks: ['Trường CĐ Sư phạm Cao Bằng', 'Bệnh viện Đa khoa tỉnh Cao Bằng', 'Tượng đài Chủ tịch Hồ Chí Minh'],
    propertyCount: 2,
  },

  // ─── 61. HÀ GIANG (TP. Hà Giang) ───
  {
    district: 'Thành phố Hà Giang', province: 'Hà Giang',
    wards: ['Phường Trần Phú', 'Phường Minh Khai', 'Phường Nguyễn Trãi'],
    streets: ['Nguyễn Trãi', 'Trần Hưng Đạo', 'Lý Tự Trọng', 'Lê Quý Đôn'],
    lat: 22.8233, lng: 104.9839, priceMin: 1100000, priceMax: 2500000,
    landmarks: ['Trường CĐ Sư phạm Hà Giang', 'Cột mốc số 0 Hà Giang', 'Bệnh viện Đa khoa tỉnh Hà Giang'],
    propertyCount: 2,
  },

  // ─── 62. ĐIỆN BIÊN (TP. Điện Biên Phủ) ───
  {
    district: 'Thành phố Điện Biên Phủ', province: 'Điện Biên',
    wards: ['Phường Mường Thanh', 'Phường Nam Thanh', 'Phường Tân Thanh'],
    streets: ['Võ Nguyên Giáp', 'Trần Can', 'Nguyễn Chí Thanh', 'Hoàng Văn Thái'],
    lat: 21.3869, lng: 103.0188, priceMin: 1200000, priceMax: 2500000,
    landmarks: ['Trường CĐ Sư phạm Điện Biên', 'Bệnh viện Đa khoa tỉnh Điện Biên', 'Bảo tàng Chiến thắng Lịch sử Điện Biên Phủ'],
    propertyCount: 2,
  },

  // ─── 63. LAI CHÂU (TP. Lai Châu) ───
  {
    district: 'Thành phố Lai Châu', province: 'Lai Châu',
    wards: ['Phường Tân Phong', 'Phường Quyết Thắng', 'Phường Quyết Tiến'],
    streets: ['Trần Phú', 'Lê Duẩn', 'Trần Hưng Đạo', 'Nguyễn Trãi'],
    lat: 22.3967, lng: 103.4683, priceMin: 1100000, priceMax: 2500000,
    landmarks: ['Trường CĐ Cộng đồng Lai Châu', 'Bệnh viện Đa khoa tỉnh Lai Châu', 'Quảng trường Nhân dân Lai Châu'],
    propertyCount: 2,
  },
];

// ─────────────────────────────────────────────────
//  PROPERTY NAME & DESCRIPTION TEMPLATES
// ─────────────────────────────────────────────────

const PROP_NAME_PREFIXES = [
  'Nhà trọ', 'Phòng trọ', 'KTX cao cấp', 'Căn hộ dịch vụ', 'Khu trọ sinh viên',
  'Homestay', 'Residence', 'House', 'Ký túc xá', 'Chung cư mini', 'Studio',
  'Tòa nhà căn hộ', 'Dãy trọ tiện nghi', 'Nhà trọ hiện đại',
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
  'Quang Minh', 'Hồng Phát', 'Bình Minh', 'Sao Mai', 'Hải Đăng',
  'Hoàng Hà', 'Nam Long', 'Vĩnh Lộc', 'Phú Cường', 'Khánh An',
  'Thiên Ân', 'Tâm An', 'Cẩm Tú', 'Bảo An', 'Gia Bảo', 'Đức Trí',
  'Thành Công', 'Khởi Sắc', 'Phát Đạt', 'Vinh Hoa', 'Phúc Thịnh',
  'Sông Hàn', 'Lam Sơn', 'Hương Giang', 'Bạch Đằng', 'Hồng Hà',
  'Thăng Long', 'Tây Đô', 'Đại Nài', 'Xuân Thủy', 'Lạc Hồng',
  'Vĩnh Yên', 'Bắc Ninh', 'Hạ Long', 'Việt Trì', 'Buôn Ma Thuột',
  'Tuy Hòa', 'Phan Thiết', 'Vũng Tàu', 'Bến Tre', 'Cao Lãnh',
  'Cà Mau', 'Rạch Giá', 'Hồng Đức', 'Tây Nguyên', 'Sông Tiền',
  'Sông Hậu', 'Hoa Lư', 'Hòa Bình', 'Tây Bắc', 'Kinh Bắc',
];

// ─────────────────────────────────────────────────
//  LISTING TITLE & DESCRIPTION HELPERS
// ─────────────────────────────────────────────────

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  STUDIO: 'Phòng studio',
  APARTMENT: 'Căn hộ mini',
  HOUSE: 'Phòng trọ',
  DORMITORY: 'Phòng KTX cao cấp',
  SLEEPBOX: 'Sleepbox riêng tư',
  OTHER: 'Phòng cho thuê',
};

const FEATURES = [
  'full nội thất cao cấp',
  'mới xây 100%, có gác lửng',
  'ban công thoáng mát, view đẹp',
  'giá rẻ sinh viên, giờ tự do',
  'có máy lạnh Inverter, tủ lạnh',
  'khép kín, sạch sẽ thoáng đãng',
  'bếp riêng, tách phòng ngủ',
  'an ninh 24/7, khóa vân tay',
  'thang máy êm ái, bãi xe rộng',
  'tiện nghi hiện đại, không chung chủ',
];

function generateTitle(
  rng: ReturnType<typeof createRng>,
  roomType: RoomType,
  area: number,
  price: number,
  street: string,
  district: string,
  landmarks: string[],
): string {
  const typeLabel = ROOM_TYPE_LABELS[roomType];
  const priceText = `${(price / 1000000).toFixed(1)}tr`.replace('.0', '');
  const feature = rng.pick(FEATURES);
  const landmark = rng.pick(landmarks);

  const templates = [
    `${typeLabel} ${feature} đường ${street}, ${district} — ${priceText}/tháng`,
    `Cho thuê ${typeLabel.toLowerCase()} ${area}m² gần ${landmark}, ${district} [${feature}]`,
    `${typeLabel} ${area}m² mới đẹp đường ${street} gần ${landmark} — ${priceText}`,
    `[${district}] ${typeLabel} ${feature}, giờ tự do, gần ${landmark}`,
    `Phòng ${feature} ${area}m² ${district}, chỉ ${priceText}/tháng (gần ${landmark})`,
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
  street: string,
  ward: string,
  district: string,
  province: string,
  landmarks: string[],
): string {
  const elecPrice = rng.pick([3000, 3500, 3800]);
  const waterPrice = rng.pick([20000, 25000, 80000]);
  const waterUnit = waterPrice > 50000 ? 'đ/người/tháng' : 'đ/m³';
  const landmark = rng.pick(landmarks);
  const distance = rng.pick(['150m', '300m', '500m', '700m', '1km', '1.2km']);
  const amenityStr = amenityNames.join(', ');
  const rules = rng.pick([
    'Giờ giấc tự do 100%, không chung chủ, khóa cổng vân tay FaceID hiện đại.',
    'Giờ giấc tự do, có bảo vệ trực tòa nhà, camera an ninh giám sát 24/24.',
    'Tự do sinh hoạt, bạn bè và người thân đến chơi thoải mái, khu dân cư trí thức yên tĩnh.',
    'Không chung chủ, chìa khóa trao tay, vệ sinh khu vực công cộng hàng tuần sạch sẽ.',
  ]);

  return [
    `📍 VỊ TRÍ: Đường ${street}, ${ward}, ${district}, ${province}. Vị trí trung tâm thuận tiện, cách ${landmark} chỉ khoảng ${distance}, gần chợ dân sinh, siêu thị mini, trạm xe buýt và các tiện ích ăn uống sầm uất.`,
    `🏠 THÔNG TIN PHÒNG: Phòng tại tầng ${floor}, diện tích ${area}m², thiết kế hiện đại, vuông vắn, có cửa sổ/ban công lấy sáng và gió trời tự nhiên cực kỳ thoáng mát.`,
    `✨ TIỆN NGHI SẴN CÓ: ${amenityStr}. Khách thuê dọn vali vào ở ngay không cần mua sắm thêm.`,
    `💡 CHI PHÍ SINH HOẠT RÕ RÀNG MINH BẠCH:`,
    `- Điện: ${elecPrice.toLocaleString('vi-VN')}đ/kWh (công tơ điện riêng từng phòng).`,
    `- Nước: ${waterPrice.toLocaleString('vi-VN')}${waterUnit}.`,
    `- Internet Wifi cáp quang tốc độ cao: 50.000đ - 80.000đ/phòng.`,
    `- Bãi để xe: Miễn phí chỗ để xe máy trong nhà có camera giám sát.`,
    `🔒 AN NINH & NỘI QUY: ${rules}`,
    `📞 LIÊN HỆ: Vui lòng liên hệ trực tiếp qua số điện thoại hoặc Zalo để được hỗ trợ và hẹn lịch xem phòng miễn phí bất cứ lúc nào!`
  ].join('\n\n');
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
  const imageCount = rng.int(2, 4);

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

      // Generate unique property name with district context
      let propName: string;
      let attempt = 0;
      do {
        const prefix = rng.pick(PROP_NAME_PREFIXES);
        const suffix = rng.pick(PROP_NAME_SUFFIXES);
        propName = attempt > 20
          ? `${prefix} ${suffix} ${p + 1} - ${dist.district}`
          : `${prefix} ${suffix} - ${dist.district}`;
        attempt++;
      } while (usedNames.has(propName));
      usedNames.add(propName);

      const street = rng.pick(dist.streets);
      const ward = rng.pick(dist.wards);
      
      // Realistic address numbers according to regional conventions
      const isNorthern = dist.province === 'Hà Nội' || dist.province === 'Thái Nguyên';
      const houseNum = isNorthern
        ? rng.pick([`Số ${rng.int(10, 160)}`, `Ngõ ${rng.int(12, 98)}, Số ${rng.int(2, 45)}`, `${rng.int(15, 120)}`])
        : rng.pick([`Số ${rng.int(12, 280)}`, `Hẻm ${rng.int(20, 150)}/${rng.int(1, 18)}`, `${rng.int(18, 195)}/${rng.int(2, 25)}`]);

      // Small realistic geographic offsets (~300m - 600m from district/landmark center)
      const latOffset = (rng.next() - 0.5) * 0.009;
      const lngOffset = (rng.next() - 0.5) * 0.009;

      // 2–5 rooms per property
      const roomCount = rng.int(2, 5);
      const rooms: RoomSeed[] = [];

      // Distribution across room types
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

        // Price: district base * room type multiplier * slight variation
        const basePrice = (dist.priceMin + dist.priceMax) / 2;
        const rawPrice = basePrice * config.priceMult * (0.85 + rng.next() * 0.3);
        const rentalPrice = Math.round(rawPrice / 100000) * 100000; // round to 100k

        const amenityCount = rng.int(config.amenityCount[0], config.amenityCount[1]);
        const amenityNames = rng.pickN(config.amenityPool, amenityCount);

        // ~88% rooms have a listing, ~12% unlisted/vacant
        const hasListing = rng.next() < 0.88;

        // Status: 82% PUBLISHED, 8% DRAFT, 5% PENDING, 3% HIDDEN, 2% EXPIRED
        let status: ListingStatus;
        const statusRoll = rng.next();
        if (statusRoll < 0.82) status = ListingStatus.PUBLISHED;
        else if (statusRoll < 0.90) status = ListingStatus.DRAFT;
        else if (statusRoll < 0.95) status = ListingStatus.PENDING;
        else if (statusRoll < 0.98) status = ListingStatus.HIDDEN;
        else status = ListingStatus.EXPIRED;

        // VIP Tier distribution for published listings
        let vipTier: ListingPackageTier = ListingPackageTier.NORMAL;
        let priorityLevel = 0;
        let packageExpiredAt: Date | undefined;

        if (status === ListingStatus.PUBLISHED) {
          const tierRoll = rng.next();
          const expDate = new Date();
          expDate.setDate(expDate.getDate() + rng.int(7, 30));

          if (tierRoll < 0.08) {
            vipTier = ListingPackageTier.VIP_DIAMOND;
            priorityLevel = 3;
            packageExpiredAt = expDate;
          } else if (tierRoll < 0.22) {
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

        // Đơn giá dịch vụ chuẩn thực tế theo mô hình phòng trọ Việt Nam
        let electricityPrice: number | undefined = undefined;
        let waterPrice: number | undefined = undefined;
        let internetPrice: number | undefined = undefined;

        if (roomType === RoomType.STUDIO) {
          electricityPrice = rng.pick([3500, 3800, 4000]); // VNĐ/kWh
          waterPrice = rng.pick([80000, 100000, 120000]);   // VNĐ/tháng
          internetPrice = rng.pick([50000, 80000, 100000]); // VNĐ/tháng
        } else if (roomType === RoomType.APARTMENT) {
          electricityPrice = rng.pick([3800, 4000, 4200]);
          waterPrice = rng.pick([100000, 120000, 150000]);
          internetPrice = rng.pick([80000, 100000, undefined]); // Căn hộ cao cấp có thể miễn phí wifi
        } else if (roomType === RoomType.HOUSE) {
          electricityPrice = rng.pick([3000, 3500]);
          waterPrice = rng.pick([70000, 80000, 100000]);
          internetPrice = rng.pick([50000, 80000]);
        }
        // DORMITORY & SLEEPBOX (KTX giường tầng): Giữ undefined (chuẩn thực tế: bao trọn gói chi phí trong giá phòng)

        // Hai hàm soạn cũ vẫn được gọi để dãy số ngẫu nhiên không đổi (nếu bỏ, mọi dãy trọ sinh ra sau
        // đó sẽ khác với dữ liệu đang có). Nội dung của chúng không còn được dùng: tiêu đề và mô tả lấy
        // từ đúng dữ liệu của phòng, xem listing-copy.ts.
        let copy: { title: string; description: string } | undefined;
        if (hasListing) {
          generateTitle(rng, roomType, area, rentalPrice, street, dist.district, dist.landmarks);
          const legacy = generateDescription(rng, roomType, area, floor, rentalPrice, amenityNames, street, ward, dist.district, dist.province, dist.landmarks);
          const facts: ListingCopyFacts = {
            seedKey: `${propName}|${roomNumber}`,
            roomType,
            rentalType: config.rentalType,
            area,
            floor,
            maxOccupants,
            rentalPrice,
            deposit: rentalPrice,
            electricityPrice,
            waterPrice,
            internetPrice,
            amenityNames,
            address: `${houseNum} Đường ${street}`,
            ward,
            district: dist.district,
            province: dist.province,
            landmark: /cách (.+?) chỉ khoảng/.exec(legacy)?.[1],
          };
          copy = { title: composeTitle(facts), description: composeDescription(facts) };
        }

        const listing: ListingSeed | undefined = copy
          ? {
            title: copy.title,
            description: copy.description,
            rentalPrice,
            deposit: rentalPrice,
            electricityPrice,
            waterPrice,
            internetPrice,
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
        description: `${propName} tọa lạc tại ${ward}, ${dist.district}, ${dist.province}. Vị trí đẹp, gần ${dist.landmarks.slice(0, 2).join(', ')}. Khu vực an ninh, đầy đủ tiện ích xung quanh.`,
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
