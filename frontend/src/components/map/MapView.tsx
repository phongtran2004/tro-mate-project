"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { trackInteraction } from "@/lib/behaviorTracker";
import {
  Compass,
  Layers,
  GraduationCap,
  Maximize2,
  Minimize2,
  Info,
  Home,
  LocateFixed,
} from "lucide-react";
import { RoomListing } from "@/types/listing";
import { formatArea, formatPrice } from "@/lib/utils";
import { markListingClicked } from "@/lib/viewTracking";
import {
  LandmarkPoint,
  createGeoJsonCircle,
  VIETNAM_BOUNDS,
  VIETNAM_BOUNDARY_GEOJSON,
  PROVINCES,
  calculateHaversineDistanceKm,
} from "@/lib/geo";
import { describeTravel, OSM_ATTRIBUTION, type TravelLine } from "@/lib/geo/travel";
import { useTravelTimes } from "@/hooks/useTravelTimes";
import { PRICE_TIER_COLOR, PRICE_TIER_LABEL, PriceTier, pricePerM2GeoJson, priceRegionsGeoJson } from "@/lib/pricePerM2Map";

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

/**
 * Dòng "Cách bạn" trong popup phòng đang chọn: nhãn khoảng cách/thời gian và chú thích nguồn mờ bên dưới
 * ("theo đường đi (OSM)" hoặc "ước tính"). Rỗng khi chưa có vị trí người dùng.
 */
function travelPopupHtml(line: TravelLine | null): string {
  if (!line) return "";
  return `
    <div class="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60 mt-1 w-fit" title="${escapeHtml(line.title)}">
      <svg class="w-3 h-3 text-emerald-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>
      </svg>
      <span>Cách bạn: ${escapeHtml(line.text)}</span>
    </div>
    <p class="text-[9px] font-medium text-slate-400 mt-0.5 leading-none">${escapeHtml(line.isRoad ? line.hint : `(${line.hint})`)}</p>
  `;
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
  /** Vị trí thực tế của người dùng (Geolocation API) */
  userLocation?: { lat: number; lng: number } | null;
  /** Callback khi người dùng nhấn nút "Về vị trí của tôi" */
  onLocateMe?: () => void;
  /** Tăng số này để ra lệnh map bay đến vị trí người dùng (userLocation phải có giá trị) */
  flyToUserTrigger?: number;
  /** Ra lệnh map bay đến tọa độ chỉ định (ví dụ listing được chọn từ URL hoặc card) */
  focusedCoords?: { lat: number; lng: number; zoom?: number; _ts?: number } | null;
  /** Yêu cầu fit bounds giữa userLocation và listing để so sánh trực quan */
  fitComparisonTrigger?: number;
  /** Chế độ so sánh: khi bật, chỉ hiển thị tin đăng được chọn & vị trí người dùng, ẩn các tin khác */
  isComparing?: boolean;
  /** Bật/tắt so sánh trực tiếp từ popup trên bản đồ */
  onStartCompare?: () => void;
}

/** Tọa độ trung tâm toàn cảnh Việt Nam chuẩn Batdongsan */
const VIETNAM_CENTER: [number, number] = [108.0, 16.0];
const VIETNAM_DEFAULT_ZOOM = 4.5;

/** Ngưỡng Zoom hiển thị ghim chi tiết theo chuẩn Hình 1 & 2 Batdongsan (Zoom < 8.5: ẩn ghim; Zoom >= 8.5: hiện ghim) */
export const ZOOM_MARKER_THRESHOLD = 8.5;

/** Bản đồ giá/m²: dưới mức phóng này hiển thị theo vùng (tỉnh <8, quận 8-12), từ mức này trở lên theo từng phòng. */
const PRICE_DISTRICT_ZOOM = 8;
const PRICE_ROOM_ZOOM = 12;

/**
 * Hàm thêm lớp phủ ranh giới Việt Nam màu xanh ngọc thanh lịch chuẩn Batdongsan
 */
const ensureVietnamBoundary = (map: maplibregl.Map) => {
  try {
    if (!map.isStyleLoaded()) {
      map.once("style.load", () => ensureVietnamBoundary(map));
      return;
    }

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
  userLocation = null,
  onLocateMe,
  flyToUserTrigger = 0,
  focusedCoords = null,
  fitComparisonTrigger = 0,
  isComparing = false,
  onStartCompare,
}: MapViewProps) {
  const containerWrapperRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<{ id: string; marker: maplibregl.Marker; el: HTMLElement }[]>([]);
  const landmarkMarkerRef = useRef<maplibregl.Marker | null>(null);
  const userLocationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const comparisonDistanceMarkerRef = useRef<maplibregl.Marker | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const prevFitTriggerRef = useRef(fitComparisonTrigger);

  const [isLoaded, setIsLoaded] = useState(false);
  const [is3DMode, setIs3DMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentZoom, setCurrentZoom] = useState(VIETNAM_DEFAULT_ZOOM);
  const [mapStyle, setMapStyle] = useState<"roadmap" | "satellite">("roadmap");
  const [mapMoveTick, setMapMoveTick] = useState(0);

  // Kiểm tra xem camera bản đồ có đang thực sự focus/zoom đúng vào vị trí của người dùng hay không
  const isAtUserLocation = useMemo(() => {
    if (!userLocation || !mapRef.current || !isLoaded) return false;
    const map = mapRef.current;
    const center = map.getCenter();
    const zoom = map.getZoom();

    // Zoom phải đủ chi tiết (>= 13.5) và tâm camera cách vị trí người dùng < ~400m (khoảng cách sai số nhỏ)
    const distLat = Math.abs(center.lat - userLocation.lat);
    const distLng = Math.abs(center.lng - userLocation.lng);

    return zoom >= 13.5 && distLat < 0.004 && distLng < 0.004;
  }, [userLocation, isLoaded, mapMoveTick]);

  // Dòng "Cách bạn" của phòng đang chọn (popup + nhãn so sánh): hiện ngay ước tính tại chỗ,
  // có kết quả theo đường đi từ máy chủ thì thay thế. Chỉ hỏi máy chủ khi phòng có toạ độ GPS thật.
  const selectedTravelDestinations = useMemo(() => {
    const raw = selectedListing?.location?.rawCoordinates;
    return selectedListing && raw ? [{ id: selectedListing.id, lat: raw.lat, lng: raw.lng }] : [];
  }, [selectedListing]);
  const selectedTravel = useTravelTimes(userLocation, selectedTravelDestinations, { debounceMs: 200 });
  const selectedRoadTravel = selectedListing ? selectedTravel.get(selectedListing.id) : null;
  const selectedTravelLine = useMemo(() => {
    const coords = selectedListing?.location?.coordinates;
    if (!userLocation || !coords || !coords.lat || !coords.lng) return null;
    const dist = calculateHaversineDistanceKm(userLocation.lat, userLocation.lng, coords.lat, coords.lng);
    return describeTravel(dist, selectedRoadTravel);
  }, [userLocation, selectedListing, selectedRoadTravel]);
  // Popup được dựng lại khi đổi phòng/zoom; đọc dòng mới nhất qua ref để kết quả từ máy chủ về sau chỉ
  // cập nhật đúng dòng này (xem hiệu ứng ngay sau popup) thay vì dựng lại cả popup
  const selectedTravelLineRef = useRef<TravelLine | null>(selectedTravelLine);
  useEffect(() => {
    selectedTravelLineRef.current = selectedTravelLine;
  }, [selectedTravelLine]);

  const prevMapStyleRef = useRef(mapStyle);

  // Khởi tạo: Ưu tiên focusedCoords (URL params) > userLocation (nếu đã có GPS) > centerLandmark > Toàn cảnh VN
  const initialCenter: [number, number] = focusedCoords
    ? [focusedCoords.lng, focusedCoords.lat]
    : centerLandmark
    ? [centerLandmark.coordinates.lng, centerLandmark.coordinates.lat]
    : userLocation
    ? [userLocation.lng, userLocation.lat]
    : VIETNAM_CENTER;
  const initialZoom = focusedCoords
    ? (focusedCoords.zoom || 15)
    : centerLandmark
    ? 13.5
    : userLocation
    ? 14
    : VIETNAM_DEFAULT_ZOOM;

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

    if (map.loaded()) {
      handleMapReady();
    } else {
      map.on("load", handleMapReady);
    }

    map.on("style.load", () => {
      ensureVietnamBoundary(map);
    });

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

    map.on("movestart", () => {
      setMapMoveTick((t) => t + 1);
    });
    map.on("moveend", handleCameraMove);
    map.on("zoomend", () => {
      setCurrentZoom(map.getZoom());
      setMapMoveTick((t) => t + 1);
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
      if (userLocationMarkerRef.current) {
        userLocationMarkerRef.current.remove();
        userLocationMarkerRef.current = null;
      }
      if (comparisonDistanceMarkerRef.current) {
        comparisonDistanceMarkerRef.current.remove();
        comparisonDistanceMarkerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
  }, []); // Run once on mount

  // 1b. Marker vị trí người dùng — Chấm xanh pulsing chuẩn Google Maps
  // CSS animation được định nghĩa trong globals.css (tromate-pulse keyframe)
  // KHÔNG dùng innerHTML + <style> injection — tránh style pollution và memory leak
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    // Xóa marker cũ trước khi update
    if (userLocationMarkerRef.current) {
      userLocationMarkerRef.current.remove();
      userLocationMarkerRef.current = null;
    }

    if (!userLocation) return;

    // Tạo marker vị trí người dùng dạng Icon Định Vị (Location Pin) màu xanh dương chuẩn Flat/Modern
    const el = document.createElement("div");
    el.className = "cursor-pointer select-none flex flex-col items-center";
    el.title = "Vị trí hiện tại của bạn (bấm để phóng to)";
    el.style.zIndex = "28";
    el.innerHTML = `
      <div class="relative flex items-center justify-center">
        <svg viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" width="28" height="35" class="transition-all duration-150 hover:brightness-110 hover:drop-shadow-[0_4px_6px_rgba(0,0,0,0.35)]" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.28));">
          <path d="M16 0C7.163 0 0 7.163 0 16c0 10.667 16 24 16 24s16-13.333 16-24c0-8.837-7.163-16-16-16z" fill="#2563eb"/>
          <circle cx="16" cy="15" r="5.5" fill="#ffffff"/>
        </svg>
      </div>
    `;

    el.addEventListener("click", (e) => {
      e.stopPropagation();
      map.flyTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 15,
        duration: 900,
        essential: true,
      });
    });

    const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
      .setLngLat([userLocation.lng, userLocation.lat])
      .addTo(map);

    userLocationMarkerRef.current = marker;
  }, [userLocation, isLoaded]);

  // 2b. Bay đến vị trí người dùng khi flyToUserTrigger tăng
  useEffect(() => {
    if (!flyToUserTrigger || !userLocation || !isLoaded) return;
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [userLocation.lng, userLocation.lat],
      zoom: 14,
      duration: 1000,
      essential: true,
    });
  }, [flyToUserTrigger, userLocation, isLoaded]);

  // 2c. Bay đến tọa độ focusedCoords (listing chỉ định từ URL params hoặc khi user bấm focus)
  useEffect(() => {
    if (!focusedCoords || !isLoaded) return;
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [focusedCoords.lng, focusedCoords.lat],
      zoom: focusedCoords.zoom || 15,
      duration: 1000,
      essential: true,
    });
  }, [focusedCoords, isLoaded]);

  // 2d. Fit bounds xem bao quát cả vị trí người dùng và phòng trọ để so sánh khoảng cách
  // CHỈ chạy khi fitComparisonTrigger thay đổi (khi user chủ động bấm "Xem cả hai" hoặc "So sánh")
  // Tuyệt đối không tự động chạy khi người dùng chỉ bấm vào xem tin đăng
  useEffect(() => {
    if (!fitComparisonTrigger || !isLoaded || !userLocation) return;
    if (prevFitTriggerRef.current === fitComparisonTrigger) return;
    prevFitTriggerRef.current = fitComparisonTrigger;

    const map = mapRef.current;
    if (!map) return;
    const coords = selectedListing?.location?.coordinates;
    if (!coords) return;

    const bounds = new maplibregl.LngLatBounds();
    bounds.extend([userLocation.lng, userLocation.lat]);
    bounds.extend([coords.lng, coords.lat]);
    map.fitBounds(bounds, {
      padding: { top: 120, bottom: 80, left: 80, right: 80 },
      maxZoom: 15,
      duration: 1100,
    });
  }, [fitComparisonTrigger, userLocation, selectedListing, isLoaded]);

  // 2e. Khi chọn tin đăng mà map đang ở mức zoom toàn cảnh (< 8.5) -> tự động phóng to đến vị trí tin đăng
  useEffect(() => {
    if (!selectedListing || !isLoaded) return;
    trackInteraction("MAP_VIEW", selectedListing.id);
    const coords = selectedListing.location?.coordinates;
    if (!coords || !coords.lat || !coords.lng) return;
    const map = mapRef.current;
    if (!map) return;

    if (map.getZoom() < ZOOM_MARKER_THRESHOLD) {
      map.flyTo({
        center: [coords.lng, coords.lat],
        zoom: 15,
        duration: 900,
        essential: true,
      });
    }
  }, [selectedListing, isLoaded]);

  // 2f. Đường nét đứt so sánh khoảng cách trực tiếp giữa vị trí người dùng và phòng trọ (có viền trắng tương phản cao)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    const sourceId = "comparison-line-source";
    const casingLayerId = "comparison-line-casing";
    const lineLayerId = "comparison-line-layer";

    const removeLayers = () => {
      try {
        if (map.getLayer(lineLayerId)) map.removeLayer(lineLayerId);
        if (map.getLayer(casingLayerId)) map.removeLayer(casingLayerId);
        if (map.getSource(sourceId)) map.removeSource(sourceId);
      } catch {
        // Silently ignore if layer or source is already removed
      }
    };

    const coords = selectedListing?.location?.coordinates;

    if (!isComparing || !userLocation || !coords || !coords.lat || !coords.lng) {
      removeLayers();
      return;
    }

    const lineGeoJson: GeoJSON.Feature<GeoJSON.LineString> = {
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [userLocation.lng, userLocation.lat],
          [coords.lng, coords.lat],
        ],
      },
    };

    try {
      const existingSource = map.getSource(sourceId) as maplibregl.GeoJSONSource | undefined;
      if (existingSource) {
        existingSource.setData(lineGeoJson);
      } else {
        map.addSource(sourceId, {
          type: "geojson",
          data: lineGeoJson,
        });
      }

      // Luôn kiểm tra và đảm bảo CẢ HAI layer (casing viền trắng + đường nét đứt xanh nổi bật) đều tồn tại
      if (!map.getLayer(casingLayerId)) {
        map.addLayer({
          id: casingLayerId,
          type: "line",
          source: sourceId,
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          paint: {
            "line-color": "#ffffff",
            "line-width": 6.5,
            "line-opacity": 0.95,
          },
        });
      }

      if (!map.getLayer(lineLayerId)) {
        map.addLayer({
          id: lineLayerId,
          type: "line",
          source: sourceId,
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          paint: {
            "line-color": "#2563eb",
            "line-width": 3.5,
            "line-dasharray": [2, 2],
            "line-opacity": 1,
          },
        });
      }
    } catch (err) {
      console.error("Error rendering comparison line:", err);
    }
  }, [userLocation, selectedListing, isLoaded, isComparing, mapStyle]);

  // 2g. Hiển thị nhãn cự ly (khoảng cách) trực tiếp ở giữa đường nét đứt khi zoom ra xa (< 8.5)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    if (comparisonDistanceMarkerRef.current) {
      comparisonDistanceMarkerRef.current.remove();
      comparisonDistanceMarkerRef.current = null;
    }

    const coords = selectedListing?.location?.coordinates;

    // Chỉ hiển thị nhãn trên đường khi đang so sánh VÀ đang zoom xa (< 8.5) không còn thấy card popup
    if (
      isComparing &&
      userLocation &&
      selectedTravelLine &&
      coords &&
      coords.lat &&
      coords.lng &&
      currentZoom < ZOOM_MARKER_THRESHOLD
    ) {
      const distFormatted = selectedTravelLine.text;
      const midLng = (userLocation.lng + coords.lng) / 2;
      const midLat = (userLocation.lat + coords.lat) / 2;

      const labelEl = document.createElement("div");
      labelEl.className =
        "pointer-events-none select-none flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-md shadow-lg border border-blue-200 text-xs font-extrabold text-blue-700 tracking-tight";
      labelEl.style.zIndex = "27";
      labelEl.style.filter = "drop-shadow(0 2px 6px rgba(0,0,0,0.22))";
      labelEl.innerHTML = `
        <svg class="w-3.5 h-3.5 text-blue-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>
        </svg>
        <span>${escapeHtml(distFormatted)}</span>
      `;

      comparisonDistanceMarkerRef.current = new maplibregl.Marker({ element: labelEl, anchor: "center" })
        .setLngLat([midLng, midLat])
        .addTo(map);
    }
  }, [userLocation, selectedListing, selectedTravelLine, isComparing, currentZoom, isLoaded]);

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

  // Lớp "Giá/m²": quầng màu quanh mỗi phòng theo giá/m² so với mặt bằng cùng quận (bật/tắt bằng nút trên bản đồ)
  const [showPriceLayer, setShowPriceLayer] = useState(false);
  const priceClickBoundRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    // Ba cấp theo mức phóng: tỉnh (xa) -> quận (trung) -> từng phòng (gần)
    const levels = [
      { id: "price-ppm2-province", data: () => priceRegionsGeoJson(listings, "province"), minzoom: 0, maxzoom: PRICE_DISTRICT_ZOOM, region: true },
      { id: "price-ppm2-district", data: () => priceRegionsGeoJson(listings, "district"), minzoom: PRICE_DISTRICT_ZOOM, maxzoom: PRICE_ROOM_ZOOM, region: true },
      { id: "price-ppm2-room", data: () => pricePerM2GeoJson(listings), minzoom: PRICE_ROOM_ZOOM, maxzoom: 24, region: false },
    ];
    try {
      if (!showPriceLayer) {
        for (const level of levels) {
          if (map.getLayer(level.id)) map.removeLayer(level.id);
          if (map.getSource(level.id)) map.removeSource(level.id);
        }
        return;
      }
      for (const level of levels) {
        const data = level.data();
        const existing = map.getSource(level.id) as maplibregl.GeoJSONSource | undefined;
        if (existing) {
          existing.setData(data);
          continue;
        }
        map.addSource(level.id, { type: "geojson", data });
        map.addLayer({
          id: level.id,
          type: "circle",
          source: level.id,
          minzoom: level.minzoom,
          maxzoom: level.maxzoom,
          paint: level.region
            ? {
                "circle-color": ["get", "color"],
                // Vùng: bán kính theo số phòng và lớn dần khi phóng to, viền trắng để phân biệt các vùng cạnh nhau
                "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, ["*", ["get", "size"], 0.9], 8, ["*", ["get", "size"], 1.8], 12, ["*", ["get", "size"], 3]],
                "circle-opacity": ["case", ["get", "lowData"], 0.15, 0.45],
                "circle-stroke-color": ["get", "color"],
                "circle-stroke-width": 2,
                "circle-stroke-opacity": ["case", ["get", "lowData"], 0.35, 0.9],
              }
            : {
                "circle-color": ["get", "color"],
                "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 12, 16, 22],
                "circle-opacity": 0.55,
                "circle-blur": 0.35,
                "circle-stroke-color": "#ffffff",
                "circle-stroke-width": 1,
              },
        });
        if (level.region && !priceClickBoundRef.current.has(level.id)) {
          priceClickBoundRef.current.add(level.id);
          // Bấm vào vùng: giá/m² trung vị, mức chênh so với cấp trên và số phòng
          map.on("click", level.id, (event) => {
            const props = event.features?.[0]?.properties as { title?: string; detail?: string } | undefined;
            if (!props?.title) return;
            new maplibregl.Popup({ closeButton: true, offset: 8 })
              .setLngLat(event.lngLat)
              .setHTML(`<div style="font-size:12px"><strong>${escapeHtml(props.title)}</strong><br/>${escapeHtml(props.detail ?? "")}</div>`)
              .addTo(map);
          });
          map.on("mouseenter", level.id, () => (map.getCanvas().style.cursor = "pointer"));
          map.on("mouseleave", level.id, () => (map.getCanvas().style.cursor = ""));
        }
      }
    } catch (err) {
      console.debug("Không vẽ được lớp giá/m²:", err);
    }
  }, [showPriceLayer, listings, isLoaded]);

  // Nhãn trên mỗi vùng ("Gò Vấp · 142k/m² · 13 phòng"); bản đồ nền không có font chữ nên dùng ghim HTML
  const priceLabelMarkersRef = useRef<maplibregl.Marker[]>([]);
  const priceLabelLevel = !showPriceLayer
    ? null
    : currentZoom < PRICE_DISTRICT_ZOOM
      ? "province"
      : currentZoom < PRICE_ROOM_ZOOM
        ? "district"
        : null;
  useEffect(() => {
    const map = mapRef.current;
    priceLabelMarkersRef.current.forEach((marker) => marker.remove());
    priceLabelMarkersRef.current = [];
    if (!map || !isLoaded || !priceLabelLevel) return;
    const regions = priceRegionsGeoJson(listings, priceLabelLevel);
    for (const feature of regions.features) {
      const p = feature.properties as { short: string; ppm2k: number; count: number; lowData: boolean; color: string; title: string; detail: string };
      const el = document.createElement("div");
      el.className = "pointer-events-none select-none";
      el.innerHTML = `<div style="background:rgba(255,255,255,0.92);border:1.5px solid ${p.color};border-radius:8px;padding:2px 7px;font-size:11px;line-height:15px;color:#0f172a;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.15);opacity:${p.lowData ? 0.7 : 1}">
        <strong>${escapeHtml(p.short)}</strong> · ${p.ppm2k}k/m² · ${p.count} phòng${p.lowData ? " · <em>ít dữ liệu</em>" : ""}</div>`;
      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat(feature.geometry.coordinates as [number, number])
        .addTo(map);
      priceLabelMarkersRef.current.push(marker);
    }
    return () => {
      priceLabelMarkersRef.current.forEach((marker) => marker.remove());
      priceLabelMarkersRef.current = [];
    };
  }, [priceLabelLevel, listings, isLoaded]);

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

    // Đang xem bản đồ giá/m² theo tỉnh hoặc quận: ẩn ghim từng phòng để không lẫn giá phòng với màu của vùng
    if (showPriceLayer && currentZoom < PRICE_ROOM_ZOOM) return;

    // HÌNH 1: Khi zoom toàn cảnh (< 8.5)
    if (currentZoom < ZOOM_MARKER_THRESHOLD) {
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }

      // Khi zoom ra ngoài hẳn: nếu có tin đăng đang chọn (hoặc đang so sánh),
      // hiển thị icon kiểu định vị màu đỏ (Location Pin) để người dùng luôn thấy vị trí phòng trọ
      if (selectedListing && selectedListing.location?.coordinates) {
        const coords = selectedListing.location.coordinates;
        const el = document.createElement("div");
        el.className = "cursor-pointer select-none flex flex-col items-center";
        el.title = `Vị trí phòng trọ: ${selectedListing.title} (bấm để phóng to)`;
        el.style.zIndex = "28";
        el.innerHTML = `
          <div class="relative flex items-center justify-center">
            <svg viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" width="28" height="35" class="transition-all duration-150 hover:brightness-110 hover:drop-shadow-[0_4px_6px_rgba(0,0,0,0.35)]" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.28));">
              <path d="M16 0C7.163 0 0 7.163 0 16c0 10.667 16 24 16 24s16-13.333 16-24c0-8.837-7.163-16-16-16z" fill="#e03c31"/>
              <circle cx="16" cy="15" r="5.5" fill="#ffffff"/>
            </svg>
          </div>
        `;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          map.flyTo({
            center: [coords.lng, coords.lat],
            zoom: 15,
            duration: 900,
            essential: true,
          });
        });

        const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
          .setLngLat([coords.lng, coords.lat])
          .addTo(map);

        markersRef.current.push({ id: selectedListing.id, marker, el });
      }
      return;
    }

    // HÌNH 2 & 3: Khi zoom >= 8.5
    // Khi đang bật chế độ so sánh: ẩn toàn bộ tin đăng khác để chỉ làm nổi bật vị trí hiện tại và phòng trọ đang chọn
    const candidateListings = isComparing && selectedListing
      ? listings.filter((item) => item.id === selectedListing.id)
      : listings;

    // Sắp xếp ưu tiên: Tin đang chọn (ưu tiên tuyệt đối) -> VIP Kim Cương -> VIP Vàng -> VIP Bạc -> Xác thực -> Tin thường
    const sortedListings = [...candidateListings].sort((a, b) => {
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
      el.className = "group cursor-pointer select-none flex flex-col items-center";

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
  }, [listings, selectedListing, isLoaded, currentZoom, mapMoveTick, onSelectListing, isComparing, showPriceLayer]);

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

    // Cự ly tới phòng (nếu có vị trí người dùng): ước tính tại chỗ ngay, thời gian theo đường đi thay vào
    // khi máy chủ trả về
    const distanceHtml = `<div data-travel-slot>${travelPopupHtml(selectedTravelLineRef.current)}</div>`;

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
            <div class="flex items-baseline gap-1.5 mt-1">
              <span class="text-sm font-extrabold text-[#e03c31]">${priceFormatted}</span>
            </div>
            ${distanceHtml}
          </div>
          <div class="flex items-center justify-between mt-1 text-[11px] text-slate-500 font-semibold pt-1 border-t border-slate-100">
            <span>📐 ${areaFormatted} · ${safeDistrict}</span>
            <a href="/phong-tro/${safeSlug}" target="_blank" rel="noopener noreferrer" class="text-[10px] text-[#e03c31] hover:underline font-bold flex items-center gap-0.5">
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

    container.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        markListingClicked(selectedListing.id);
      });
    });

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
  }, [selectedListing, isLoaded, currentZoom, onSelectListing, userLocation, isComparing, onStartCompare]);

  // 7b. Cập nhật riêng dòng "Cách bạn" trong popup đang mở khi có kết quả theo đường đi (hoặc quay về ước tính)
  useEffect(() => {
    const slot = popupRef.current?.getElement()?.querySelector<HTMLElement>("[data-travel-slot]");
    if (slot) slot.innerHTML = travelPopupHtml(selectedTravelLine);
  }, [selectedTravelLine]);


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
      className={`relative w-full h-full md:min-h-[500px] overflow-hidden bg-slate-100 isolate [&_.maplibregl-ctrl-top-right]:!z-30 ${className}`}
    >
      {/* Map Container Target (WebGL Canvas Rendered at 60-120 FPS natively) */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Top Floating Control Toolbar (Trái) */}
      {/* Điện thoại: xếp dọc và chừa chỗ cho nút phóng to/thu nhỏ để không đè lên thanh công cụ bên phải */}
      <div className="absolute top-3 left-3 z-30 flex flex-wrap items-center gap-2 pointer-events-auto max-md:flex-col max-md:items-start max-md:max-w-[calc(100%-4.5rem)] max-md:pointer-events-none max-md:*:pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-xs px-3 py-1.5 rounded-lg shadow-sm border border-slate-200/90 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Home className="w-3.5 h-3.5 text-slate-700" />
          <span>
            {listings.length} phòng<span className="max-md:hidden"> trọ trong khu vực</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowPriceLayer((value) => !value)}
          aria-pressed={showPriceLayer}
          className={`px-3 py-1.5 rounded-lg shadow-sm border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
            showPriceLayer ? "bg-[#e03c31] text-white border-[#e03c31]" : "bg-white/95 text-slate-800 border-slate-200/90 hover:bg-slate-50"
          }`}
        >
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-orange-500" />
          <span className="md:hidden">Giá/m²</span>
          <span className="max-md:hidden">Bản đồ giá/m²</span>
        </button>

        {showPriceLayer && (
          <div className="bg-white/95 backdrop-blur-xs px-3 py-1.5 rounded-lg shadow-sm border border-slate-200/90 flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-700">
            {(Object.keys(PRICE_TIER_COLOR) as PriceTier[]).map((tier) => (
              <span key={tier} className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PRICE_TIER_COLOR[tier] }} />
                {PRICE_TIER_LABEL[tier]}
              </span>
            ))}
            <span className="font-normal text-slate-500">Phóng xa: theo tỉnh · vào gần: theo quận · sát: từng phòng (±10%)</span>
          </div>
        )}

        {centerLandmark && radiusKm && currentZoom >= ZOOM_MARKER_THRESHOLD && (
          <div className="bg-red-50/95 backdrop-blur-xs px-3 py-1.5 rounded-lg shadow-sm border border-red-200/90 flex items-center gap-1.5 text-xs font-bold text-[#e03c31] animate-in fade-in duration-200">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Bán kính {radiusKm}km quanh {centerLandmark.shortName}</span>
          </div>
        )}
      </div>

      {/* Action Buttons Toolbar (Phải) */}
      <div className="absolute top-3 right-12 z-30 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-slate-200/90 shadow-sm text-xs font-semibold text-slate-700 pointer-events-auto">
        {/* Nút "Vị trí của tôi" — Luôn hiển thị để người dùng có thể kích hoạt hoặc quay về vị trí của mình */}
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            if (map && userLocation) {
              map.flyTo({
                center: [userLocation.lng, userLocation.lat],
                zoom: Math.max(map.getZoom(), 15),
                duration: 900,
                essential: true,
              });
            }
            onLocateMe?.();
          }}
          className={`px-2.5 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer flex items-center gap-1 ${
            isAtUserLocation
              ? "text-blue-600 font-bold"
              : "text-slate-700 font-semibold"
          }`}
          title={isAtUserLocation ? "Đang ở vị trí của bạn" : userLocation ? "Về vị trí của tôi" : "Bật định vị vị trí hiện tại"}
          aria-label="Vị trí của tôi"
        >
          <LocateFixed className={`w-3.5 h-3.5 ${isAtUserLocation ? "text-blue-600" : "text-slate-500"}`} />
          <span className="max-md:hidden">Vị trí của tôi</span>
        </button>

        {/* Đổi Layer: Bản đồ / Vệ tinh chuẩn Batdongsan */}
        <button
          type="button"
          onClick={() => setMapStyle(mapStyle === "roadmap" ? "satellite" : "roadmap")}
          className="px-2.5 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer text-slate-700 flex items-center gap-1"
          title="Chuyển đổi kiểu Bản đồ giao thông / Vệ tinh"
          aria-label={mapStyle === "roadmap" ? "Chuyển sang ảnh vệ tinh" : "Chuyển sang bản đồ giao thông"}
        >
          <Layers className="w-3.5 h-3.5 text-slate-500" />
          <span className="max-md:hidden">{mapStyle === "roadmap" ? "Bản đồ" : "Vệ tinh"}</span>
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

      {/* Ghi công OpenStreetMap khi popup / nhãn so sánh đang hiện thời gian theo đường đi (bản đồ nền không phải OSM) */}
      {selectedTravelLine?.isRoad && (currentZoom >= ZOOM_MARKER_THRESHOLD || isComparing) && (
        <div className="absolute bottom-0 right-0 z-20 bg-white/80 backdrop-blur-xs px-1.5 py-px rounded-tl text-[10px] text-slate-500 pointer-events-none select-none">
          Thời gian đường đi: {OSM_ATTRIBUTION}
        </div>
      )}

      {/* Toast thông báo chuẩn Batdongsan theo Zoom Level (Hình 1, 2 & 3) — Ẩn khi đang so sánh */}
      {!isComparing && (
        currentZoom < ZOOM_MARKER_THRESHOLD ? (
          <div className="absolute bottom-3 max-md:bottom-[4.5rem] left-1/2 -translate-x-1/2 z-30 bg-slate-900/85 backdrop-blur-xs text-white px-4 py-1.5 rounded-full text-xs font-medium shadow-lg flex items-center gap-1.5 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200 max-md:w-max max-md:max-w-[calc(100%-1.5rem)]">
            <Info className="w-3.5 h-3.5 text-amber-400" />
            <span>Phóng to vào khu vực Việt Nam để xem tin đăng trên bản đồ</span>
          </div>
        ) : currentZoom < 12 ? (
          <div className="absolute bottom-3 max-md:bottom-[4.5rem] left-1/2 -translate-x-1/2 z-30 bg-slate-900/85 backdrop-blur-xs text-white px-4 py-1.5 rounded-full text-xs font-medium shadow-lg flex items-center gap-1.5 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200 max-md:w-max max-md:max-w-[calc(100%-1.5rem)]">
            <Info className="w-3.5 h-3.5 text-amber-400" />
            <span>Phóng to bản đồ để xem thêm tin đăng khác</span>
          </div>
        ) : null
      )}
    </div>
  );
}
