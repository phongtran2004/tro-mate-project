import { getVisitorId, isUuid, VISITOR_ID_HEADER } from "./visitorId";

/**
 * Gửi hành vi của người dùng về máy chủ để hệ thống gợi ý học sở thích một cách ngầm định.
 *
 * - Sự kiện được gom lại và gửi theo lô, nên không làm chậm thao tác của người dùng.
 * - Lỗi mạng bị bỏ qua: mất một sự kiện không ảnh hưởng gì tới trải nghiệm.
 * - Lượt tìm kiếm và lượt liên hệ không gửi từ đây: máy chủ tự ghi khi xử lý chính các yêu cầu đó.
 */
export type TrackedInteractionType =
  | "VIEW"
  | "LONG_VIEW"
  | "MAP_VIEW"
  | "SHARE"
  | "RECOMMENDATION_IMPRESSION"
  | "RECOMMENDATION_CLICK";

interface TrackedInteraction {
  type: TrackedInteractionType;
  listingId: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
export const FLUSH_DELAY_MS = 1500;
export const MAX_BATCH_SIZE = 20;
/** Thời gian ở lại trang chi tiết (tab đang hiển thị) để tính là "xem kỹ". */
export const LONG_VIEW_THRESHOLD_MS = 30_000;

type Sender = (events: TrackedInteraction[]) => void;

function sendToServer(events: TrackedInteraction[]): void {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const visitorId = getVisitorId();
  if (visitorId) headers[VISITOR_ID_HEADER] = visitorId;
  try {
    const token = localStorage.getItem("tromate_access_token");
    if (token) headers.Authorization = "Bearer " + token;
  } catch {
    // không đọc được localStorage: gửi như khách vãng lai
  }
  void fetch(API_BASE_URL + "/tracking/interactions", {
    method: "POST",
    headers,
    body: JSON.stringify({ events }),
    keepalive: true, // vẫn gửi được khi người dùng đang rời trang
  }).catch(() => {});
}

export function createBehaviorTracker(send: Sender = sendToServer, delayMs = FLUSH_DELAY_MS) {
  const queue = new Map<string, TrackedInteraction>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (queue.size === 0) return;
    const events = [...queue.values()];
    queue.clear();
    for (let i = 0; i < events.length; i += MAX_BATCH_SIZE) {
      send(events.slice(i, i + MAX_BATCH_SIZE));
    }
  };

  const track = (type: TrackedInteractionType, listingId: string | null | undefined) => {
    if (!isUuid(listingId)) return; // tin mẫu hoặc mã không hợp lệ
    queue.set(type + ":" + listingId, { type, listingId });
    if (queue.size >= MAX_BATCH_SIZE) {
      flush();
      return;
    }
    if (!timer) timer = setTimeout(flush, delayMs);
  };

  return { track, flush };
}

const tracker = createBehaviorTracker();

if (typeof window !== "undefined") {
  // Gửi nốt phần đang chờ khi người dùng chuyển tab hoặc đóng trang
  window.addEventListener("pagehide", () => tracker.flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") tracker.flush();
  });
}

export const trackInteraction = tracker.track;
