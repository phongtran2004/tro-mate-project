/**
 * Mã phiên trò chuyện với trợ lý AI, lưu cùng lịch sử chat để sau khi tải lại trang máy chủ vẫn nhớ ngữ cảnh
 * (ngân sách, khu vực, các phòng vừa gợi ý). Trang /tro-mate-ai và khung chat nổi dùng chung một phiên.
 */
const SESSION_KEY = "tro_mate_ai_session_id";

export function loadAiSessionId(): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveAiSessionId(id: string): void {
  try {
    if (typeof window !== "undefined") localStorage.setItem(SESSION_KEY, id);
  } catch {
    // Trình duyệt chặn lưu trữ: phiên chỉ sống đến khi tải lại trang
  }
}
