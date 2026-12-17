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
  { name: 'ĐH Tôn Đức Thắng', province: 'ho chi minh', latitude: 10.7327, longitude: 106.6997, aliases: ['dai hoc ton duc thang', 'ton duc thang', 'tdtu', 'tdt'] },
  { name: 'ĐH RMIT Nam Sài Gòn', province: 'ho chi minh', latitude: 10.7295, longitude: 106.6933, aliases: ['rmit'] },
  { name: 'ĐH Sư phạm Kỹ thuật TP.HCM', province: 'ho chi minh', latitude: 10.8507, longitude: 106.7719, aliases: ['su pham ky thuat', 'spkt', 'hcmute'] },
  { name: 'Làng đại học Quốc gia TP.HCM', province: 'ho chi minh', latitude: 10.87, longitude: 106.803, aliases: ['lang dai hoc', 'dai hoc quoc gia tp hcm', 'dai hoc quoc gia hcm', 'dhqg tp hcm', 'dhqg hcm', 'khu do thi dai hoc quoc gia', 'dai hoc quoc gia', 'dhqg'] },
  { name: 'ĐH Khoa học Tự nhiên TP.HCM', province: 'ho chi minh', latitude: 10.7629, longitude: 106.6822, aliases: ['khoa hoc tu nhien', 'khtn', 'hcmus', 'dh khoa hoc tu nhien', 'dai hoc khoa hoc tu nhien'] },
  { name: 'ĐH Sư phạm TP.HCM', province: 'ho chi minh', latitude: 10.7612, longitude: 106.6825, aliases: ['dai hoc su pham tp hcm', 'su pham tp hcm', 'su pham hcm', 'hcmue'] },
  { name: 'ĐH Ngoại thương cơ sở 2', province: 'ho chi minh', latitude: 10.8068, longitude: 106.713, aliases: ['ngoai thuong co so 2', 'ngoai thuong tp hcm', 'ngoai thuong hcm', 'ftu2'] },
  { name: 'ĐH Y Dược TP.HCM', province: 'ho chi minh', latitude: 10.7553, longitude: 106.6634, aliases: ['dai hoc y duoc tp hcm', 'y duoc tp hcm', 'y duoc hcm', 'dai hoc y duoc', 'y duoc', 'ump'] },
  { name: 'ĐH Công Thương TP.HCM (HUIT)', province: 'ho chi minh', latitude: 10.8063, longitude: 106.6287, aliases: ['dai hoc cong thuong', 'cong thuong tp hcm', 'huit', 'cong nghiep thuc pham'] },
  { name: 'ĐH Nông Lâm TP.HCM', province: 'ho chi minh', latitude: 10.8712, longitude: 106.7917, aliases: ['dai hoc nong lam', 'nong lam', 'nlu'] },
  { name: 'ĐH Mở TP.HCM', province: 'ho chi minh', latitude: 10.7767, longitude: 106.6904, aliases: ['dai hoc mo tp hcm', 'dai hoc mo', 'dh mo'] },
  { name: 'ĐH Công nghệ Thông tin (UIT)', province: 'ho chi minh', latitude: 10.8698, longitude: 106.8034, aliases: ['dai hoc cong nghe thong tin', 'dh cong nghe thong tin', 'dai hoc cntt', 'dh cntt', 'dhcntt', 'truong cntt', 'uit'] },
  { name: 'ĐH Kinh tế - Luật (UEL)', province: 'ho chi minh', latitude: 10.8713, longitude: 106.7785, aliases: ['dai hoc kinh te luat', 'dh kinh te luat', 'kinh te luat', 'uel'] },
  { name: 'ĐH Quốc tế TP.HCM (HCMIU)', province: 'ho chi minh', latitude: 10.8777, longitude: 106.8016, aliases: ['dai hoc quoc te', 'dh quoc te', 'hcmiu'] },
  { name: 'ĐH KHXH&NV TP.HCM', province: 'ho chi minh', latitude: 10.786, longitude: 106.7031, aliases: ['dai hoc khoa hoc xa hoi va nhan van', 'khoa hoc xa hoi va nhan van', 'dai hoc nhan van', 'dh nhan van', 'khxh nv', 'khxhnv', 'ussh', 'nhan van'] },
  { name: 'ĐH FPT TP.HCM', province: 'ho chi minh', latitude: 10.8414, longitude: 106.81, aliases: ['dai hoc fpt', 'dh fpt', 'dhfpt', 'fpt university', 'fpt uni'] },
  { name: 'ĐH Ngân hàng TP.HCM', province: 'ho chi minh', latitude: 10.7705, longitude: 106.7048, aliases: ['dai hoc ngan hang', 'dh ngan hang', 'buh'] },
  { name: 'ĐH Giao thông Vận tải TP.HCM (UTH)', province: 'ho chi minh', latitude: 10.8066, longitude: 106.7161, aliases: ['dai hoc giao thong van tai tp hcm', 'giao thong van tai tp hcm', 'gtvt tp hcm', 'gtvt hcm', 'gtvt', 'uth'] },
  { name: 'ĐH Kiến trúc TP.HCM', province: 'ho chi minh', latitude: 10.7824, longitude: 106.6944, aliases: ['dai hoc kien truc', 'dh kien truc', 'kien truc tp hcm', 'uah'] },
  { name: 'ĐH Luật TP.HCM', province: 'ho chi minh', latitude: 10.7674, longitude: 106.7054, aliases: ['dai hoc luat', 'dh luat', 'luat tp hcm', 'ulaw'] },
  { name: 'ĐH Tài chính - Marketing (UFM)', province: 'ho chi minh', latitude: 10.8111, longitude: 106.6804, aliases: ['dai hoc tai chinh marketing', 'tai chinh marketing', 'ufm'] },
  { name: 'ĐH Ngoại ngữ - Tin học (HUFLIT)', province: 'ho chi minh', latitude: 10.776, longitude: 106.667, aliases: ['dai hoc ngoai ngu tin hoc', 'ngoai ngu tin hoc', 'huflit'] },
  { name: 'ĐH Sài Gòn', province: 'ho chi minh', latitude: 10.7597, longitude: 106.6818, aliases: ['dai hoc sai gon', 'dh sai gon', 'sgu'] },
  { name: 'Sân bay Tân Sơn Nhất', province: 'ho chi minh', latitude: 10.8188, longitude: 106.652, aliases: ['san bay tan son nhat', 'tan son nhat'] },
  { name: 'Chợ Bến Thành', province: 'ho chi minh', latitude: 10.7725, longitude: 106.698, aliases: ['cho ben thanh', 'ben thanh'] },
  { name: 'Phú Mỹ Hưng', province: 'ho chi minh', latitude: 10.729, longitude: 106.719, aliases: ['phu my hung'] },
  { name: 'Landmark 81', province: 'ho chi minh', latitude: 10.795, longitude: 106.7218, aliases: ['landmark 81', 'landmark81'] },
  // Hà Nội
  { name: 'ĐH Bách Khoa Hà Nội', province: 'ha noi', latitude: 21.005, longitude: 105.8431, aliases: ['dai hoc bach khoa ha noi', 'bach khoa ha noi', 'bach khoa hn', 'hust', 'dai hoc bach khoa', 'dh bach khoa', 'bach khoa', 'bk'] },
  { name: 'ĐH Kinh tế Quốc dân', province: 'ha noi', latitude: 21.0003, longitude: 105.8428, aliases: ['kinh te quoc dan', 'neu'] },
  { name: 'ĐH Quốc gia Hà Nội', province: 'ha noi', latitude: 21.0375, longitude: 105.7822, aliases: ['dai hoc quoc gia ha noi', 'dhqg ha noi', 'dhqghn', 'vnu', 'dai hoc quoc gia', 'dhqg'] },
  { name: 'ĐH Sư phạm Hà Nội', province: 'ha noi', latitude: 21.0372, longitude: 105.7832, aliases: ['dai hoc su pham ha noi', 'su pham ha noi', 'hnue'] },
  { name: 'ĐH Xây dựng Hà Nội', province: 'ha noi', latitude: 21.0036, longitude: 105.842, aliases: ['dai hoc xay dung ha noi', 'dai hoc xay dung', 'huce', 'dh xay dung'] },
  { name: 'Học viện Tài chính', province: 'ha noi', latitude: 21.0717, longitude: 105.7766, aliases: ['hoc vien tai chinh', 'hvtc', 'aof'] },
  { name: 'ĐH Thương mại', province: 'ha noi', latitude: 21.0367, longitude: 105.775, aliases: ['dai hoc thuong mai', 'dh thuong mai', 'tmu'] },
  { name: 'ĐH Giao thông Vận tải', province: 'ha noi', latitude: 21.028, longitude: 105.803, aliases: ['dai hoc giao thong van tai', 'giao thong van tai', 'dh giao thong van tai', 'gtvt', 'utc'] },
  { name: 'ĐH Ngoại thương Hà Nội', province: 'ha noi', latitude: 21.0231, longitude: 105.8056, aliases: ['ngoai thuong ha noi', 'dai hoc ngoai thuong', 'ngoai thuong', 'ftu'] },
  { name: 'ĐH Công nghiệp Hà Nội (HaUI)', province: 'ha noi', latitude: 21.0543, longitude: 105.735, aliases: ['dai hoc cong nghiep ha noi', 'dh cong nghiep ha noi', 'cong nghiep ha noi', 'dhcn ha noi', 'haui'] },
  { name: 'Học viện Bưu chính Viễn thông (PTIT)', province: 'ha noi', latitude: 20.9809, longitude: 105.7871, aliases: ['hoc vien buu chinh vien thong', 'buu chinh vien thong', 'hoc vien buu chinh', 'ptit'] },
  { name: 'ĐH Thủy lợi', province: 'ha noi', latitude: 21.007, longitude: 105.8251, aliases: ['dai hoc thuy loi', 'dh thuy loi', 'thuy loi', 'tlu'] },
  { name: 'ĐH Y Hà Nội', province: 'ha noi', latitude: 21.0022, longitude: 105.8313, aliases: ['dai hoc y ha noi', 'dh y ha noi', 'y ha noi', 'hmu'] },
  { name: 'ĐH Hà Nội (HANU)', province: 'ha noi', latitude: 20.9893, longitude: 105.7953, aliases: ['dai hoc ha noi', 'dh ha noi', 'hanu'] },
  { name: 'ĐH Công nghệ - ĐHQG Hà Nội (UET)', province: 'ha noi', latitude: 21.0383, longitude: 105.7827, aliases: ['dai hoc cong nghe dhqghn', 'cong nghe dhqghn', 'uet'] },
  { name: 'ĐH Mỏ - Địa chất', province: 'ha noi', latitude: 21.0725, longitude: 105.7739, aliases: ['dai hoc mo dia chat', 'mo dia chat', 'humg'] },
  { name: 'ĐH FPT Hà Nội', province: 'ha noi', latitude: 21.0135, longitude: 105.5253, aliases: ['dai hoc fpt', 'dh fpt', 'dhfpt', 'fpt university', 'fpt uni'] },
  // Đà Nẵng
  { name: 'ĐH Bách Khoa Đà Nẵng', province: 'da nang', latitude: 16.0738, longitude: 108.1499, aliases: ['dai hoc bach khoa da nang', 'bach khoa da nang', 'dai hoc bach khoa', 'dh bach khoa', 'bach khoa', 'bk'] },
  { name: 'ĐH Duy Tân', province: 'da nang', latitude: 16.06, longitude: 108.21, aliases: ['dai hoc duy tan', 'duy tan', 'dh duy tan', 'dtu'] },
  { name: 'ĐH Kinh tế Đà Nẵng', province: 'da nang', latitude: 16.048, longitude: 108.239, aliases: ['dai hoc kinh te da nang', 'kinh te da nang'] },
];
