"use client";

import React, { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin, Trophy } from "lucide-react";
import { RoomListing } from "@/types/listing";
import { formatArea, formatPrice } from "@/lib/utils";
import { VerifiedBadge, VipBadge } from "@/components/common/Badge";
import { markListingClicked } from "@/lib/viewTracking";

// Dữ liệu tin đăng mẫu chất lượng cao (dùng khi danh sách đang tải hoặc chưa đủ 5 bài)
const FALLBACK_TOP_LISTINGS: RoomListing[] = [
  {
    id: "top-1",
    slug: "phong-studio-full-noi-that-quan-1-gan-dh-su-pham",
    title: "Phòng studio full nội thất Quận 1 gần ĐH Sư Phạm, ĐH Sài Gòn",
    description: "Phòng mới 100%, ban công thoáng mát, bảo vệ 24/7, giờ giấc tự do.",
    category: "CAN_HO_MINI",
    price: { monthly: 3800000 },
    area: 28,
    images: ["https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80"],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận 1",
      ward: "Phường Bến Nghé",
      street: "Nguyễn Thị Minh Khai",
      fullAddress: "Nguyễn Thị Minh Khai, Quận 1, TP. Hồ Chí Minh",
      coordinates: { lat: 10.7769, lng: 106.7009 },
    },
    status: "PUBLISHED",
    vipTier: "VIP_DIAMOND",
    isVerified: true,
    isDirectOwner: true,
    landlord: { id: "u1", name: "Chủ trọ Minh Khang", phoneNumber: "0901234567", isVerified: true },
    amenities: [],
    performance: { views: 420, leadsCount: 18, savedCount: 45 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    expiresAt: new Date().toISOString(),
  },
  {
    id: "top-2",
    slug: "quan-thanh-xuan-phong-studio-an-ninh-24-7",
    title: "Quận Thanh Xuân: phòng studio an ninh 24/7",
    description: "Khép kín hoàn toàn, điều hòa, nóng lạnh, gần bến xe buýt.",
    category: "PHONG_TRO",
    price: { monthly: 2600000 },
    area: 23,
    images: ["https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80"],
    location: {
      province: "Hà Nội",
      district: "Quận Thanh Xuân",
      ward: "Phường Khương Mai",
      street: "Nguyễn Trãi",
      fullAddress: "Nguyễn Trãi, Quận Thanh Xuân, Hà Nội",
      coordinates: { lat: 20.998, lng: 105.815 },
    },
    status: "PUBLISHED",
    vipTier: "VIP_GOLD",
    isVerified: true,
    isDirectOwner: true,
    landlord: { id: "u2", name: "Cô Hoa", phoneNumber: "0912345678", isVerified: true },
    amenities: [],
    performance: { views: 310, leadsCount: 12, savedCount: 28 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    expiresAt: new Date().toISOString(),
  },
  {
    id: "top-3",
    slug: "sleepbox-cao-cap-may-lanh-24-7-ke-ben-dh-hutech",
    title: "Sleepbox cao cấp máy lạnh 24/7 kế bên ĐH Hutech, ngã tư Hàng Xanh",
    description: "Bao trọn gói điện nước, khóa vân tay, không gian yên tĩnh học tập.",
    category: "KTX_SLEEPBOX",
    price: { monthly: 1800000 },
    area: 12,
    images: ["https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80"],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Thạnh",
      ward: "Phường 25",
      street: "Điện Biên Phủ",
      fullAddress: "Điện Biên Phủ, Quận Bình Thạnh, TP. Hồ Chí Minh",
      coordinates: { lat: 10.801, lng: 106.711 },
    },
    status: "PUBLISHED",
    vipTier: "VIP_DIAMOND",
    isVerified: true,
    isDirectOwner: true,
    landlord: { id: "u3", name: "Quản lý Tuấn", phoneNumber: "0933445566", isVerified: true },
    amenities: [],
    performance: { views: 540, leadsCount: 25, savedCount: 60 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    expiresAt: new Date().toISOString(),
  },
  {
    id: "top-4",
    slug: "phong-tro-19m2-quan-binh-thanh-khep-kin",
    title: "Phòng trọ 19m² Quận Bình Thạnh — khép kín, gần ĐH Ngoại Thương",
    description: "Phòng thoáng có gác lửng, nấu ăn thoải mái, không chung chủ.",
    category: "PHONG_TRO",
    price: { monthly: 2800000 },
    area: 19,
    images: ["https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80"],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Thạnh",
      ward: "Phường 25",
      street: "D2 (Nguyễn Gia Trí)",
      fullAddress: "Nguyễn Gia Trí, Quận Bình Thạnh, TP. Hồ Chí Minh",
      coordinates: { lat: 10.803, lng: 106.714 },
    },
    status: "PUBLISHED",
    vipTier: "VIP_GOLD",
    isVerified: true,
    isDirectOwner: true,
    landlord: { id: "u4", name: "Anh Nam", phoneNumber: "0944556677", isVerified: true },
    amenities: [],
    performance: { views: 290, leadsCount: 9, savedCount: 31 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    expiresAt: new Date().toISOString(),
  },
  {
    id: "top-5",
    slug: "quan-binh-tan-phong-tro-an-ninh-24-7",
    title: "Quận Bình Tân: phòng trọ an ninh 24/7 giá 1.6 triệu",
    description: "Nhà xe rộng rãi, camera an ninh, gần chợ và siêu thị Aeon Mall.",
    category: "PHONG_TRO",
    price: { monthly: 1600000 },
    area: 15,
    images: ["https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=800&q=80"],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Tân",
      ward: "Phường Bình Trị Đông B",
      street: "Tên Lửa",
      fullAddress: "Đường Tên Lửa, Quận Bình Tân, TP. Hồ Chí Minh",
      coordinates: { lat: 10.758, lng: 106.611 },
    },
    status: "PUBLISHED",
    vipTier: "NORMAL",
    isVerified: true,
    isDirectOwner: true,
    landlord: { id: "u5", name: "Chị Hạnh", phoneNumber: "0977889900", isVerified: true },
    amenities: [],
    performance: { views: 180, leadsCount: 7, savedCount: 19 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    expiresAt: new Date().toISOString(),
  },
];

interface BestChoiceSectionProps {
  listings?: RoomListing[];
}

export function BestChoiceSection({ listings = [] }: BestChoiceSectionProps) {
  // Lấy Top 5 tin đăng phòng trọ (ưu tiên từ DB thật, nếu chưa có thì dùng bộ mock chuẩn)
  const topListings = useMemo(() => {
    if (listings && listings.length >= 5) {
      return listings.slice(0, 5);
    }
    if (listings && listings.length > 0) {
      return [...listings, ...FALLBACK_TOP_LISTINGS].slice(0, 5);
    }
    return FALLBACK_TOP_LISTINGS;
  }, [listings]);

  const heroListing = topListings[0];
  const gridListings = topListings.slice(1, 5);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
      {/* Tiêu đề mục */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 sm:mb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Lựa chọn tốt nhất dành cho bạn
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Các tin đăng phòng trọ được hệ thống đánh giá cao nhất về vị trí, giá cả và độ tin cậy
          </p>
        </div>
      </div>

      {/* Bố cục Bento Grid chuẩn Batdongsan: 1 Tin lớn Top 1 bên trái + 4 Tin Top 2-5 (2x2) bên phải */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 auto-rows-fr">
        {/* === CARD TOP 1 (Bên trái, chiếm 2 cột x 2 hàng trên Desktop) === */}
        {heroListing && (
          <Link
            key={heroListing.id}
            href={`/phong-tro/${heroListing.slug}`}
            onClick={() => markListingClicked(heroListing.id)}
            className="relative rounded-xl overflow-hidden border border-slate-200 shadow-xs block sm:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] group cursor-pointer"
          >
            {/* Ảnh phòng trọ thực tế */}
            <Image
              src={heroListing.images[0] || "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80"}
              alt={heroListing.title}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />

            {/* Lớp gradient tối hơn ở đáy để tôn nổi bật chữ và giá */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 via-40% to-black/30" />

            {/* Góc trên: Badge TOP 1 và Loại gói tin VIP + Xác thực */}
            <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-10">
              <span className="inline-flex items-center gap-1.5 bg-amber-500 text-white font-extrabold text-xs px-3 py-1 rounded-full shadow-sm">
                <Trophy className="w-3.5 h-3.5" />
                TOP 1 • PHÙ HỢP NHẤT
              </span>

              <div className="flex items-center gap-1.5">
                {heroListing.isVerified && (
                  <VerifiedBadge overlay size="sm" label="Xác thực" />
                )}
                {heroListing.vipTier && heroListing.vipTier !== "NORMAL" && (
                  <VipBadge tier={heroListing.vipTier} overlay size="sm" />
                )}
              </div>
            </div>

            {/* Góc dưới: Thông tin tin đăng phòng trọ */}
            <div className="absolute bottom-4 left-4 right-4 text-white z-10">
              {/* Mức giá (vàng ấm dịu mắt, không chói) & Diện tích */}
              <div className="flex items-baseline gap-2 mb-1.5">
                <span className="text-xl sm:text-2xl font-extrabold text-amber-400 drop-shadow-sm">
                  {formatPrice(heroListing.price.monthly)}
                </span>
                <span className="text-slate-200 text-sm font-medium">
                  · {formatArea(heroListing.area)}
                </span>
              </div>

              {/* Tiêu đề tin đăng */}
              <h3 className="font-bold text-base sm:text-lg md:text-xl text-white leading-snug line-clamp-2 drop-shadow-sm mb-2">
                {heroListing.title}
              </h3>

              {/* Vị trí tin đăng */}
              <div className="flex items-center gap-1.5 text-xs text-slate-200 font-medium">
                <MapPin className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                <span className="truncate">
                  {heroListing.location.district ? `${heroListing.location.district}, ` : ""}
                  {heroListing.location.province}
                </span>
              </div>
            </div>
          </Link>
        )}

        {/* === 4 CARDS TOP 2, 3, 4, 5 (Bên phải, lưới 2x2) === */}
        {gridListings.map((listing, index) => {
          const rank = index + 2; // Rank 2, 3, 4, 5
          return (
            <Link
              key={listing.id}
              href={`/phong-tro/${listing.slug}`}
              onClick={() => markListingClicked(listing.id)}
              className="relative rounded-xl overflow-hidden border border-slate-200 shadow-xs block min-h-[175px] sm:min-h-[190px] group cursor-pointer"
            >
              {/* Ảnh phòng trọ thực tế */}
              <Image
                src={listing.images[0] || "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80"}
                alt={listing.title}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="object-cover"
              />

              {/* Lớp gradient: Đáy tối đậm (from-black/95 via-black/60) để tôn chữ, phần trên trong trẻo để thấy ảnh */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 via-45% to-transparent" />

              {/* Góc trên: Badge thứ tự #2, #3, #4, #5 + Loại gói tin VIP + Xác thực */}
              <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 z-10">
                <span className="inline-flex items-center bg-black/60 backdrop-blur-xs text-white font-bold text-[11px] px-2 py-0.5 rounded-full border border-white/20">
                  #{rank}
                </span>

                <div className="flex items-center gap-1">
                  {listing.isVerified && (
                    <VerifiedBadge overlay size="xs" label="Xác thực" />
                  )}
                  {listing.vipTier && listing.vipTier !== "NORMAL" && (
                    <VipBadge tier={listing.vipTier} overlay size="xs" />
                  )}
                </div>
              </div>

              {/* Góc dưới: Giá (vàng ấm nổi bật), Tiêu đề, Vị trí */}
              <div className="absolute bottom-3.5 left-3.5 right-3.5 text-white z-10">
                <div className="flex items-baseline gap-1 mb-0.5">
                  <span className="text-sm font-bold text-amber-400 drop-shadow-xs">
                    {formatPrice(listing.price.monthly)}
                  </span>
                  <span className="text-slate-200 text-[11px] font-medium">
                    · {formatArea(listing.area)}
                  </span>
                </div>

                <h4 className="font-semibold text-xs text-white leading-snug line-clamp-1 mb-1 drop-shadow-xs">
                  {listing.title}
                </h4>

                <div className="flex items-center gap-1 text-[10.5px] text-slate-300">
                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">
                    {listing.location.district ? `${listing.location.district}, ` : ""}
                    {listing.location.province}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default BestChoiceSection;
