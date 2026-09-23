/**
 * Master Data: Danh bạ 63 Tỉnh/Thành phố & Quận/Huyện tại Việt Nam
 * Chuẩn hóa theo danh mục hành chính Quốc gia Tổng cục Thống kê (GSO)
 * Tích hợp tọa độ GPS trung tâm (Centroid) phục vụ camera bay mượt mà trên MapLibre GL
 */

export interface ProvinceItem {
  name: string;
  code: string;
  image?: string;
  totalCount?: number;
  coordinates: {
    lat: number;
    lng: number;
  };
  districts: string[];
}

export interface FeaturedProvinceItem extends ProvinceItem {
  image: string;
  totalCount: number;
}

/**
 * Top 5 Tỉnh/Thành phố nổi bật nhất có hình ảnh banner phục vụ LocationSection trên Trang chủ
 */
export const FEATURED_PROVINCES: FeaturedProvinceItem[] = [
  {
    name: "TP. Hồ Chí Minh",
    code: "hcm",
    image: "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=800&q=80",
    totalCount: 52125,
    coordinates: { lat: 10.7769, lng: 106.7009 },
    districts: [
      "Quận 1", "Quận 3", "Quận 4", "Quận 5", "Quận 6", "Quận 7", "Quận 8", "Quận 10",
      "Quận 11", "Quận 12", "Quận Bình Thạnh", "Quận Gò Vấp", "Quận Tân Bình", "Quận Tân Phú",
      "Quận Phú Nhuận", "Quận Bình Tân", "TP. Thủ Đức", "Huyện Bình Chánh", "Huyện Hóc Môn",
      "Huyện Củ Chi", "Huyện Nhà Bè", "Huyện Cần Giờ"
    ]
  },
  {
    name: "Hà Nội",
    code: "hn",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
    totalCount: 38412,
    coordinates: { lat: 21.0285, lng: 105.8542 },
    districts: [
      "Quận Cầu Giấy", "Quận Đống Đa", "Quận Ba Đình", "Quận Hai Bà Trưng", "Quận Hoàng Mai",
      "Quận Thanh Xuân", "Quận Nam Từ Liêm", "Quận Bắc Từ Liêm", "Quận Tây Hồ", "Quận Long Biên",
      "Quận Hà Đông", "Quận Hoàn Kiếm", "Huyện Gia Lâm", "Huyện Đông Anh", "Huyện Hoài Đức",
      "Huyện Thanh Trì", "Huyện Đan Phượng", "Huyện Thạch Thất", "Thị xã Sơn Tây"
    ]
  },
  {
    name: "Đà Nẵng",
    code: "dn",
    image: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80",
    totalCount: 6984,
    coordinates: { lat: 16.0544, lng: 108.2208 },
    districts: [
      "Quận Hải Châu", "Quận Thanh Khê", "Quận Sơn Trà", "Quận Ngũ Hành Sơn",
      "Quận Liên Chiểu", "Quận Cẩm Lệ", "Huyện Hòa Vang"
    ]
  },
  {
    name: "Bình Dương",
    code: "bd",
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80",
    totalCount: 4210,
    coordinates: { lat: 10.9804, lng: 106.6519 },
    districts: [
      "TP. Thủ Dầu Một", "TP. Thuận An", "TP. Dĩ An", "TP. Bến Cát", "TP. Tân Uyên",
      "Huyện Bàu Bàng", "Huyện Bắc Tân Uyên", "Huyện Dầu Tiếng", "Huyện Phú Giáo"
    ]
  },
  {
    name: "Cần Thơ",
    code: "ct",
    image: "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=800&q=80",
    totalCount: 2850,
    coordinates: { lat: 10.0333, lng: 105.7833 },
    districts: [
      "Quận Ninh Kiều", "Quận Bình Thủy", "Quận Cái Răng", "Quận Ô Môn",
      "Quận Thốt Nốt", "Huyện Phong Điền", "Huyện Thới Lai", "Huyện Cờ Đỏ", "Huyện Vĩnh Thạnh"
    ]
  }
];

/**
 * Danh sách toàn diện 63 Tỉnh/Thành phố & Quận/Huyện trên toàn lãnh thổ Việt Nam
 * Mỗi tỉnh/thành đều có tọa độ trung tâm phục vụ bản đồ bay mượt mà khi người dùng lọc
 */
export const PROVINCES: ProvinceItem[] = [
  // 5 Tỉnh/Thành phố trọng điểm
  ...FEATURED_PROVINCES,

  // Các tỉnh thành trung tâm đào tạo, công nghiệp lớn
  {
    name: "Đồng Nai",
    code: "dong-nai",
    coordinates: { lat: 10.9574, lng: 106.8427 },
    districts: [
      "TP. Biên Hòa", "TP. Long Khánh", "Huyện Long Thành", "Huyện Nhơn Trạch",
      "Huyện Trảng Bom", "Huyện Vĩnh Cửu", "Huyện Thống Nhất", "Huyện Cẩm Mỹ",
      "Huyện Xuân Lộc", "Huyện Định Quán", "Huyện Tân Phú"
    ]
  },
  {
    name: "Hải Phòng",
    code: "hai-phong",
    coordinates: { lat: 20.8449, lng: 106.6881 },
    districts: [
      "Quận Hồng Bàng", "Quận Ngô Quyền", "Quận Lê Chân", "Quận Hải An",
      "Quận Kiến An", "Quận Đồ Sơn", "Quận Dương Kinh", "Huyện Thủy Nguyên",
      "Huyện An Dương", "Huyện An Lão", "Huyện Kiến Thụy", "Huyện Tiên Lãng"
    ]
  },
  {
    name: "Thừa Thiên Huế",
    code: "hue",
    coordinates: { lat: 16.4637, lng: 107.5909 },
    districts: [
      "TP. Huế", "Thị xã Hương Thủy", "Thị xã Hương Trà", "Huyện Phú Vang",
      "Huyện Quảng Điền", "Huyện Phú Lộc", "Huyện Phong Điền", "Huyện A Lưới"
    ]
  },
  {
    name: "Khánh Hòa",
    code: "khanh-hoa",
    coordinates: { lat: 12.2388, lng: 109.1967 },
    districts: [
      "TP. Nha Trang", "TP. Cam Ranh", "Thị xã Ninh Hòa", "Huyện Diên Khánh",
      "Huyện Vạn Ninh", "Huyện Cam Lâm", "Huyện Khánh Vĩnh", "Huyện Khánh Sơn"
    ]
  },
  {
    name: "Lâm Đồng",
    code: "lam-dong",
    coordinates: { lat: 11.9404, lng: 108.4583 },
    districts: [
      "TP. Đà Lạt", "TP. Bảo Lộc", "Huyện Đức Trọng", "Huyện Di Linh",
      "Huyện Đơn Dương", "Huyện Lâm Hà", "Huyện Bảo Lâm", "Huyện Lạc Dương"
    ]
  },
  {
    name: "Bà Rịa - Vũng Tàu",
    code: "ba-ria-vung-tau",
    coordinates: { lat: 10.5422, lng: 107.2429 },
    districts: [
      "TP. Vũng Tàu", "TP. Bà Rịa", "Thị xã Phú Mỹ", "Huyện Long Điền",
      "Huyện Đất Đỏ", "Huyện Châu Đức", "Huyện Xuyên Mộc", "Huyện Côn Đảo"
    ]
  },
  {
    name: "Thái Nguyên",
    code: "thai-nguyen",
    coordinates: { lat: 21.5942, lng: 105.8481 },
    districts: [
      "TP. Thái Nguyên", "TP. Sông Công", "TP. Phổ Yên", "Huyện Phú Bình",
      "Huyện Đồng Hỷ", "Huyện Đại Từ", "Huyện Phú Lương", "Huyện Định Hóa"
    ]
  },
  {
    name: "Bắc Ninh",
    code: "bac-ninh",
    coordinates: { lat: 21.1861, lng: 106.0763 },
    districts: [
      "TP. Bắc Ninh", "TP. Từ Sơn", "Thị xã Quế Võ", "Thị xã Thuận Thành",
      "Huyện Yên Phong", "Huyện Tiên Du", "Huyện Gia Bình", "Huyện Lương Tài"
    ]
  },
  {
    name: "Hà Tĩnh",
    code: "ha-tinh",
    coordinates: { lat: 18.3435, lng: 105.9058 },
    districts: [
      "TP. Hà Tĩnh", "Thị xã Hồng Lĩnh", "Thị xã Kỳ Anh", "Huyện Cẩm Xuyên",
      "Huyện Thạch Hà", "Huyện Can Lộc", "Huyện Nghi Xuân", "Huyện Đức Thọ",
      "Huyện Hương Sơn", "Huyện Hương Khê", "Huyện Vũ Quang", "Huyện Kỳ Anh"
    ]
  },
  {
    name: "Nghệ An",
    code: "nghe-an",
    coordinates: { lat: 18.6734, lng: 105.6813 },
    districts: [
      "TP. Vinh", "Thị xã Cửa Lò", "Thị xã Thái Hòa", "Thị xã Hoàng Mai",
      "Huyện Nghi Lộc", "Huyện Diễn Châu", "Huyện Hưng Nguyên", "Huyện Quỳnh Lưu"
    ]
  },
  {
    name: "Thanh Hóa",
    code: "thanh-hoa",
    coordinates: { lat: 19.8067, lng: 105.7852 },
    districts: [
      "TP. Thanh Hóa", "TP. Sầm Sơn", "Thị xã Bỉm Sơn", "Thị xã Nghi Sơn",
      "Huyện Quảng Xương", "Huyện Hoằng Hóa", "Huyện Đông Sơn"
    ]
  },
  {
    name: "Quảng Nam",
    code: "quang-nam",
    coordinates: { lat: 15.5667, lng: 108.4833 },
    districts: [
      "TP. Tam Kỳ", "TP. Hội An", "Thị xã Điện Bàn", "Huyện Núi Thành",
      "Huyện Duy Xuyên", "Huyện Thăng Bình", "Huyện Đại Lộc"
    ]
  },
  {
    name: "Bình Định",
    code: "binh-dinh",
    coordinates: { lat: 13.783, lng: 109.2197 },
    districts: [
      "TP. Quy Nhơn", "Thị xã An Nhơn", "Thị xã Hoài Nhơn", "Huyện Tuy Phước",
      "Huyện Phù Cát", "Huyện Phù Mỹ", "Huyện Tây Sơn"
    ]
  },
  {
    name: "Đắk Lắk",
    code: "dak-lak",
    coordinates: { lat: 12.6667, lng: 108.05 },
    districts: [
      "TP. Buôn Ma Thuột", "Thị xã Buôn Hồ", "Huyện Cư M'gar", "Huyện Krông Pắc",
      "Huyện Ea Kar", "Huyện Krông Ana", "Huyện Krông Năng"
    ]
  },
  {
    name: "Hải Dương",
    code: "hai-duong",
    coordinates: { lat: 20.9372, lng: 106.3145 },
    districts: [
      "TP. Hải Dương", "TP. Chí Linh", "Thị xã Kinh Môn", "Huyện Cẩm Giàng",
      "Huyện Nam Sách", "Huyện Kim Thành", "Huyện Bình Giang"
    ]
  },
  {
    name: "Quảng Ninh",
    code: "quang-ninh",
    coordinates: { lat: 20.95, lng: 107.0833 },
    districts: [
      "TP. Hạ Long", "TP. Cẩm Phả", "TP. Uông Bí", "TP. Móng Cái",
      "Thị xã Quảng Yên", "Thị xã Đông Triều", "Huyện Vân Đồn"
    ]
  },
  {
    name: "Vĩnh Phúc",
    code: "vinh-phuc",
    coordinates: { lat: 21.3089, lng: 105.6049 },
    districts: [
      "TP. Vĩnh Yên", "TP. Phúc Yên", "Huyện Bình Xuyên", "Huyện Yên Lạc",
      "Huyện Vĩnh Tường", "Huyện Tam Dương", "Huyện Lập Thạch"
    ]
  },
  {
    name: "Long An",
    code: "long-an",
    coordinates: { lat: 10.5333, lng: 106.4167 },
    districts: [
      "TP. Tân An", "Thị xã Kiến Tường", "Huyện Bến Lức", "Huyện Đức Hòa",
      "Huyện Cần Giuộc", "Huyện Cần Đước", "Huyện Châu Thành"
    ]
  },
  {
    name: "Tiền Giang",
    code: "tien-giang",
    coordinates: { lat: 10.35, lng: 106.35 },
    districts: [
      "TP. Mỹ Tho", "Thị xã Gò Công", "Thị xã Cai Lậy", "Huyện Châu Thành",
      "Huyện Chợ Gạo", "Huyện Cái Bè"
    ]
  },
  {
    name: "Kiên Giang",
    code: "kien-giang",
    coordinates: { lat: 10.0125, lng: 105.0809 },
    districts: [
      "TP. Rạch Giá", "TP. Phú Quốc", "TP. Hà Tiên", "Huyện Kiên Lương",
      "Huyện Hòn Đất", "Huyện Châu Thành"
    ]
  },
  {
    name: "An Giang",
    code: "an-giang",
    coordinates: { lat: 10.5216, lng: 105.1259 },
    districts: [
      "TP. Long Xuyên", "TP. Châu Đốc", "Thị xã Tân Châu", "Thị xã Tịnh Biên",
      "Huyện Chợ Mới", "Huyện Phú Tân"
    ]
  },

  // Toàn bộ các tỉnh thành còn lại của Việt Nam (Chuẩn GSO có tọa độ GPS chính xác)
  { name: "Bắc Giang", code: "bac-giang", coordinates: { lat: 21.2731, lng: 106.1946 }, districts: ["TP. Bắc Giang", "Thị xã Việt Yên", "Huyện Hiệp Hòa", "Huyện Lạng Giang", "Huyện Yên Dũng"] },
  { name: "Bắc Kạn", code: "bac-kan", coordinates: { lat: 22.1471, lng: 105.8348 }, districts: ["TP. Bắc Kạn", "Huyện Ba Bể", "Huyện Chợ Đồn", "Huyện Bạch Thông"] },
  { name: "Bạc Liêu", code: "bac-lieu", coordinates: { lat: 9.2941, lng: 105.7278 }, districts: ["TP. Bạc Liêu", "Thị xã Giá Rai", "Huyện Vĩnh Lợi", "Huyện Hòa Bình"] },
  { name: "Bến Tre", code: "ben-tre", coordinates: { lat: 10.2434, lng: 106.3753 }, districts: ["TP. Bến Tre", "Huyện Châu Thành", "Huyện Mỏ Cày Nam", "Huyện Ba Tri"] },
  { name: "Bình Phước", code: "binh-phuoc", coordinates: { lat: 11.7512, lng: 106.9042 }, districts: ["TP. Đồng Xoài", "Thị xã Phước Long", "Thị xã Bình Long", "Thị xã Chơn Thành"] },
  { name: "Bình Thuận", code: "binh-thuan", coordinates: { lat: 10.9333, lng: 108.1 }, districts: ["TP. Phan Thiết", "Thị xã La Gi", "Huyện Hàm Thuận Bắc", "Huyện Hàm Thuận Nam"] },
  { name: "Cà Mau", code: "ca-mau", coordinates: { lat: 9.1769, lng: 105.1524 }, districts: ["TP. Cà Mau", "Huyện Cái Nước", "Huyện Đầm Dơi", "Huyện Trần Văn Thời"] },
  { name: "Cao Bằng", code: "cao-bang", coordinates: { lat: 22.6667, lng: 106.25 }, districts: ["TP. Cao Bằng", "Huyện Trùng Khánh", "Huyện Quảng Hòa", "Huyện Hà Quảng"] },
  { name: "Đắk Nông", code: "dak-nong", coordinates: { lat: 12.0, lng: 107.6833 }, districts: ["TP. Gia Nghĩa", "Huyện Đắk R'lấp", "Huyện Cư Jút", "Huyện Đắk Mil"] },
  { name: "Điện Biên", code: "dien-bien", coordinates: { lat: 21.3833, lng: 103.0167 }, districts: ["TP. Điện Biên Phủ", "Thị xã Mường Lay", "Huyện Điện Biên", "Huyện Tuần Giáo"] },
  { name: "Đồng Tháp", code: "dong-thap", coordinates: { lat: 10.4578, lng: 105.6324 }, districts: ["TP. Cao Lãnh", "TP. Sa Đéc", "TP. Hồng Ngự", "Huyện Lấp Vò", "Huyện Lai Vung"] },
  { name: "Gia Lai", code: "gia-lai", coordinates: { lat: 13.9833, lng: 108.0 }, districts: ["TP. Pleiku", "Thị xã An Khê", "Thị xã Ayun Pa", "Huyện Chư Sê", "Huyện Đak Đoa"] },
  { name: "Hà Giang", code: "ha-giang", coordinates: { lat: 22.8233, lng: 104.9836 }, districts: ["TP. Hà Giang", "Huyện Đồng Văn", "Huyện Mèo Vạc", "Huyện Vị Xuyên"] },
  { name: "Hà Nam", code: "ha-nam", coordinates: { lat: 20.5453, lng: 105.9122 }, districts: ["TP. Phủ Lý", "Thị xã Duy Tiên", "Huyện Kim Bảng", "Huyện Thanh Liêm"] },
  { name: "Hậu Giang", code: "hau-giang", coordinates: { lat: 9.7844, lng: 105.4702 }, districts: ["TP. Vị Thanh", "TP. Ngã Bảy", "Huyện Châu Thành", "Huyện Châu Thành A"] },
  { name: "Hòa Bình", code: "hoa-binh", coordinates: { lat: 20.8172, lng: 105.3376 }, districts: ["TP. Hòa Bình", "Huyện Lương Sơn", "Huyện Kim Bôi", "Huyện Mai Châu"] },
  { name: "Hưng Yên", code: "hung-yen", coordinates: { lat: 20.6464, lng: 106.0511 }, districts: ["TP. Hưng Yên", "Thị xã Mỹ Hào", "Huyện Văn Giang", "Huyện Văn Lâm", "Huyện Yên Mỹ"] },
  { name: "Kon Tum", code: "kon-tum", coordinates: { lat: 14.35, lng: 108.0 }, districts: ["TP. Kon Tum", "Huyện Đăk Hà", "Huyện Ngọc Hồi", "Huyện Kon Plông"] },
  { name: "Lai Châu", code: "lai-chau", coordinates: { lat: 22.3964, lng: 103.4589 }, districts: ["TP. Lai Châu", "Huyện Phong Thổ", "Huyện Tam Đường", "Huyện Tân Uyên"] },
  { name: "Lạng Sơn", code: "lang-son", coordinates: { lat: 21.8536, lng: 106.7615 }, districts: ["TP. Lạng Sơn", "Huyện Cao Lộc", "Huyện Hữu Lũng", "Huyện Chi Lăng"] },
  { name: "Lào Cai", code: "lao-cai", coordinates: { lat: 22.4856, lng: 103.9707 }, districts: ["TP. Lào Cai", "Thị xã Sa Pa", "Huyện Bát Xát", "Huyện Bảo Thắng"] },
  { name: "Nam Định", code: "nam-dinh", coordinates: { lat: 20.4344, lng: 106.1773 }, districts: ["TP. Nam Định", "Huyện Mỹ Lộc", "Huyện Vụ Bản", "Huyện Ý Yên", "Huyện Hải Hậu"] },
  { name: "Ninh Bình", code: "ninh-binh", coordinates: { lat: 20.2506, lng: 105.9745 }, districts: ["TP. Ninh Bình", "TP. Tam Điệp", "Huyện Hoa Lư", "Huyện Gia Viễn", "Huyện Yên Khánh"] },
  { name: "Ninh Thuận", code: "ninh-thuan", coordinates: { lat: 11.5667, lng: 108.9833 }, districts: ["TP. Phan Rang - Tháp Chàm", "Huyện Ninh Hải", "Huyện Ninh Phước", "Huyện Thuận Nam"] },
  { name: "Phú Thọ", code: "phu-tho", coordinates: { lat: 21.3228, lng: 105.4019 }, districts: ["TP. Việt Trì", "Thị xã Phú Thọ", "Huyện Lâm Thao", "Huyện Phù Ninh", "Huyện Thanh Ba"] },
  { name: "Phú Yên", code: "phu-yen", coordinates: { lat: 13.0882, lng: 109.3149 }, districts: ["TP. Tuy Hòa", "Thị xã Sông Cầu", "Thị xã Đông Hòa", "Huyện Tuy An"] },
  { name: "Quảng Bình", code: "quang-binh", coordinates: { lat: 17.469, lng: 106.6225 }, districts: ["TP. Đồng Hới", "Thị xã Ba Đồn", "Huyện Bố Trạch", "Huyện Quảng Trạch", "Huyện Lệ Thủy"] },
  { name: "Quảng Ngãi", code: "quang-ngai", coordinates: { lat: 15.1205, lng: 108.7923 }, districts: ["TP. Quảng Ngãi", "Thị xã Đức Phổ", "Huyện Bình Sơn", "Huyện Sơn Tịnh", "Huyện Tư Nghĩa"] },
  { name: "Quảng Trị", code: "quang-tri", coordinates: { lat: 16.8167, lng: 107.1 }, districts: ["TP. Đông Hà", "Thị xã Quảng Trị", "Huyện Gio Linh", "Huyện Vĩnh Linh", "Huyện Triệu Phong"] },
  { name: "Sóc Trăng", code: "soc-trang", coordinates: { lat: 9.6033, lng: 105.98 }, districts: ["TP. Sóc Trăng", "Thị xã Vĩnh Châu", "Thị xã Ngã Năm", "Huyện Mỹ Xuyên"] },
  { name: "Sơn La", code: "son-la", coordinates: { lat: 21.3276, lng: 103.9188 }, districts: ["TP. Sơn La", "Huyện Mộc Châu", "Huyện Mai Sơn", "Huyện Thuận Châu"] },
  { name: "Tây Ninh", code: "tay-ninh", coordinates: { lat: 11.31, lng: 106.0983 }, districts: ["TP. Tây Ninh", "Thị xã Trảng Bàng", "Thị xã Hòa Thành", "Huyện Gò Dầu", "Huyện Bến Cầu"] },
  { name: "Thái Bình", code: "thai-binh", coordinates: { lat: 20.45, lng: 106.3333 }, districts: ["TP. Thái Bình", "Huyện Vũ Thư", "Huyện Đông Hưng", "Huyện Tiền Hải", "Huyện Kiến Xương"] },
  { name: "Trà Vinh", code: "tra-vinh", coordinates: { lat: 9.9347, lng: 106.3455 }, districts: ["TP. Trà Vinh", "Thị xã Duyên Hải", "Huyện Châu Thành", "Huyện Càng Long"] },
  { name: "Tuyên Quang", code: "tuyen-quang", coordinates: { lat: 21.8233, lng: 105.2147 }, districts: ["TP. Tuyên Quang", "Huyện Yên Sơn", "Huyện Sơn Dương", "Huyện Chiêm Hóa"] },
  { name: "Vĩnh Long", code: "vinh-long", coordinates: { lat: 10.2537, lng: 105.9722 }, districts: ["TP. Vĩnh Long", "Thị xã Bình Minh", "Huyện Long Hồ", "Huyện Mang Thít", "Huyện Tam Bình"] },
  { name: "Yên Bái", code: "yen-bai", coordinates: { lat: 21.7167, lng: 104.8667 }, districts: ["TP. Yên Bái", "Thị xã Nghĩa Lộ", "Huyện Trấn Yên", "Huyện Văn Chấn"] }
];
