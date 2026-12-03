"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, MapPin, Camera, GraduationCap, Route, Video, Zap, Crown } from "lucide-react";
import { RoomListing } from "@/types/listing";
import { formatArea, formatPrice, timeAgo } from "@/lib/utils";
import { useSaved } from "@/context/SavedContext";
import { VerifiedBadge, VipBadge } from "@/components/common/Badge";
import { markListingClicked } from "@/lib/viewTracking";

interface ListingCardProps {
  listing: RoomListing;
  layout?: "grid" | "list";
  distanceText?: string;
  /** Chú thích nguồn của khoảng cách/thời gian (hiện khi rê chuột lên nhãn). */
  distanceTitle?: string;
  disableNavigation?: boolean;
  target?: string;
  isTop1Spotlight?: boolean;
}

export function ListingCard({
  listing,
  layout = "grid",
  distanceText,
  distanceTitle,
  disableNavigation = false,
  target,
  isTop1Spotlight = false,
}: ListingCardProps) {
  const { isSaved, toggleSave } = useSaved();
  const saved = isSaved(listing.id);

  const handleHeartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleSave(listing.id);
  };

  const imageClass = `relative block overflow-hidden bg-slate-100 ${
    layout === "grid"
      ? "w-full aspect-[4/3]"
      : "w-full sm:w-60 aspect-[4/3] sm:aspect-auto shrink-0"
  }`;

  const imageContent = (
    <>
      <Image
        src={listing.images[0] || "/images/room-fallback.svg"}
        alt={listing.title}
        fill
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        className="object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
        onError={(e) => {
          (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
        }}
      />

      {/* Top Badges (Sử dụng hệ thống Badge chuẩn hóa) */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10 flex-wrap">
        {isTop1Spotlight && (
          <div className="bg-[#e03c31] text-white text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs">
            <Zap className="w-3 h-3 fill-amber-300 text-amber-300" />
            <span>Đang đẩy tin</span>
          </div>
        )}
        {listing.isVerified && <VerifiedBadge overlay size="xs" />}
        {listing.vipTier && listing.vipTier !== "NORMAL" && (
          <VipBadge tier={listing.vipTier} overlay size="xs" />
        )}
      </div>

      {/* Media Count badges (Video & Photos) */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 z-10">
        {listing.videoUrl && (
          <div className="bg-rose-600/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs animate-pulse">
            <Video className="w-3 h-3 text-white fill-white" />
            <span>Video</span>
          </div>
        )}
        <div className="bg-black/60 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
          <Camera className="w-3 h-3 text-slate-300" />
          <span>{listing.images.length}</span>
        </div>
      </div>
    </>
  );

  return (
    <>
      <div
        className={`group bg-white rounded-xl transition-all duration-300 overflow-hidden flex ${
          isTop1Spotlight
            ? "border border-amber-300 shadow-xs"
            : "border border-slate-200/80 hover:border-slate-300"
        } ${layout === "grid" ? "flex-col" : "flex-col sm:flex-row"}`}
      >
        {/* Image Container */}
        {disableNavigation ? (
          <div className={imageClass}>{imageContent}</div>
        ) : (
          <Link
            href={`/phong-tro/${listing.slug}`}
            onClick={() => markListingClicked(listing.id)}
            target={target}
            rel={target === "_blank" ? "noopener noreferrer" : undefined}
            className={imageClass}
          >
            {imageContent}
          </Link>
        )}

        {/* Details Container */}
        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
          <div>
            {/* Title */}
            {disableNavigation ? (
              <div className="block">
                <h3 className="font-semibold text-sm text-slate-800 group-hover:text-amber-600 transition-colors line-clamp-2 h-10 leading-snug mb-1.5">
                  {listing.title}
                </h3>
              </div>
            ) : (
              <Link
                href={`/phong-tro/${listing.slug}`}
                onClick={() => markListingClicked(listing.id)}
                target={target}
                rel={target === "_blank" ? "noopener noreferrer" : undefined}
                className="block"
              >
                <h3 className="font-semibold text-sm text-slate-800 group-hover:text-amber-600 transition-colors line-clamp-2 h-10 leading-snug mb-1.5">
                  {listing.title}
                </h3>
              </Link>
            )}

            {/* Price & Area */}
            <div className="flex items-baseline gap-2 mb-1.5">
              <span className="text-base font-bold text-red-600">
                {formatPrice(listing.price.monthly)}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                · {formatArea(listing.area)}
              </span>
            </div>

            {/* Location */}
            <div className="flex items-center text-xs text-slate-500 gap-1.5 mb-2">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">
                {listing.location.district}, {listing.location.province}
              </span>
            </div>

            {/* Distance Badge */}
            {distanceText && (() => {
              const isUserDistance = distanceText.toLowerCase().includes("bạn");
              return (
                <div
                  title={distanceTitle}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-semibold text-[11px] mb-2 border w-fit ${
                    isUserDistance
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200/70"
                      : "bg-amber-50 text-amber-800 border-amber-200/70"
                  }`}
                >
                  {isUserDistance ? (
                    <Route className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <GraduationCap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  )}
                  <span className="truncate">{distanceText}</span>
                </div>
              );
            })()}
          </div>

          {/* Card Footer: Thời gian đăng & Nút Lưu tin tối giản (bỏ icon cảnh báo) */}
          <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 text-xs text-slate-400">
            <span>{timeAgo(listing.postedAt || listing.createdAt)}</span>
            <button
              onClick={handleHeartClick}
              type="button"
              className={`p-1 transition-colors cursor-pointer ${saved
                ? "text-rose-500"
                : "text-slate-400 hover:text-rose-500"
                }`}
              title={saved ? "Bỏ lưu tin" : "Lưu tin"}
            >
              <Heart className={`w-4 h-4 ${saved ? "fill-current text-rose-500" : ""}`} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}


