/**
 * Utility theo dõi lượt xem tin đăng có kiểm soát (Anti-spam / Pure click-through view)
 * Quy tắc:
 * 1. Chỉ tính lượt xem khi người dùng THỰC SỰ CLICK vào tin đăng từ bên ngoài (Trang chủ, Tìm kiếm, Đề xuất).
 * 2. Khi vào trang chi tiết, vé click được tiêu thụ ngay lập tức.
 * 3. Nếu F5 (Reload), hoặc bấm Back rồi Forward lại bằng nút trình duyệt: KHÔNG TÍNH.
 * 4. Nếu dán trực tiếp URL hoặc mở tab rỗng: KHÔNG TÍNH.
 */

const CLICK_TICKET_PREFIX = "tro_mate_click_view_";
const VIEWED_SESSION_PREFIX = "tro_mate_viewed_session_";

/**
 * Đánh dấu người dùng đã CLICK vào thẻ tin đăng từ danh sách bên ngoài
 */
export function markListingClicked(listingId: string | undefined | null) {
  if (typeof window === "undefined" || !listingId) return;
  try {
    sessionStorage.setItem(`${CLICK_TICKET_PREFIX}${listingId}`, String(Date.now()));
  } catch {
    // ignore sessionStorage errors
  }
}

/**
 * Kiểm tra xem lượt truy cập vào trang chi tiết có hợp lệ để đếm view hay không.
 * Điều kiện hợp lệ:
 * 1. Không phải là thao tác F5 (Reload) hoặc Back/Forward của trình duyệt.
 * 2. Chưa từng được tính view trong phiên duyệt web hiện tại (Session Anti-Spam).
 * 3. Hoặc là click từ danh sách bên trong web (có click ticket), hoặc là mở link lần đầu từ bên ngoài (chia sẻ link).
 * 
 * Sau khi tính hợp lệ, đánh dấu ngay để không thể tính lần 2 trong cùng phiên.
 */
export function consumeListingClickTicket(listingId: string | undefined | null): boolean {
  if (typeof window === "undefined" || !listingId) return false;
  try {
    // 1. Chặn tuyệt đối hành vi F5 (Reload) và Back/Forward của trình duyệt
    if (typeof performance !== "undefined" && performance.getEntriesByType) {
      const navEntries = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      if (navEntries.length > 0) {
        const navType = navEntries[0].type;
        if (navType === "reload" || navType === "back_forward") {
          return false;
        }
      }
    }

    // 2. Chặn lặp nếu người này đã được tính view tin này trong phiên làm việc hiện tại
    const sessionKey = `${VIEWED_SESSION_PREFIX}${listingId}`;
    if (sessionStorage.getItem(sessionKey)) {
      return false;
    }

    // 3. Kiểm tra xem có vé click từ danh sách nội bộ không
    const clickKey = `${CLICK_TICKET_PREFIX}${listingId}`;
    const hasClickTicket = Boolean(sessionStorage.getItem(clickKey));
    if (hasClickTicket) {
      sessionStorage.removeItem(clickKey);
    }

    // Đánh dấu đã tính view cho tin này trong phiên làm việc hiện tại
    sessionStorage.setItem(sessionKey, String(Date.now()));

    return true;
  } catch {
    return false;
  }
}
