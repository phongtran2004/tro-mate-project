import { useEffect } from "react";
import { LONG_VIEW_THRESHOLD_MS, trackInteraction } from "@/lib/behaviorTracker";

/**
 * Ghi nhận việc người dùng mở một tin (VIEW) và đọc kỹ tin đó (LONG_VIEW).
 * Thời gian chỉ được tính khi tab đang hiển thị, nên mở tin rồi bỏ đi làm việc khác không bị
 * tính là quan tâm.
 */
export function useListingViewTracking(listingId: string | undefined, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !listingId) return;
    trackInteraction("VIEW", listingId);

    let visibleMs = 0;
    let lastTick = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === "visible") visibleMs += now - lastTick;
      lastTick = now;
      if (visibleMs >= LONG_VIEW_THRESHOLD_MS) {
        trackInteraction("LONG_VIEW", listingId);
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [listingId, enabled]);
}
