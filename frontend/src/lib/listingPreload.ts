/**
 * Danh sách tin đăng toàn cục (dùng cho bản đồ và trang chi tiết tin) là một phản hồi lớn. Chỉ những
 * trang thực sự dùng tới mới tải nó. Trang chủ đã chuyển sang gợi ý và danh sách phân trang do máy chủ
 * xếp hạng; các trang quản trị, bảng điều khiển chủ trọ, đăng tin, bảng giá... có truy vấn riêng.
 */
const ROUTES_USING_GLOBAL_LISTINGS: readonly string[] = ["/ban-do", "/tro-mate-ai"];

export function routeNeedsGlobalListings(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  // trang chi tiết tin (/phong-tro/<slug>) cần danh sách để tìm tin theo đường dẫn;
  // trang tìm kiếm (/phong-tro) phân trang phía máy chủ nên không cần
  if (pathname.startsWith("/phong-tro/") && pathname.length > "/phong-tro/".length) return true;
  return ROUTES_USING_GLOBAL_LISTINGS.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

/**
 * Gộp nhiều lời gọi liên tiếp thành tối đa một lần chạy mỗi `intervalMs`: chạy ngay lần đầu, các lần
 * tới trong khoảng chờ được gộp thành đúng một lần chạy ở cuối khoảng. Dùng để một loạt sự kiện
 * realtime (ví dụ nhiều lượt xem liên tiếp) không kéo theo một loạt lần tải lại dữ liệu.
 */
export function createThrottledInvoker(action: () => void, intervalMs: number) {
  let lastRunAt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const run = () => {
    lastRunAt = Date.now();
    timer = null;
    action();
  };

  const invoke = () => {
    const elapsed = Date.now() - lastRunAt;
    if (elapsed >= intervalMs) {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      run();
    } else if (!timer) {
      timer = setTimeout(run, intervalMs - elapsed);
    }
  };

  invoke.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  return invoke;
}
