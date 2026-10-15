"use client";

/**
 * ListingMiniMap — Bản đồ thu nhỏ nhúng trong trang chi tiết tin đăng
 * Style: Batdongsan.com.vn / Google Maps preview
 * - Pin đỏ vị trí phòng trọ (custom SVG)
 * - Pulsing dot xanh vị trí người dùng (reuse tromate-user-marker CSS)
 * - NavigationControl + / -
 * - Không cần API key — dùng OpenFreeMap tiles
 */

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

// Cấu hình URL Web Worker cho MapLibre GL 6 trong môi trường Next.js/Webpack
if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
}

const GOOGLE_ROADMAP_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    "google-roadmap": {
      type: "raster",
      tiles: [
        "https://mt0.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=vi",
        "https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=vi",
        "https://mt2.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=vi",
        "https://mt3.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=vi",
      ],
      tileSize: 256,
      attribution: "© Google Maps",
    },
  },
  layers: [
    {
      id: "google-roadmap-layer",
      type: "raster",
      source: "google-roadmap",
      minzoom: 0,
      maxzoom: 20,
    },
  ],
};

interface ListingMiniMapProps {
  lat: number;
  lng: number;
  userLocation?: { lat: number; lng: number } | null;
  height?: number; // mặc định 240px
}

export function ListingMiniMap({ lat, lng, userLocation, height = 240 }: ListingMiniMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);

  // Khởi tạo bản đồ — chỉ chạy 1 lần
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: GOOGLE_ROADMAP_STYLE,
      center: [lng, lat],
      zoom: 15,
      minZoom: 5,
      maxZoom: 18.5,
      interactive: true,
      attributionControl: false,
      renderWorldCopies: false,
    });

    mapRef.current = map;

    map.on("load", () => {
      map.resize();
    });

    const timer = setTimeout(() => {
      map.resize();
    }, 150);

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "bottom-right"
    );

    map.on("error", (e: any) => {
      console.warn("[ListingMiniMap]", e?.error?.message);
    });

    // Pin đỏ vị trí phòng trọ — SVG tùy chỉnh như Batdongsan
    const pinEl = document.createElement("div");
    pinEl.style.cssText = "width:36px;height:44px;cursor:default;";
    pinEl.innerHTML = `
      <svg viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg" width="36" height="44">
        <filter id="ms-shadow" x="-20%" y="-10%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.32)"/>
        </filter>
        <path d="M18 0C8.059 0 0 8.059 0 18c0 9.941 18 26 18 26S36 27.941 36 18C36 8.059 27.941 0 18 0z"
              fill="#e03c31" filter="url(#ms-shadow)"/>
        <circle cx="18" cy="18" r="8" fill="white"/>
        <circle cx="18" cy="18" r="5" fill="#e03c31"/>
      </svg>`;

    new maplibregl.Marker({ element: pinEl })
      .setLngLat([lng, lat])
      .addTo(map);

    return () => {
      clearTimeout(timer);
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng]);

  // Cập nhật pin người dùng
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (!userLocation) return;

    const el = document.createElement("div");
    el.className = "cursor-pointer group select-none flex flex-col items-center";
    el.title = "Vị trí của bạn";
    el.innerHTML = `
      <div class="relative flex items-center justify-center">
        <div class="absolute -bottom-1 w-6 h-2 rounded-full bg-blue-500/30 blur-[2px] animate-pulse"></div>
        <svg viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg" width="30" height="38" style="filter: drop-shadow(0 3px 5px rgba(37,99,235,0.45));">
          <path d="M18 0C8.059 0 0 8.059 0 18c0 9.941 18 26 18 26S36 27.941 36 18C36 8.059 27.941 0 18 0z" fill="#2563eb"/>
          <circle cx="18" cy="18" r="7.5" fill="white"/>
          <circle cx="18" cy="18" r="4.5" fill="#2563eb"/>
        </svg>
      </div>
    `;

    userMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "bottom" })
      .setLngLat([userLocation.lng, userLocation.lat])
      .addTo(map);
  }, [userLocation]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: `${height}px` }}
      className="rounded-xl overflow-hidden border border-slate-200"
    />
  );
}
