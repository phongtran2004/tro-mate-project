"use client";

import React, { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Compass,
  Layers,
  GraduationCap,
  Maximize2,
  Minimize2,
  Info,
  Home,
} from "lucide-react";
import { RoomListing } from "@/types/listing";
import { formatArea, formatPrice } from "@/lib/utils";
import {
  LandmarkPoint,
  createGeoJsonCircle,
  VIETNAM_BOUNDS,
  VIETNAM_BOUNDARY_GEOJSON,
  PROVINCE_CENTROIDS,
  PROVINCES,
} from "@/lib/geo";

// Cấu hình URL Web Worker cho MapLibre GL 6 trong môi trường Next.js/Webpack
if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
}

/** Tránh lỗi XSS và gãy cấu trúc HTML khi chèn chuỗi người dùng vào popup innerHTML */
function escapeHtml(str: string): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

interface MapViewProps {
  listings: RoomListing[];
  selectedListing: RoomListing | null;
  onSelectListing: (listing: RoomListing | null) => void;
  centerLandmark?: LandmarkPoint | null;
  radiusKm?: number | null;
  selectedProvince?: string;
  resetTrigger?: number;
  onViewportChange?: (bounds: maplibregl.LngLatBounds, zoom: number) => void;
  onResetCenter?: () => void;
  className?: string;
}

/** Tọa độ trung tâm toàn cảnh Việt Nam chuẩn Batdongsan */
const VIETNAM_CENTER: [number, number] = [108.0, 16.0];
const VIETNAM_DEFAULT_ZOOM = 4.5;

/** Ngưỡng Zoom hiển thị ghim chi tiết theo chuẩn Hình 1 & 2 Batdongsan (Zoom < 8.5: ẩn ghim; Zoom >= 8.5: hiện ghim) */
export const ZOOM_MARKER_THRESHOLD = 8.5;

/**
 * Hàm thêm lớp phủ ranh giới Việt Nam màu xanh ngọc thanh lịch chuẩn Batdongsan
 */
const ensureVietnamBoundary = (map: maplibregl.Map) => {
  try {
    const existingSource = map.getSource("vietnam-boundary-source") as maplibregl.GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(VIETNAM_BOUNDARY_GEOJSON as any);
    } else {
      map.addSource("vietnam-boundary-source", {
        type: "geojson",
        data: VIETNAM_BOUNDARY_GEOJSON as any,
      });
    }

    if (!map.getLayer("vietnam-boundary-fill")) {
      map.addLayer({
        id: "vietnam-boundary-fill",
        type: "fill",
        source: "vietnam-boundary-source",
        maxzoom: ZOOM_MARKER_THRESHOLD,
        paint: {
          "fill-color": "#008d7d",
          "fill-opacity": 0.32,
        },
      });
    }

    if (!map.getLayer("vietnam-boundary-line")) {
      map.addLayer({
        id: "vietnam-boundary-line",
        type: "line",
        source: "vietnam-boundary-source",
        maxzoom: ZOOM_MARKER_THRESHOLD,
        paint: {
          "line-color": "#005a49",
          "line-width": 2.0,
          "line-opacity": 0.90,
        },
      });
    }
  } catch (e) {
    console.error("ensureVietnamBoundary error:", e);
  }
};

/**
 * Cấu hình Style bản đồ chuẩn Batdongsan.com.vn & Google Maps
 * Tích hợp sẵn lớp phủ ranh giới Việt Nam (Boundary Overlay) ngay từ tầng phong cách
 */
const BASEMAP_STYLES: Record<string, maplibregl.StyleSpecification> = {
  roadmap: {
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
        attribution: "© Google Maps, Chuẩn phong cách Batdongsan",
      },
      "vietnam-boundary-source": {
        type: "geojson",
        data: VIETNAM_BOUNDARY_GEOJSON as any,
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
      {
        id: "vietnam-boundary-fill",
        type: "fill",
        source: "vietnam-boundary-source",
        maxzoom: ZOOM_MARKER_THRESHOLD,
        paint: {
          "fill-color": "#008d7d",
          "fill-opacity": 0.32,
        },
      },
      {
        id: "vietnam-boundary-line",
        type: "line",
        source: "vietnam-boundary-source",
        maxzoom: ZOOM_MARKER_THRESHOLD,
        paint: {
          "line-color": "#005a49",
          "line-width": 2.0,
          "line-opacity": 0.90,
        },
      },
    ],
  },
  satellite: {
    version: 8,
    sources: {
      "google-satellite": {
        type: "raster",
        tiles: [
          "https://mt0.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=vi",
          "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=vi",
          "https://mt2.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=vi",
          "https://mt3.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=vi",
        ],
        tileSize: 256,
        attribution: "© Google Maps Vệ Tinh",
      },
      "vietnam-boundary-source": {
        type: "geojson",
        data: VIETNAM_BOUNDARY_GEOJSON as any,
      },
    },
    layers: [
      {
        id: "google-satellite-layer",
        type: "raster",
        source: "google-satellite",
        minzoom: 0,
        maxzoom: 20,
      },
      {
        id: "vietnam-boundary-fill",
        type: "fill",
        source: "vietnam-boundary-source",
        maxzoom: ZOOM_MARKER_THRESHOLD,
        paint: {
          "fill-color": "#008d7d",
          "fill-opacity": 0.32,
        },
      },
      {
        id: "vietnam-boundary-line",
        type: "line",
        source: "vietnam-boundary-source",
        maxzoom: ZOOM_MARKER_THRESHOLD,
        paint: {
          "line-color": "#005a49",
          "line-width": 2.0,
          "line-opacity": 0.90,
        },
      },
    ],
  },
};

export function MapView({
  listings,
  selectedListing,
  onSelectListing,
  centerLandmark = null,
  radiusKm = null,
  selectedProvince = "",
  resetTrigger = 0,
  onViewportChange,
  onResetCenter,
  className = "",
}: MapViewProps) {
  const containerWrapperRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<{ id: string; marker: maplibregl.Marker; el: HTMLElement }[]>([]);
  const landmarkMarkerRef = useRef<maplibregl.Marker | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);

  const [isLoaded, setIsLoaded] = useState(false);
  const [is3DMode, setIs3DMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentZoom, setCurrentZoom] = useState(VIETNAM_DEFAULT_ZOOM);
  const [mapStyle, setMapStyle] = useState<"roadmap" | "satellite">("roadmap");
  const [mapMoveTick, setMapMoveTick] = useState(0);

  const prevMapStyleRef = useRef(mapStyle);

  // Khởi tạo: Mặc định focus toàn cảnh lãnh thổ Việt Nam chuẩn Batdongsan
  const initialCenter: [number, number] = centerLandmark
    ? [centerLandmark.coordinates.lng, centerLandmark.coordinates.lat]
    : VIETNAM_CENTER;
  const initialZoom = centerLandmark ? 13.5 : VIETNAM_DEFAULT_ZOOM;

  // 1. Initialize MapLibre GL Map Instance with Vietnam Bounds & Zero World Repetition
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialStyle = BASEMAP_STYLES[mapStyle] || BASEMAP_STYLES.roadmap;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: initialStyle,
      center: initialCenter,
      zoom: initialZoom,
      minZoom: 4.2,
      maxZoom: 18.5,
      maxBounds: VIETNAM_BOUNDS, // Khóa phạm vi mở rộng không kẹt zoom ở màn hình 1920px
      renderWorldCopies: false, // Ngăn ngừa cuộn bản đồ lặp lại thế giới
      pitch: 0,
      bearing: 0,
      attributionControl: false,
    });

    // Add Navigation Control (Chỉ giữ lại nút + / - phóng to thu nhỏ chuẩn Batdongsan, ẩn la bàn dư thừa)
    map.addControl(
      new maplibregl.NavigationControl({
        showCompass: false,
      }),
      "top-right"
    );

    map.on("error", (e: any) => {
      console.warn("MapLibre event:", e?.error?.message || e?.message || e);
    });

    let isInitialized = false;
    const handleMapReady = () => {
      if (isInitialized) return;
      isInitialized = true;
      setIsLoaded(true);
      ensureVietnamBoundary(map);
      map.resize();

      if (onViewportChange) {
        onViewportChange(map.getBounds(), map.getZoom());
      }
    };

    map.on("load", handleMapReady);
    const readyTimer = setTimeout(handleMapReady, 200);

    map.on("click", (e) => {
      const orig = e.originalEvent as MouseEvent;
      const target = orig?.target as HTMLElement | null;
      if (!target?.closest(".maplibregl-marker") && !target?.closest(".maplibregl-popup")) {
        onSelectListing(null);
      }
    });

    const handleCameraMove = () => {
      const z = map.getZoom();
      setCurrentZoom(z);
      setMapMoveTick((t) => t + 1);
      if (onViewportChange) {
        onViewportChange(map.getBounds(), z);
      }
    };

    map.on("moveend", handleCameraMove);
    map.on("zoomend", () => {
      setCurrentZoom(map.getZoom());
    });

    // Handle container resize in flexbox
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(mapContainerRef.current);

    const timer = setTimeout(() => {
      map.resize();
    }, 200);

    mapRef.current = map;
    if (typeof window !== "undefined") {
      (window as any).mapInstance = map;
    }

    return () => {
      clearTimeout(readyTimer);
      clearTimeout(timer);
      resizeObserver.disconnect();
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      if (landmarkMarkerRef.current) {
        landmarkMarkerRef.current.remove();
        landmarkMarkerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
  }, []); // Run once on mount

  // 2. Handle Style Change (Roadmap / Satellite) - chỉ chạy khi người dùng thực sự đổi style
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    if (prevMapStyleRef.current === mapStyle) return;
    prevMapStyleRef.current = mapStyle;

    const styleSpec = BASEMAP_STYLES[mapStyle] || BASEMAP_STYLES.roadmap;
    map.setStyle(styleSpec);

    // Re-add Vietnam boundary source when style updates
    map.once("style.load", () => {
      ensureVietnamBoundary(map);
    });
  }, [mapStyle, isLoaded]);

  // 3. Render / Update GeoJSON Radius Circle for Center Landmark
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    const sourceId = "landmark-radius-source";
    const fillLayerId = "landmark-radius-fill";
    const lineLayerId = "landmark-radius-line";

    if (centerLandmark && radiusKm && radiusKm > 0) {
      const circleGeoJson = createGeoJsonCircle(
        centerLandmark.coordinates.lat,
        centerLandmark.coordinates.lng,
        radiusKm
      );

      const existingSource = map.getSource(sourceId) as maplibregl.GeoJSONSource | undefined;
      if (existingSource) {
        existingSource.setData(circleGeoJson);
      } else {
        map.addSource(sourceId, {
          type: "geojson",
          data: circleGeoJson,
        });

        // Vùng bán kính mờ dịu mắt (Soft red tint)
        map.addLayer({
          id: fillLayerId,
          type: "fill",
          source: sourceId,
          paint: {
            "fill-color": "#e03c31",
            "fill-opacity": 0.08,
          },
        });

        // Đường viền nét đứt thanh lịch bao quanh bán kính
        map.addLayer({
          id: lineLayerId,
          type: "line",
          source: sourceId,
          paint: {
            "line-color": "#e03c31",
            "line-width": 2,
            "line-opacity": 0.75,
            "line-dasharray": [3, 2],
          },
        });
      }

      // Fly camera to encompass the radius
      const targetZoom =
        radiusKm <= 1 ? 14.5 : radiusKm <= 2 ? 13.8 : radiusKm <= 3 ? 13.2 : radiusKm <= 5 ? 12.3 : 11.5;

      map.flyTo({
        center: [centerLandmark.coordinates.lng, centerLandmark.coordinates.lat],
        zoom: targetZoom,
        duration: 1200,
        essential: true,
      });
    } else {
      // Remove layer and source if no radius/landmark
      if (map.getLayer(fillLayerId)) map.removeLayer(fillLayerId);
      if (map.getLayer(lineLayerId)) map.removeLayer(lineLayerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    }
  }, [centerLandmark, radiusKm, isLoaded]);

  const prevProvinceRef = useRef(selectedProvince);

  // 3b. Fly camera to selected Province centroid when user picks a province
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    // Center landmark takes priority if already selected
    if (centerLandmark) return;

    if (!selectedProvince) {
      if (prevProvinceRef.current) {
        prevProvinceRef.current = "";
        map.flyTo({
          center: VIETNAM_CENTER,
          zoom: VIETNAM_DEFAULT_ZOOM,
          pitch: 0,
          bearing: 0,
          duration: 1000,
          essential: true,
        });
      }
      return;
    }

    prevProvinceRef.current = selectedProvince;

    const prov = PROVINCES.find(
      (p) =>
        p.name.toLowerCase() === selectedProvince.toLowerCase() ||
        selectedProvince.toLowerCase().includes(p.name.toLowerCase()) ||
        p.name.toLowerCase().includes(selectedProvince.toLowerCase())
    );

    if (prov && prov.coordinates) {
      map.flyTo({
        center: [prov.coordinates.lng, prov.coordinates.lat],
        zoom: 11,
        duration: 1200,
        essential: true,
      });
    }
  }, [selectedProvince, isLoaded, centerLandmark]);

  // 3c. Khi người dùng bấm nút "Đặt lại" trên Top Filter Bar -> Lập tức bay về góc nhìn toàn cảnh mặc định
  useEffect(() => {
    if (!resetTrigger) return;
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }

    setIs3DMode(false);

    map.flyTo({
      center: VIETNAM_CENTER,
      zoom: VIETNAM_DEFAULT_ZOOM,
      pitch: 0,
      bearing: 0,
      duration: 1000,
      essential: true,
    });
  }, [resetTrigger, isLoaded]);

  // 4. Render / Update Center Landmark Custom Pin
  // Chuẩn Senior: Ẩn ghim trường học khi zoom ra toàn cảnh (< 8.5); Tránh hover jitter bằng cấu trúc con
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    if (landmarkMarkerRef.current) {
      landmarkMarkerRef.current.remove();
      landmarkMarkerRef.current = null;
    }

    // Chỉ hiển thị ghim trường học khi đang ở mức zoom khu vực (>= 8.5)
    if (centerLandmark && currentZoom >= ZOOM_MARKER_THRESHOLD) {
      const el = document.createElement("div");
      el.className = "cursor-pointer group select-none";
      el.style.zIndex = "26";
      el.innerHTML = `
        <div class="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-slate-900/95 text-white shadow-2xl border border-white/40 backdrop-blur-md transition-all duration-200 group-hover:scale-105 group-hover:bg-slate-950">
          <div class="w-6 h-6 rounded-full bg-[#e03c31] text-white flex items-center justify-center shrink-0 shadow-sm">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/>
              <path d="M22 10v6"/>
              <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>
            </svg>
          </div>
          <div class="flex flex-col text-left">
            <span class="text-[9px] font-extrabold text-amber-300 uppercase tracking-wider leading-none">Trọng tâm</span>
            <span class="text-xs font-bold text-white mt-0.5 whitespace-nowrap">${escapeHtml(centerLandmark.shortName)}</span>
          </div>
        </div>
        <div class="w-0 h-0 border-x-4 border-x-transparent border-t-[6px] border-t-slate-900 mx-auto -mt-[1px]"></div>
      `;

      const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([centerLandmark.coordinates.lng, centerLandmark.coordinates.lat])
        .addTo(map);

      landmarkMarkerRef.current = marker;
    }
  }, [centerLandmark, isLoaded, currentZoom]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    // Remove old markers
    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current = [];

    // HÌNH 1: Khi zoom toàn cảnh (< 8.5), ẩn toàn bộ ghim chi tiết để không làm rối mắt
    if (currentZoom < ZOOM_MARKER_THRESHOLD) {
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      return;
    }

    // HÌNH 2 & 3: Khi zoom >= 8.5, kết xuất các ghim giá nền tối sang trọng
    // Sắp xếp ưu tiên: Tin đang chọn (ưu tiên tuyệt đối) -> VIP Kim Cương -> VIP Vàng -> VIP Bạc -> Xác thực -> Tin thường
    const sortedListings = [...listings].sort((a, b) => {
      if (a.id === selectedListing?.id) return -1;
      if (b.id === selectedListing?.id) return 1;
      const getRank = (item: RoomListing) => {
        if (item.vipTier === "VIP_DIAMOND") return 1;
        if (item.vipTier === "VIP_GOLD") return 2;
        if (item.vipTier === "VIP_SILVER") return 3;
        if (item.isVerified) return 4;
        return 5;
      };
      return getRank(a) - getRank(b);
    });

    // Bảng lưu trữ hộp giới hạn (Bounding Boxes) trên màn hình (đơn vị pixel) để chống đè chữ
    const placedBoxes: { x: number; y: number; id: string }[] = [];
    const MIN_DISTANCE_X = currentZoom >= 15 ? 45 : 70;
    const MIN_DISTANCE_Y = 26;
    const currentBounds = map.getBounds();

    sortedListings.forEach((listing, index) => {
      const coords = listing.location?.coordinates;
      if (!coords || !coords.lat || !coords.lng) return;

      const isSelected = selectedListing?.id === listing.id;

      // Hiệu năng chuẩn Senior: Bỏ qua tính toán cho các tin nằm ngoài tầm nhìn camera hiện tại
      if (!isSelected && currentBounds && !currentBounds.contains([coords.lng, coords.lat])) {
        return;
      }

      const isDiamond = listing.vipTier === "VIP_DIAMOND";
      const isGold = listing.vipTier === "VIP_GOLD";
      const isSilver = listing.vipTier === "VIP_SILVER";

      // Tính vị trí pixel hiện tại của ghim trên khung nhìn
      const screenPoint = map.project([coords.lng, coords.lat]);

      let finalLng = coords.lng;
      let finalLat = coords.lat;

      if (!isSelected) {
        const colliding = placedBoxes.find((b) => {
          const dx = Math.abs(b.x - screenPoint.x);
          const dy = Math.abs(b.y - screenPoint.y);
          return dx < MIN_DISTANCE_X && dy < MIN_DISTANCE_Y;
        });

        if (colliding) {
          // Khi zoom cao (>= 15), phân tách nhẹ theo hình cánh hoa để cả 2 cùng hiển thị mà không đè lên nhau
          if (currentZoom >= 15) {
            const angle = (index * 60 * Math.PI) / 180;
            finalLng += Math.cos(angle) * 0.00035;
            finalLat += Math.sin(angle) * 0.0003;
          } else {
            // Chuẩn Batdongsan: Khi zoom rộng, ẩn ghim phụ va chạm để không làm rối mắt
            return;
          }
        }
      }

      placedBoxes.push({ x: screenPoint.x, y: screenPoint.y, id: listing.id });

      const formattedPrice = formatPrice(listing.price.monthly, true).replace("/tháng", "");
      const safeFormattedPrice = escapeHtml(formattedPrice);

      // Tạo phần tử ghim giá chuẩn Batdongsan: ĐỒNG BỘ NỀN TỐI SANG TRỌNG
      const el = document.createElement("div");
      el.className =
        "group cursor-pointer select-none flex flex-col items-center transition-transform duration-200";

      let pillStyle = "bg-slate-900 text-white shadow-md border-[1.5px] border-white";
      let beakColor = "border-t-slate-900";
      let vipTagHtml = "";

      // CHỈ gắn nhãn VIP nếu tin đăng thực sự có gói VIP! Tin thường KHÔNG BAO GIỜ bị gán nhãn VIP!
      if (isDiamond) {
        vipTagHtml = `<span class="px-1.5 py-0.2 rounded text-[9px] bg-[#e03c31] text-white font-extrabold ml-1 tracking-tight">VIP</span>`;
      } else if (isGold) {
        vipTagHtml = `<span class="px-1.5 py-0.2 rounded text-[9px] bg-amber-500 text-white font-extrabold ml-1 tracking-tight">VIP</span>`;
      } else if (isSilver) {
        vipTagHtml = `<span class="px-1.5 py-0.2 rounded text-[9px] bg-slate-500 text-white font-extrabold ml-1 tracking-tight">VIP</span>`;
      }

      if (isSelected) {
        // Khi nhấp vào: giữ nguyên trạng thái phóng to (scale-110), viền trắng tinh tế, BỎ HOÀN TOÀN VIỀN ĐỎ
        pillStyle = "bg-slate-950 text-white border-2 border-white shadow-2xl scale-110 font-extrabold";
        beakColor = "border-t-slate-950";
        el.style.zIndex = "25";
      } else if (isDiamond) {
        pillStyle = "bg-slate-900 text-white shadow-md hover:bg-slate-950 hover:scale-105 font-bold border-[1.5px] border-white";
        beakColor = "border-t-slate-900";
        el.style.zIndex = "20";
      } else if (isGold) {
        pillStyle = "bg-slate-900 text-white shadow-md hover:bg-slate-950 hover:scale-105 font-bold border-[1.5px] border-white";
        beakColor = "border-t-slate-900";
        el.style.zIndex = "15";
      } else if (isSilver) {
        pillStyle = "bg-slate-900 text-white shadow-md hover:bg-slate-950 hover:scale-105 font-bold border-[1.5px] border-white";
        beakColor = "border-t-slate-900";
        el.style.zIndex = "10";
      } else {
        // Tin thường: Nền tối thanh lịch, viền trắng, hover phóng to nhẹ, KHÔNG có nhãn VIP
        pillStyle = "bg-slate-900 text-white shadow-md hover:bg-slate-950 hover:scale-105 font-semibold border-[1.5px] border-white";
        beakColor = "border-t-slate-900";
        el.style.zIndex = "5";
      }

      el.innerHTML = `
        <div class="flex items-center gap-0.5 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition-all ${pillStyle}">
          <span>${safeFormattedPrice}</span>
          ${vipTagHtml}
        </div>
        <div class="w-0 h-0 border-x-4 border-x-transparent border-t-[5px] ${beakColor}"></div>
      `;

      el.addEventListener("mouseenter", () => {
        if (!isSelected) el.style.zIndex = "900";
      });
      el.addEventListener("mouseleave", () => {
        if (!isSelected) {
          el.style.zIndex = isDiamond ? "500" : isGold ? "400" : isSilver ? "300" : "100";
        }
      });

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectListing(listing);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([finalLng, finalLat])
        .addTo(map);

      markersRef.current.push({ id: listing.id, marker, el });
    });
  }, [listings, selectedListing, isLoaded, currentZoom, mapMoveTick, onSelectListing]);

  // 6. HÌNH 3: Khi click vào 1 tin đăng -> HIỂN THỊ CARD THÔNG TIN NGAY TRÊN ĐẦU MARKER & KHÔNG TỰ ĐỘNG ZOOM CAMERA
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    if (!selectedListing || currentZoom < ZOOM_MARKER_THRESHOLD) {
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      return;
    }

    const coords = selectedListing.location?.coordinates;
    if (!coords || !coords.lat || !coords.lng) return;

    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }

    let vipTag = "";
    if (selectedListing.vipTier === "VIP_DIAMOND") {
      vipTag = `<span class="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-[#e03c31] text-white shadow-xs">VIP</span>`;
    } else if (selectedListing.vipTier === "VIP_GOLD") {
      vipTag = `<span class="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500 text-white shadow-xs">VIP</span>`;
    } else if (selectedListing.vipTier === "VIP_SILVER") {
      vipTag = `<span class="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-slate-600 text-white shadow-xs">VIP</span>`;
    }

    const priceFormatted = formatPrice(selectedListing.price.monthly);
    const areaFormatted = formatArea(selectedListing.area);
    const imgSrc = selectedListing.images[0] || "/images/room-fallback.svg";
    const safeTitle = escapeHtml(selectedListing.title);
    const safeSlug = encodeURIComponent(selectedListing.slug || selectedListing.id);
    const safeImg = escapeHtml(imgSrc);
    const safeDistrict = escapeHtml(selectedListing.location?.district || "");

    const container = document.createElement("div");
    container.className =
      "batdongsan-popup-card bg-white rounded-xl shadow-2xl border border-slate-200/90 p-2.5 w-72 sm:w-80 text-left select-text relative cursor-default";

    container.innerHTML = `
      <button type="button" class="popup-close-btn absolute top-2 right-2 w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer z-10 transition-colors" title="Đóng">
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
      <div class="flex gap-2.5">
        <a href="/phong-tro/${safeSlug}" target="_blank" rel="noopener noreferrer" class="w-20 h-20 rounded-lg overflow-hidden relative bg-slate-100 shrink-0 block group">
          <img src="${safeImg}" alt="${safeTitle}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
          ${vipTag}
        </a>
        <div class="flex-1 min-w-0 pr-4 flex flex-col justify-between">
          <div>
            <a href="/phong-tro/${safeSlug}" target="_blank" rel="noopener noreferrer" class="font-bold text-xs text-slate-900 hover:text-[#e03c31] line-clamp-2 block transition-colors leading-snug">
              ${safeTitle}
            </a>
            <div class="flex items-baseline gap-1.5 mt-1.5">
              <span class="text-sm font-extrabold text-[#e03c31]">${priceFormatted}</span>
            </div>
          </div>
          <div class="flex items-center justify-between mt-1 text-[11px] text-slate-500 font-semibold pt-1 border-t border-slate-100">
            <span>📐 ${areaFormatted} · ${safeDistrict}</span>
            <a href="/phong-tro/${safeSlug}" target="_blank" rel="noopener noreferrer" class="text-[10px] text-red-600 hover:text-red-700 font-bold flex items-center gap-0.5 ml-2 hover:underline">
              Chi tiết ↗
            </a>
          </div>
        </div>
      </div>
    `;

    // Ngăn chặn sự kiện lăn chuột làm nhảy zoom
    container.addEventListener("wheel", (e) => e.stopPropagation());
    container.addEventListener("click", (e) => e.stopPropagation());

    const closeBtn = container.querySelector(".popup-close-btn");
    if (closeBtn) {
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectListing(null);
      });
    }

    const popup = new maplibregl.Popup({
      anchor: "bottom",
      offset: [0, -12],
      closeButton: false,
      closeOnClick: false,
      className: "batdongsan-map-popup",
    })
      .setLngLat([coords.lng, coords.lat])
      .setDOMContent(container)
      .addTo(map);

    const popupEl = popup.getElement();
    if (popupEl) {
      popupEl.style.zIndex = "9999";
    }

    popupRef.current = popup;
  }, [selectedListing, isLoaded, currentZoom, onSelectListing]);


  // 8. Tự động đóng popup khi zoom ra xa (< 8.5)
  useEffect(() => {
    if (currentZoom < ZOOM_MARKER_THRESHOLD && popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }
  }, [currentZoom]);

  // 9. Toggle 3D Pitch
  const handleToggle3D = () => {
    const map = mapRef.current;
    if (!map) return;
    const next3D = !is3DMode;
    setIs3DMode(next3D);
    map.easeTo({
      pitch: next3D ? 45 : 0,
      bearing: next3D ? -15 : 0,
      duration: 800,
    });
  };

  // 10. Toggle Fullscreen
  const handleToggleFullscreen = () => {
    if (!containerWrapperRef.current) return;
    if (!document.fullscreenElement) {
      containerWrapperRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div
      ref={containerWrapperRef}
      className={`relative w-full h-full min-h-[500px] overflow-hidden bg-slate-100 isolate [&_.maplibregl-ctrl-top-right]:!z-30 ${className}`}
    >
      {/* Map Container Target (WebGL Canvas Rendered at 60-120 FPS natively) */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Top Floating Control Toolbar (Trái) */}
      <div className="absolute top-3 left-3 z-30 flex flex-wrap items-center gap-2 pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-xs px-3 py-1.5 rounded-lg shadow-sm border border-slate-200/90 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Home className="w-3.5 h-3.5 text-slate-700" />
          <span>{listings.length} phòng trọ trong khu vực</span>
        </div>

        {centerLandmark && radiusKm && currentZoom >= ZOOM_MARKER_THRESHOLD && (
          <div className="bg-red-50/95 backdrop-blur-xs px-3 py-1.5 rounded-lg shadow-sm border border-red-200/90 flex items-center gap-1.5 text-xs font-bold text-[#e03c31] animate-in fade-in duration-200">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Bán kính {radiusKm}km quanh {centerLandmark.shortName}</span>
          </div>
        )}
      </div>

      {/* Action Buttons Toolbar (Phải) */}
      <div className="absolute top-3 right-12 z-30 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-slate-200/90 shadow-sm text-xs font-semibold text-slate-700 pointer-events-auto">
        {/* Đổi Layer: Bản đồ / Vệ tinh chuẩn Batdongsan */}
        <button
          type="button"
          onClick={() => setMapStyle(mapStyle === "roadmap" ? "satellite" : "roadmap")}
          className="px-2.5 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer text-slate-700 flex items-center gap-1"
          title="Chuyển đổi kiểu Bản đồ giao thông / Vệ tinh"
        >
          <Layers className="w-3.5 h-3.5 text-slate-500" />
          <span>{mapStyle === "roadmap" ? "Bản đồ" : "Vệ tinh"}</span>
        </button>

        {/* 3D Mode */}
        <button
          type="button"
          onClick={handleToggle3D}
          className={`px-2 py-1 rounded-md transition-colors flex items-center gap-1 cursor-pointer ${
            is3DMode ? "bg-slate-900 text-white font-bold" : "hover:bg-slate-100 text-slate-700"
          }`}
          title="Bật/Tắt chế độ xem góc nghiêng 3D"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>3D</span>
        </button>

        {/* Toàn màn hình */}
        <button
          type="button"
          onClick={handleToggleFullscreen}
          className="px-2 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer text-slate-600 hidden sm:flex items-center gap-1"
          title="Phóng to toàn màn hình"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Toast thông báo chuẩn Batdongsan theo Zoom Level (Hình 1, 2 & 3) */}
      {currentZoom < ZOOM_MARKER_THRESHOLD ? (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 bg-slate-900/85 backdrop-blur-xs text-white px-4 py-1.5 rounded-full text-xs font-medium shadow-lg flex items-center gap-1.5 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200">
          <Info className="w-3.5 h-3.5 text-amber-400" />
          <span>Phóng to vào khu vực Việt Nam để xem tin đăng trên bản đồ</span>
        </div>
      ) : currentZoom < 12 ? (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 bg-slate-900/85 backdrop-blur-xs text-white px-4 py-1.5 rounded-full text-xs font-medium shadow-lg flex items-center gap-1.5 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200">
          <Info className="w-3.5 h-3.5 text-amber-400" />
          <span>Phóng to bản đồ để xem thêm tin đăng khác</span>
        </div>
      ) : null}
    </div>
  );
}
