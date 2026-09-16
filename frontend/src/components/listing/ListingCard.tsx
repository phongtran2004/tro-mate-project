"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, MapPin, CheckCircle2, Gem, Crown, ShieldCheck, Camera, AlertTriangle } from "lucide-react";
import { RoomListing } from "@/types/listing";
import { formatArea, formatPrice, timeAgo } from "@/lib/utils";
import { useSaved } from "@/context/SavedContext";
import { ReportModal } from "@/components/listing/ReportModal";
import { toast } from "sonner";

interface ListingCardProps {
  listing: RoomListing;
  layout?: "grid" | "list";
}

export function ListingCard({ listing, layout = "grid" }: ListingCardProps) {
  const { isSaved, toggleSave } = useSaved();
  const [isReportOpen, setIsReportOpen] = useState(false);
  const saved = isSaved(listing.id);

  const handleHeartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleSave(listing.id);
  };

  const handleReportClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsReportOpen(true);
  };

  const isDiamond = listing.vipTier === "VIP_DIAMOND";
  const isGold = listing.vipTier === "VIP_GOLD";
  const isSilver = listing.vipTier === "VIP_SILVER";
  const isVip = isDiamond || isGold || isSilver;

  return (
    <>
      <div
        className={`group bg-white rounded-xl border transition-all duration-150 hover:shadow-sm overflow-hidden flex ${layout === "grid" ? "flex-col" : "flex-col sm:flex-row"
          } ${isDiamond ? "border-red-200" : isGold ? "border-amber-200" : "border-slate-200"}`}
      >
        {/* Image Container */}
        <Link
          href={`/phong-tro/${listing.slug}`}
          className={`relative block overflow-hidden bg-slate-100 ${layout === "grid" ? "w-full aspect-[4/3]" : "w-full sm:w-60 aspect-[4/3] sm:aspect-auto shrink-0"
            }`}
        >
          <Image
            src={listing.images[0] || "/images/room-fallback.svg"}
            alt={listing.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover group-hover:scale-105 transition-transform duration-200"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
            }}
          />

          {/* Top Badges */}
          <div className="absolute top-2 left-2 flex gap-1 z-10">
            {listing.isVerified && (
              <span className="inline-flex items-center gap-1 bg-[#10b981] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                <CheckCircle2 className="w-3 h-3" /> XÁC THỰC
              </span>
            )}
            {isDiamond && (
              <span className="inline-flex items-center gap-1 bg-[#e03c31] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                <Gem className="w-3 h-3" /> VIP KIM CƯƠNG
              </span>
            )}
            {isGold && (
              <span className="inline-flex items-center gap-1 bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                <Crown className="w-3 h-3" /> VIP VÀNG
              </span>
            )}
            {isSilver && (
              <span className="inline-flex items-center gap-1 bg-slate-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                <ShieldCheck className="w-3 h-3" /> VIP BẠC
              </span>
            )}
          </div>

          {/* Photo Count badge */}
          <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
            <Camera className="w-3 h-3" />
            <span>{listing.images.length}</span>
          </div>
        </Link>

        {/* Details Container */}
        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
          <div>
            {/* Title */}
            <Link href={`/phong-tro/${listing.slug}`} className="block">
              <h3 className="font-bold text-sm text-slate-800 group-hover:text-[#e03c31] transition-colors line-clamp-2 mb-2 leading-snug">
                {listing.title}
              </h3>
            </Link>

            {/* Price & Area matching Batdongsan red style */}
            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-base font-bold text-[#e03c31]">
                {formatPrice(listing.price.monthly)}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                · {formatArea(listing.area)}
              </span>
            </div>

            {/* Location */}
            <div className="flex items-center text-xs text-slate-500 gap-1 mb-2">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">
                {listing.location.district}, {listing.location.province}
              </span>
            </div>
          </div>

          {/* Card Footer: Time, Report & Wishlist Buttons */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-400">
            <span>{timeAgo(listing.updatedAt || listing.createdAt)}</span>
            <div className="flex items-center gap-1.5">
              {/* Report button */}
              <button
                onClick={handleReportClick}
                type="button"
                className="p-1.5 rounded-full border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50/70 transition-colors cursor-pointer"
                title="Báo cáo tin đăng vi phạm / Báo xấu"
              >
                <AlertTriangle className="w-4 h-4" />
              </button>

              {/* Saved wishlist button */}
              <button
                onClick={handleHeartClick}
                type="button"
                className={`p-1.5 rounded-full border transition-colors cursor-pointer ${saved
                  ? "bg-red-50 border-red-200 text-[#e03c31]"
                  : "border-slate-200 text-slate-400 hover:text-slate-700 hover:border-slate-300 bg-white"
                  }`}
                title={saved ? "Bỏ lưu tin" : "Lưu tin"}
              >
                <Heart className={`w-4 h-4 ${saved ? "fill-current" : ""}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Report Modal */}
      <ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        listingId={listing.id}
        listingTitle={listing.title}
      />
    </>
  );
}


