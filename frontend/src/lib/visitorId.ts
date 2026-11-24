/**
 * Mã thiết bị ẩn danh: một UUID ngẫu nhiên lưu trên trình duyệt, không chứa thông tin cá nhân.
 * Nhờ nó, khách chưa đăng nhập vẫn được gợi ý phòng theo những gì họ đã xem và tìm; khi họ đăng
 * nhập, máy chủ gộp lịch sử này vào tài khoản.
 */
export const VISITOR_ID_HEADER = "x-visitor-id";
const STORAGE_KEY = "tromate_visitor_id";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_ANY = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let cached: string | undefined;

function generateUuidV4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Trình duyệt cũ hoặc trang không chạy trên HTTPS
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_ANY.test(value);
}

/** Trả về mã thiết bị, tạo mới nếu chưa có. Trên máy chủ (SSR) trả về undefined. */
export function getVisitorId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  if (cached) return cached;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && UUID_V4.test(stored)) {
      cached = stored;
      return cached;
    }
    cached = generateUuidV4();
    localStorage.setItem(STORAGE_KEY, cached);
  } catch {
    // Chế độ ẩn danh chặn localStorage: dùng mã tạm cho riêng lần mở trang này
    cached = cached ?? generateUuidV4();
  }
  return cached;
}
