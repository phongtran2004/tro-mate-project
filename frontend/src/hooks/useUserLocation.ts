/**
 * useUserLocation — Hook truy cập vị trí người dùng (Geolocation API)
 *
 * Chuẩn Senior: Tự động yêu cầu quyền, xử lý toàn bộ trạng thái (loading / success / error),
 * lưu cache trong localStorage để giảm số lần hỏi quyền khi người dùng reload trang.
 */
"use client";

import { useState, useCallback, useEffect } from "react";

export type GeolocationStatus = "idle" | "requesting" | "granted" | "denied" | "unavailable";

export interface UserLocation {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

const CACHE_KEY = "tro_mate_user_location";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút

interface CachedLocation {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  timestamp: number;
}

function readCache(): UserLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached: CachedLocation = JSON.parse(raw);
    if (Date.now() - cached.timestamp > CACHE_TTL_MS) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return { lat: cached.lat, lng: cached.lng, accuracyMeters: cached.accuracyMeters };
  } catch {
    return null;
  }
}

function writeCache(loc: UserLocation): void {
  if (typeof window === "undefined") return;
  try {
    const cached: CachedLocation = { ...loc, timestamp: Date.now() };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cached));
  } catch {
    // Quiet — localStorage quota exceeded
  }
}

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Khi mount: khôi phục từ cache nếu có (tránh hỏi lại quyền mỗi lần tải trang)
  useEffect(() => {
    const cached = readCache();
    if (cached) {
      setLocation(cached);
      setStatus("granted");
    }
  }, []);

  /** Yêu cầu vị trí — gọi khi người dùng bấm nút hoặc tự động khi mở bản đồ */
  const requestLocation = useCallback(async (options?: { silent?: boolean }) => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      setErrorMessage("Trình duyệt của bạn không hỗ trợ định vị GPS.");
      return;
    }

    const silent = options?.silent ?? false;

    // Nếu silent=true: kiểm tra quyền trước — không hỏi nếu đã bị deny
    // Tránh UI giật "requesting → denied" khi auto-request lúc mở trang
    if (silent && "permissions" in navigator) {
      try {
        const perm = await navigator.permissions.query({ name: "geolocation" });
        if (perm.state === "denied") {
          // Đã bị deny, không hiển thị gì — giữ nguyên status hiện tại
          return;
        }
        // "granted": tiến hành lấy vị trí nhưng KHÔNG set "requesting" (silent)
        // "prompt": có thể hỏi — chỉ set "requesting" nếu không silent
        if (perm.state === "prompt" && silent) {
          // Không tự động bật popup nếu silent — đợi user bấm nút
          return;
        }
      } catch {
        // Trình duyệt không hỗ trợ permissions API — tiếp tục bình thường
      }
    }

    // Chỉ set "requesting" khi KHÔNG silent (tức là user bấm nút)
    if (!silent) {
      setStatus("requesting");
    }
    setErrorMessage("");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc: UserLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
        };
        setLocation(loc);
        setStatus("granted");
        writeCache(loc);
      },
      (err) => {
        // Silent mode: không thay đổi status khi lỗi (tránh hiển thị error không cần thiết)
        if (silent) return;
        setStatus("denied");
        switch (err.code) {
          case err.PERMISSION_DENIED:
            setErrorMessage("Bạn đã từ chối chia sẻ vị trí. Vui lòng bật lại trong cài đặt trình duyệt.");
            break;
          case err.POSITION_UNAVAILABLE:
            setErrorMessage("Không thể xác định vị trí của bạn. Vui lòng kiểm tra GPS.");
            break;
          case err.TIMEOUT:
            setErrorMessage("Quá thời gian yêu cầu vị trí. Vui lòng thử lại.");
            break;
          default:
            setErrorMessage("Không thể lấy vị trí. Vui lòng thử lại.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: CACHE_TTL_MS,
      }
    );
  }, []);

  /** Xóa cache và reset vị trí */
  const clearLocation = useCallback(() => {
    setLocation(null);
    setStatus("idle");
    setErrorMessage("");
    if (typeof window !== "undefined") {
      localStorage.removeItem(CACHE_KEY);
    }
  }, []);

  const hasLocation = status === "granted" && location !== null;

  return {
    location,
    status,
    errorMessage,
    hasLocation,
    requestLocation,
    clearLocation,
  };
}
