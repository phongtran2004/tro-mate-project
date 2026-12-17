/**
 * Địa danh có toạ độ mà người thuê hay dùng làm mốc ("gần IUH", "gần Bách Khoa").
 *
 * Mỗi mục là MỘT địa điểm duy nhất. Bí danh ở dạng đã chuẩn hóa (không dấu) và được so khớp theo
 * ranh giới từ. Bí danh dùng chung cho nhiều thành phố ("bach khoa") được phân giải theo tỉnh người
 * dùng nêu, rồi theo vị trí của họ, cuối cùng mới theo thứ tự trong danh sách.
 */
export interface Landmark {
  name: string;
  province: string;
  latitude: number;
  longitude: number;
  aliases: string[];
}

export const DEFAULT_LANDMARK_RADIUS_KM = 3;
export const DEFAULT_USER_RADIUS_KM = 5;

export const LANDMARKS: Landmark[] = [
  // TP. Hồ Chí Minh
  { name: 'ĐH Bách Khoa TP.HCM', province: 'ho chi minh', latitude: 10.7725, longitude: 106.6578, aliases: ['dai hoc bach khoa tp hcm', 'bach khoa tp hcm', 'bach khoa hcm', 'bach khoa sai gon', 'hcmut', 'dhbk', 'dai hoc bach khoa', 'dh bach khoa', 'bach khoa', 'bk'] },
  { name: 'ĐH Kinh tế TP.HCM (UEH)', province: 'ho chi minh', latitude: 10.7601, longitude: 106.6669, aliases: ['dai hoc kinh te tp hcm', 'kinh te tp hcm', 'kinh te hcm', 'ueh'] },
  { name: 'ĐH Công nghiệp TP.HCM (IUH)', province: 'ho chi minh', latitude: 10.8222, longitude: 106.6868, aliases: ['dai hoc cong nghiep tp hcm', 'cong nghiep tp hcm', 'dai hoc cong nghiep', 'dh cong nghiep', 'truong cong nghiep', 'truong dh cong nghiep', 'dhcn', 'iuh'] },
  { name: 'ĐH Công nghệ TP.HCM (HUTECH)', province: 'ho chi minh', latitude: 10.8018, longitude: 106.7144, aliases: ['hutech', 'dai hoc cong nghe tp hcm'] },
  { name: 'ĐH Văn Lang', province: 'ho chi minh', latitude: 10.827, longitude: 106.6999, aliases: ['dai hoc van lang', 'dh van lang', 'van lang', 'vlu'] },
  { name: 'ĐH Tôn Đức Thắng', province: 'ho chi minh', latitude: 10.7327, longitude: 106.6997, aliases: ['dai hoc ton duc thang', 'ton duc thang', 'tdtu'] },
  { name: 'ĐH RMIT Nam Sài Gòn', province: 'ho chi minh', latitude: 10.7295, longitude: 106.6933, aliases: ['rmit'] },
  { name: 'ĐH Sư phạm Kỹ thuật TP.HCM', province: 'ho chi minh', latitude: 10.8507, longitude: 106.7719, aliases: ['su pham ky thuat', 'spkt', 'hcmute'] },
  { name: 'Làng đại học Quốc gia TP.HCM', province: 'ho chi minh', latitude: 10.87, longitude: 106.803, aliases: ['lang dai hoc', 'dai hoc quoc gia tp hcm', 'dai hoc quoc gia hcm', 'dhqg tp hcm', 'dhqg hcm', 'khu do thi dai hoc quoc gia'] },
  { name: 'ĐH Khoa học Tự nhiên TP.HCM', province: 'ho chi minh', latitude: 10.7629, longitude: 106.6822, aliases: ['khoa hoc tu nhien', 'khtn', 'hcmus'] },
  { name: 'ĐH Sư phạm TP.HCM', province: 'ho chi minh', latitude: 10.7612, longitude: 106.6825, aliases: ['dai hoc su pham tp hcm', 'su pham tp hcm', 'su pham hcm', 'hcmue'] },
  { name: 'ĐH Ngoại thương cơ sở 2', province: 'ho chi minh', latitude: 10.8068, longitude: 106.713, aliases: ['ngoai thuong co so 2', 'ngoai thuong tp hcm', 'ngoai thuong hcm', 'ftu2'] },
  { name: 'ĐH Y Dược TP.HCM', province: 'ho chi minh', latitude: 10.7553, longitude: 106.6634, aliases: ['dai hoc y duoc tp hcm', 'y duoc tp hcm', 'y duoc hcm', 'dai hoc y duoc', 'y duoc'] },
  { name: 'ĐH Công Thương TP.HCM (HUIT)', province: 'ho chi minh', latitude: 10.8063, longitude: 106.6287, aliases: ['dai hoc cong thuong', 'cong thuong tp hcm', 'huit', 'cong nghiep thuc pham'] },
  { name: 'ĐH Nông Lâm TP.HCM', province: 'ho chi minh', latitude: 10.8712, longitude: 106.7917, aliases: ['dai hoc nong lam', 'nong lam', 'nlu'] },
  { name: 'ĐH Mở TP.HCM', province: 'ho chi minh', latitude: 10.7767, longitude: 106.6904, aliases: ['dai hoc mo tp hcm', 'dai hoc mo'] },
  { name: 'Sân bay Tân Sơn Nhất', province: 'ho chi minh', latitude: 10.8188, longitude: 106.652, aliases: ['san bay tan son nhat', 'tan son nhat'] },
  { name: 'Chợ Bến Thành', province: 'ho chi minh', latitude: 10.7725, longitude: 106.698, aliases: ['cho ben thanh', 'ben thanh'] },
  { name: 'Phú Mỹ Hưng', province: 'ho chi minh', latitude: 10.729, longitude: 106.719, aliases: ['phu my hung'] },
  { name: 'Landmark 81', province: 'ho chi minh', latitude: 10.795, longitude: 106.7218, aliases: ['landmark 81', 'landmark81'] },
  // Hà Nội
  { name: 'ĐH Bách Khoa Hà Nội', province: 'ha noi', latitude: 21.005, longitude: 105.8431, aliases: ['dai hoc bach khoa ha noi', 'bach khoa ha noi', 'bach khoa hn', 'hust', 'dai hoc bach khoa', 'dh bach khoa', 'bach khoa', 'bk'] },
  { name: 'ĐH Kinh tế Quốc dân', province: 'ha noi', latitude: 21.0003, longitude: 105.8428, aliases: ['kinh te quoc dan', 'neu'] },
  { name: 'ĐH Quốc gia Hà Nội', province: 'ha noi', latitude: 21.0375, longitude: 105.7822, aliases: ['dai hoc quoc gia ha noi', 'dhqg ha noi', 'dhqghn', 'vnu'] },
  { name: 'ĐH Sư phạm Hà Nội', province: 'ha noi', latitude: 21.0372, longitude: 105.7832, aliases: ['dai hoc su pham ha noi', 'su pham ha noi'] },
  { name: 'ĐH Xây dựng Hà Nội', province: 'ha noi', latitude: 21.0036, longitude: 105.842, aliases: ['dai hoc xay dung ha noi', 'dai hoc xay dung'] },
  { name: 'Học viện Tài chính', province: 'ha noi', latitude: 21.0717, longitude: 105.7766, aliases: ['hoc vien tai chinh'] },
  { name: 'ĐH Thương mại', province: 'ha noi', latitude: 21.0367, longitude: 105.775, aliases: ['dai hoc thuong mai'] },
  { name: 'ĐH Giao thông Vận tải', province: 'ha noi', latitude: 21.028, longitude: 105.803, aliases: ['dai hoc giao thong van tai', 'giao thong van tai'] },
  { name: 'ĐH Ngoại thương Hà Nội', province: 'ha noi', latitude: 21.0231, longitude: 105.8056, aliases: ['ngoai thuong ha noi', 'dai hoc ngoai thuong', 'ngoai thuong', 'ftu'] },
  // Đà Nẵng
  { name: 'ĐH Bách Khoa Đà Nẵng', province: 'da nang', latitude: 16.0738, longitude: 108.1499, aliases: ['dai hoc bach khoa da nang', 'bach khoa da nang', 'dai hoc bach khoa', 'dh bach khoa', 'bach khoa', 'bk'] },
  { name: 'ĐH Duy Tân', province: 'da nang', latitude: 16.06, longitude: 108.21, aliases: ['dai hoc duy tan', 'duy tan'] },
  { name: 'ĐH Kinh tế Đà Nẵng', province: 'da nang', latitude: 16.048, longitude: 108.239, aliases: ['dai hoc kinh te da nang', 'kinh te da nang'] },
];
