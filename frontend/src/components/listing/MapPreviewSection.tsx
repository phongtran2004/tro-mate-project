/**
 * MapPreviewSection — Batdongsan-style
 * - Embedded mini-map (MapLibre GL)
 * - Distance card (nếu đã bật định vị)
 * - "Tìm trên Bản đồ" link -> /ban-do?lat=X&lng=Y
 */
"use client";

import React, { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { MapPin, Navigation, LocateFixed, AlertCircle, Loader2 } from "lucide-react";
import { RoomListing } from "@/types/listing";
import { useUserLocation } from "@/hooks/useUserLocation";
import { calculateHaversineDistanceKm, formatDistance } from "@/lib/geo";
import { describeTravelDetail, OSM_ATTRIBUTION, ROAD_TRAVEL_HINT } from "@/lib/geo/travel";
import { useTravelTimes } from "@/hooks/useTravelTimes";

const ListingMiniMap = dynamic(
  () => import("@/components/map/ListingMiniMap").then((m) => m.ListingMiniMap),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center" style={{ height: 240 }}>
        <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
      </div>
    ),
  }
);

interface MapPreviewSectionProps {
  listing: RoomListing;
}

export function MapPreviewSection({ listing }: MapPreviewSectionProps) {
  const { location: userLocation, status: geoStatus, hasLocation, requestLocation } = useUserLocation();

  useEffect(() => {
    if (geoStatus === "idle") requestLocation({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const coords = listing.location?.coordinates;
  const rawCoords = listing.location?.rawCoordinates;
  const hasRoomCoords = Boolean(rawCoords);

  const distanceKm =
    hasLocation && hasRoomCoords && userLocation && coords
      ? calculateHaversineDistanceKm(userLocation.lat, userLocation.lng, coords.lat, coords.lng)
      : null;

  // Thời gian theo đường đi từ máy chủ (OSRM); trong lúc chờ hoặc khi lỗi vẫn hiện ước tính tại chỗ
  const travelDestinations = useMemo(
    () => (rawCoords ? [{ id: listing.id, lat: rawCoords.lat, lng: rawCoords.lng }] : []),
    [listing.id, rawCoords]
  );
  const roadTravel = useTravelTimes(hasLocation ? userLocation : null, travelDestinations, { debounceMs: 0 });
  const travel = distanceKm !== null ? describeTravelDetail(distanceKm, roadTravel.get(listing.id)) : null;

  const mapHref =
    hasRoomCoords && coords
      ? `/ban-do?lat=${coords.lat}&lng=${coords.lng}&listingId=${listing.id}`
      : "/ban-do";

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">Vị trí trên bản đồ</h2>
      </div>

      {/* Address */}
      <div className="flex items-start gap-2 px-5 pb-3">
        <MapPin className="w-4 h-4 text-[#e03c31] shrink-0 mt-0.5" />
        <p className="text-sm text-slate-700 leading-snug">{listing.location.fullAddress}</p>
      </div>

      {/* Mini-map */}
      <div className="px-4 pb-3">
        {hasRoomCoords && coords ? (
          <ListingMiniMap lat={coords.lat} lng={coords.lng} userLocation={userLocation} height={240} />
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 flex items-center gap-3 p-4">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" />
            <p className="text-xs text-amber-800">
              Phòng trọ này chưa được gắn tọa độ GPS. Bản đồ hiển thị ước tính theo quận/huyện.
            </p>
          </div>
        )}
      </div>

      {/* Distance / CTA */}
      <div className="border-t border-slate-100">
        {hasLocation && travel && distanceKm !== null && (
          <div className="px-5 py-3 bg-gradient-to-r from-emerald-50 to-teal-50/40 border-b border-emerald-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-emerald-700 font-semibold uppercase tracking-wide">Khoảng cách từ vị trí của bạn</p>
                <p className="text-2xl font-extrabold text-emerald-800 leading-tight">{travel.distance}</p>
                {travel.time && <p className="text-sm font-semibold text-emerald-700">{travel.time}</p>}
                {travel.isRoad ? (
                  <p className="text-[10px] text-emerald-600 mt-0.5">
                    {ROAD_TRAVEL_HINT}, chưa tính kẹt xe giờ cao điểm; đường chim bay {formatDistance(distanceKm)} ·{" "}
                    {OSM_ATTRIBUTION}
                  </p>
                ) : (
                  <p className="text-[10px] text-emerald-600 mt-0.5">
                    đường chim bay (Haversine){travel.time ? "; thời gian ước tính theo tốc độ trung bình trong phố" : ""}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {!hasLocation && geoStatus !== "requesting" && (
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center shrink-0">
              <LocateFixed className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-800">Phòng này có cách bạn xa không?</p>
              <p className="text-xs text-slate-500">Bật định vị để xem khoảng cách thực tế</p>
            </div>
            <button
              type="button"
              onClick={() => requestLocation()}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Bật định vị
            </button>
          </div>
        )}

        {geoStatus === "requesting" && (
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang xác định vị trí...</span>
          </div>
        )}

        <Link
          href={mapHref}
          className="flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50 hover:text-[#e03c31] transition-colors group"
        >
          <svg className="w-4 h-4 text-slate-400 group-hover:text-[#e03c31] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
          <span>Xem vị trí trên Bản đồ đầy đủ</span>
        </Link>
      </div>
    </div>
  );
}
