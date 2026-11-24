/**
 * Cờ tính năng của giao diện.
 *
 * Các phần đặt `false` là "hướng phát triển tiếp theo": mã nguồn vẫn giữ nguyên nhưng không hiển thị,
 * vì dữ liệu của chúng chưa được lưu trên máy chủ và nằm ngoài mục tiêu chính của hệ thống
 * (tìm phòng và đăng tin tự động, thông minh). Bật lại bằng cách đổi giá trị ở đây.
 */
export const FEATURES = {
  /** Hóa đơn điện nước, doanh thu, mã QR thu tiền của chủ trọ. */
  landlordInvoices: false,
  /** Quản lý người thuê, người ở cùng, chỉ số điện nước, trả phòng trong màn hình dãy trọ. */
  tenantManagement: false,
} as const;
