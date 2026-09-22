"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ZoomIn, ZoomOut, X, Gem, Crown } from "lucide-react";
import { RoomListing } from "@/types/listing";
import { formatPrice } from "@/lib/utils";
import { VipBadge, VerifiedBadge } from "@/components/common/Badge";

interface MapViewProps {
  listings: RoomListing[];
  selectedListing: RoomListing | null;
  onSelectListing: (listing: RoomListing | null) => void;
}

export function MapView({ listings, selectedListing, onSelectListing }: MapViewProps) {
  const [zoomLevel, setZoomLevel] = useState(13);

  return (
    <div className="relative w-full h-full min-h-[500px] bg-[#e5e3df] rounded-xl overflow-hidden border border-slate-200 shadow-inner">
      {/* Simulated High-Quality Map Graphic Canvas */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-transform duration-200"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1600&q=80')`,
          filter: "saturate(0.7) contrast(1.1) brightness(1.05)",
          transform: `scale(${1 + (zoomLevel - 13) * 0.1})`,
        }}
      />
      {/* Semi-transparent grid & road style overlay */}
      <div className="absolute inset-0 bg-[#f8f9fa]/75" />

      {/* Map Control Buttons */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-1 bg-white rounded-lg shadow-sm border border-slate-200 p-1">
        <button
          onClick={() => setZoomLevel((z) => Math.min(16, z + 1))}
          className="p-2 hover:bg-slate-100 rounded-md text-slate-700 transition-colors"
          title="Phóng to"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoomLevel((z) => Math.max(10, z - 1))}
          className="p-2 hover:bg-slate-100 rounded-md text-slate-700 transition-colors"
          title="Thu nhỏ"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
      </div>

      {/* Map Top Notification Bar */}
      <div className="absolute top-4 left-4 z-20 bg-white px-3 py-1.5 rounded-lg shadow-xs border border-slate-200 flex items-center gap-2 text-xs font-semibold text-slate-800">
        <span className="w-2 h-2 rounded-full bg-emerald-500" />
        <span>Đang hiển thị {listings.length} phòng trọ trên bản đồ</span>
      </div>

      {/* Map Markers */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {listings.map((listing, index) => {
          const isSelected = selectedListing?.id === listing.id;
          const isDiamond = listing.vipTier === "VIP_DIAMOND";
          const isGold = listing.vipTier === "VIP_GOLD";

          const positions = [
            { top: "35%", left: "45%" },
            { top: "25%", left: "65%" },
            { top: "55%", left: "30%" },
            { top: "68%", left: "55%" },
            { top: "42%", left: "20%" },
            { top: "28%", left: "35%" },
            { top: "60%", left: "75%" },
            { top: "75%", left: "40%" },
          ];
          const pos = positions[index % positions.length];

          return (
            <div
              key={listing.id}
              style={{ top: pos.top, left: pos.left }}
              className="absolute pointer-events-auto transform -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all duration-150"
              onClick={() => onSelectListing(listing)}
            >
              {/* Marker Badge */}
              <div
                className={`group flex items-center gap-1 px-2 py-0.5 rounded-full shadow-xs font-bold text-xs transition-transform hover:scale-105 ${isSelected
                    ? "bg-slate-900 text-white ring-2 ring-red-400 scale-105 z-30"
                    : isDiamond
                      ? "bg-[#e03c31] text-white"
                      : isGold
                        ? "bg-amber-500 text-white"
                        : "bg-white text-slate-800 border border-slate-300"
                  }`}
              >
                {isDiamond && <Gem className="w-3 h-3 text-white" />}
                {isGold && <Crown className="w-3 h-3 text-white" />}
                <span>{formatPrice(listing.price.monthly, true).replace("/tháng", "")}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Room Popup Card overlay at bottom */}
      {selectedListing && (
        <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-96 z-30 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className="bg-white rounded-xl shadow-md border border-slate-200 p-3 relative flex gap-3">
            <button
              onClick={() => onSelectListing(null)}
              className="absolute top-2 right-2 p-1 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-20 h-20 rounded-lg overflow-hidden relative bg-slate-100 shrink-0">
              <Image
                src={selectedListing.images[0]}
                alt={selectedListing.title}
                fill
                className="object-cover"
              />
            </div>

            <div className="flex-1 min-w-0 pr-4">
              <div className="mb-1">
                {selectedListing.vipTier && selectedListing.vipTier !== "NORMAL" ? (
                  <VipBadge tier={selectedListing.vipTier} size="xs" />
                ) : (
                  <VerifiedBadge size="xs" />
                )}
              </div>
              <h4 className="font-bold text-xs text-slate-900 line-clamp-1">
                {selectedListing.title}
              </h4>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {selectedListing.location.district}, {selectedListing.location.province}
              </p>
              <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100">
                <span className="font-bold text-[#e03c31] text-xs">
                  {formatPrice(selectedListing.price.monthly)}
                </span>
                <Link
                  href={`/phong-tro/${selectedListing.slug}`}
                  className="text-xs text-blue-600 font-semibold hover:underline"
                >
                  Xem tin →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

