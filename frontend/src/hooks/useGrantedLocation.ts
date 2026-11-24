import { useEffect, useState } from "react";

export interface GrantedLocation {
  latitude: number;
  longitude: number;
}

/**
 * Trả về vị trí của người dùng CHỈ KHI họ đã cho phép định vị từ trước. Không bao giờ hiện hộp thoại
 * xin quyền: mục gợi ý phải tự thông minh lên, không được làm phiền người dùng.
 */
export function useGrantedLocation(): GrantedLocation | undefined {
  const [location, setLocation] = useState<GrantedLocation>();

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions || !navigator.geolocation) return;
    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (cancelled || status.state !== "granted") return;
        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (cancelled) return;
            setLocation({
              // làm tròn ~100 m: đủ để gợi ý, không gửi vị trí chính xác hơn mức cần thiết
              latitude: Math.round(position.coords.latitude * 1000) / 1000,
              longitude: Math.round(position.coords.longitude * 1000) / 1000,
            });
          },
          () => {},
          { maximumAge: 10 * 60 * 1000, timeout: 5000 },
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return location;
}
