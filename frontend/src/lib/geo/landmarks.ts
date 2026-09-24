/**
 * Danh bạ Master Data: Các trường Đại học & Điểm nút trọng điểm tại Việt Nam
 * Tọa độ vệ tinh chính xác phục vụ tìm kiếm bán kính (1km, 2km, 3km, 5km) trên MapLibre GL
 */

export interface LandmarkPoint {
  id: string;
  name: string;
  shortName: string;
  category: "UNIVERSITY" | "TECH_PARK" | "LANDMARK";
  province: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export function getLandmarkProvinceShort(province: string): string {
  if (province.includes("Hồ Chí Minh")) return "TP.HCM";
  if (province.includes("Hà Nội")) return "HN";
  if (province.includes("Đà Nẵng")) return "ĐN";
  if (province.includes("Cần Thơ")) return "CT";
  if (province.includes("Bình Dương")) return "BD";
  if (province.includes("Đồng Nai")) return "ĐNai";
  if (province.includes("Huế")) return "Huế";
  return province;
}

export const POPULAR_LANDMARKS: LandmarkPoint[] = [
  // ═══════════════════════════════════════════════════════════
  // 1. TP. HỒ CHÍ MINH (23 Điểm nút đại học & công nghệ lớn)
  // ═══════════════════════════════════════════════════════════
  {
    id: "hcm-bk-cs1",
    name: "ĐH Bách Khoa TP.HCM (Cơ sở 1 - Q.10)",
    shortName: "Bách Khoa Q.10",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7725, lng: 106.6577 },
  },
  {
    id: "hcm-dhqg",
    name: "Khu Đô thị ĐHQG TP.HCM (Làng Đại Học Thủ Đức)",
    shortName: "Làng ĐH Thủ Đức",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8753, lng: 106.8007 },
  },
  {
    id: "hcm-khtn",
    name: "ĐH Khoa học Tự nhiên TP.HCM (Q.5)",
    shortName: "KHTN Quận 5",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7628, lng: 106.6825 },
  },
  {
    id: "hcm-khxhnv",
    name: "ĐH Khoa học Xã hội & Nhân văn TP.HCM (Q.1)",
    shortName: "KHXH&NV Q.1",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7865, lng: 106.7025 },
  },
  {
    id: "hcm-ueh-a",
    name: "ĐH Kinh Tế TP.HCM (UEH - Cơ sở A Q.3)",
    shortName: "UEH Quận 3",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7828, lng: 106.6958 },
  },
  {
    id: "hcm-ueh-b",
    name: "ĐH Kinh Tế TP.HCM (UEH - Cơ sở B Q.10)",
    shortName: "UEH Quận 10",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7675, lng: 106.6668 },
  },
  {
    id: "hcm-spkt",
    name: "ĐH Sư Phạm Kỹ Thuật TP.HCM (HCMUTE)",
    shortName: "SPKT Thủ Đức",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8512, lng: 106.772 },
  },
  {
    id: "hcm-iuh",
    name: "ĐH Công Nghiệp TP.HCM (IUH)",
    shortName: "IUH Gò Vấp",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8222, lng: 106.6874 },
  },
  {
    id: "hcm-hutech",
    name: "ĐH Công Nghệ TP.HCM (HUTECH - Điện Biên Phủ)",
    shortName: "HUTECH Bình Thạnh",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8015, lng: 106.7142 },
  },
  {
    id: "hcm-tdtu",
    name: "ĐH Tôn Đức Thắng (TDTU - Tân Phong, Q.7)",
    shortName: "Tôn Đức Thắng Q.7",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7327, lng: 106.6993 },
  },
  {
    id: "hcm-vanlang",
    name: "ĐH Văn Lang (Cơ sở chính - Đặng Thùy Trâm)",
    shortName: "Văn Lang Bình Thạnh",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8275, lng: 106.7012 },
  },
  {
    id: "hcm-y-duoc",
    name: "ĐH Y Dược TP.HCM (Hồng Bàng, Q.5)",
    shortName: "Y Dược Q.5",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7554, lng: 106.661 },
  },
  {
    id: "hcm-supham",
    name: "ĐH Sư Phạm TP.HCM (An Dương Vương, Q.5)",
    shortName: "Sư Phạm Q.5",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7597, lng: 106.6789 },
  },
  {
    id: "hcm-saigon",
    name: "ĐH Sài Gòn (An Dương Vương, Q.5)",
    shortName: "ĐH Sài Gòn Q.5",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7592, lng: 106.6828 },
  },
  {
    id: "hcm-uth",
    name: "ĐH Giao Thông Vận Tải TP.HCM (UTH Bình Thạnh)",
    shortName: "GTVT Bình Thạnh",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8035, lng: 106.7165 },
  },
  {
    id: "hcm-huit",
    name: "ĐH Công Thương TP.HCM (HUIT Tân Phú)",
    shortName: "HUIT Tân Phú",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8078, lng: 106.6292 },
  },
  {
    id: "hcm-uel",
    name: "ĐH Kinh Tế - Luật (UEL Thủ Đức)",
    shortName: "UEL Thủ Đức",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.871, lng: 106.7785 },
  },
  {
    id: "hcm-uit",
    name: "ĐH Công Nghệ Thông Tin (UIT - ĐHQG Thủ Đức)",
    shortName: "UIT ĐHQG",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8702, lng: 106.8031 },
  },
  {
    id: "hcm-ufm",
    name: "ĐH Tài Chính - Marketing (UFM Quận 7)",
    shortName: "UFM Quận 7",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7495, lng: 106.7188 },
  },
  {
    id: "hcm-fpt",
    name: "Đại học FPT TP.HCM (Khu CNC)",
    shortName: "FPT Quận 9",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8415, lng: 106.8099 },
  },
  {
    id: "hcm-kcnc",
    name: "Khu Công Nghệ Cao TP.HCM (SHTP)",
    shortName: "Khu CNC Thủ Đức",
    category: "TECH_PARK",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8546, lng: 106.7937 },
  },

  // ═══════════════════════════════════════════════════════════
  // 2. HÀ NỘI (14 Trường đại học trọng điểm)
  // ═══════════════════════════════════════════════════════════
  {
    id: "hn-hust",
    name: "ĐH Bách Khoa Hà Nội (HUST)",
    shortName: "Bách Khoa HN",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0044, lng: 105.8433 },
  },
  {
    id: "hn-vnu",
    name: "ĐH Quốc Gia Hà Nội (Cầu Giấy)",
    shortName: "ĐHQG Cầu Giấy",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0381, lng: 105.7826 },
  },
  {
    id: "hn-neu",
    name: "ĐH Kinh Tế Quốc Dân (NEU - Giải Phóng)",
    shortName: "NEU Giải Phóng",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 20.9995, lng: 105.8427 },
  },
  {
    id: "hn-ftu",
    name: "ĐH Ngoại Thương Hà Nội (FTU - Chùa Láng)",
    shortName: "Ngoại Thương HN",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0232, lng: 105.8038 },
  },
  {
    id: "hn-tmu",
    name: "ĐH Thương Mại (TMU - Cầu Giấy)",
    shortName: "ĐH Thương Mại",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0368, lng: 105.7745 },
  },
  {
    id: "hn-haui",
    name: "ĐH Công Nghiệp Hà Nội (HaUI - Bắc Từ Liêm)",
    shortName: "Công Nghiệp HN",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0537, lng: 105.7351 },
  },
  {
    id: "hn-huce",
    name: "ĐH Xây Dựng Hà Nội (HUCE - Giải Phóng)",
    shortName: "Xây Dựng HN",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0035, lng: 105.8412 },
  },
  {
    id: "hn-tlu",
    name: "ĐH Thủy Lợi (TLU - Tây Sơn, Đống Đa)",
    shortName: "Thủy Lợi Đống Đa",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0075, lng: 105.8245 },
  },
  {
    id: "hn-ptit",
    name: "Học viện Bưu Chính Viễn Thông (PTIT Hà Đông)",
    shortName: "HV Bưu Chính PTIT",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 20.9805, lng: 105.7875 },
  },
  {
    id: "hn-ba",
    name: "Học viện Ngân Hàng (Chùa Bộc, Đống Đa)",
    shortName: "HV Ngân Hàng",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.009, lng: 105.829 },
  },
  {
    id: "hn-hnue",
    name: "ĐH Sư Phạm Hà Nội (HNUE Cầu Giấy)",
    shortName: "Sư Phạm HN",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0375, lng: 105.785 },
  },
  {
    id: "hn-utc",
    name: "ĐH Giao Thông Vận Tải Hà Nội (UTC Đống Đa)",
    shortName: "GTVT Hà Nội",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0285, lng: 105.8015 },
  },
  {
    id: "hn-hmu",
    name: "ĐH Y Hà Nội (Tôn Thất Tùng, Đống Đa)",
    shortName: "ĐH Y Hà Nội",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.003, lng: 105.8315 },
  },
  {
    id: "hn-vnua",
    name: "Học viện Nông Nghiệp Việt Nam (VNUA Gia Lâm)",
    shortName: "HV Nông Nghiệp",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0055, lng: 105.9325 },
  },

  // ═══════════════════════════════════════════════════════════
  // 3. ĐÀ NẴNG (7 Trường đại học trọng điểm miền Trung)
  // ═══════════════════════════════════════════════════════════
  {
    id: "dn-dut",
    name: "ĐH Bách Khoa - ĐH Đà Nẵng (DUT Liên Chiểu)",
    shortName: "Bách Khoa ĐN",
    category: "UNIVERSITY",
    province: "Đà Nẵng",
    coordinates: { lat: 16.0745, lng: 108.1495 },
  },
  {
    id: "dn-due",
    name: "ĐH Kinh Tế - ĐH Đà Nẵng (DUE Ngũ Hành Sơn)",
    shortName: "Kinh Tế ĐN",
    category: "UNIVERSITY",
    province: "Đà Nẵng",
    coordinates: { lat: 16.0505, lng: 108.2435 },
  },
  {
    id: "dn-ued",
    name: "ĐH Sư Phạm - ĐH Đà Nẵng (UED Liên Chiểu)",
    shortName: "Sư Phạm ĐN",
    category: "UNIVERSITY",
    province: "Đà Nẵng",
    coordinates: { lat: 16.0615, lng: 108.1585 },
  },
  {
    id: "dn-ufl",
    name: "ĐH Ngoại Ngữ - ĐH Đà Nẵng (UFL Cẩm Lệ)",
    shortName: "Ngoại Ngữ ĐN",
    category: "UNIVERSITY",
    province: "Đà Nẵng",
    coordinates: { lat: 16.0335, lng: 108.2125 },
  },
  {
    id: "dn-ute",
    name: "ĐH Sư Phạm Kỹ Thuật Đà Nẵng (Hải Châu)",
    shortName: "SPKT Đà Nẵng",
    category: "UNIVERSITY",
    province: "Đà Nẵng",
    coordinates: { lat: 16.0775, lng: 108.2145 },
  },
  {
    id: "dn-duytan",
    name: "Đại học Duy Tân (Cơ sở Hòa Khánh Nam, Liên Chiểu)",
    shortName: "ĐH Duy Tân",
    category: "UNIVERSITY",
    province: "Đà Nẵng",
    coordinates: { lat: 16.0605, lng: 108.1625 },
  },
  {
    id: "dn-fpt",
    name: "ĐH FPT Đà Nẵng (Khu FPT City, Ngũ Hành Sơn)",
    shortName: "FPT Đà Nẵng",
    category: "UNIVERSITY",
    province: "Đà Nẵng",
    coordinates: { lat: 15.9695, lng: 108.2615 },
  },

  // ═══════════════════════════════════════════════════════════
  // 4. CẦN THƠ (5 Trường đại học trọng điểm miền Tây)
  // ═══════════════════════════════════════════════════════════
  {
    id: "ct-ctu",
    name: "ĐH Cần Thơ (Khu II - Đường 3/2, Ninh Kiều)",
    shortName: "ĐH Cần Thơ Khu II",
    category: "UNIVERSITY",
    province: "Cần Thơ",
    coordinates: { lat: 10.0305, lng: 105.7695 },
  },
  {
    id: "ct-ctump",
    name: "ĐH Y Dược Cần Thơ (Nguyễn Văn Cừ, Ninh Kiều)",
    shortName: "Y Dược Cần Thơ",
    category: "UNIVERSITY",
    province: "Cần Thơ",
    coordinates: { lat: 10.0465, lng: 105.7595 },
  },
  {
    id: "ct-ctut",
    name: "ĐH Kỹ Thuật - Công Nghệ Cần Thơ (Ninh Kiều)",
    shortName: "Kỹ Thuật Cần Thơ",
    category: "UNIVERSITY",
    province: "Cần Thơ",
    coordinates: { lat: 10.0485, lng: 105.7725 },
  },
  {
    id: "ct-fpt",
    name: "ĐH FPT Cần Thơ (Nguyễn Văn Cừ nối dài, Ninh Kiều)",
    shortName: "FPT Cần Thơ",
    category: "UNIVERSITY",
    province: "Cần Thơ",
    coordinates: { lat: 10.0275, lng: 105.7315 },
  },
  {
    id: "ct-dnc",
    name: "ĐH Nam Cần Thơ (DNC - Cái Răng)",
    shortName: "ĐH Nam Cần Thơ",
    category: "UNIVERSITY",
    province: "Cần Thơ",
    coordinates: { lat: 10.0035, lng: 105.7485 },
  },

  // ═══════════════════════════════════════════════════════════
  // 5. BÌNH DƯƠNG (5 Trường đại học trung tâm công nghiệp)
  // ═══════════════════════════════════════════════════════════
  {
    id: "bd-tdmu",
    name: "ĐH Thủ Dầu Một (TDMU - TP. Thủ Dầu Một)",
    shortName: "ĐH Thủ Dầu Một",
    category: "UNIVERSITY",
    province: "Bình Dương",
    coordinates: { lat: 10.9805, lng: 106.6745 },
  },
  {
    id: "bd-eiu",
    name: "ĐH Quốc Tế Miền Đông (EIU - TP. Mới)",
    shortName: "ĐH QT Miền Đông",
    category: "UNIVERSITY",
    province: "Bình Dương",
    coordinates: { lat: 11.0535, lng: 106.6665 },
  },
  {
    id: "bd-bdu",
    name: "ĐH Bình Dương (BDU - TP. Thủ Dầu Một)",
    shortName: "ĐH Bình Dương",
    category: "UNIVERSITY",
    province: "Bình Dương",
    coordinates: { lat: 10.9935, lng: 106.6715 },
  },
  {
    id: "bd-betu",
    name: "ĐH Kinh Tế - Kỹ Thuật Bình Dương (TP. Thuận An)",
    shortName: "KT-KT Bình Dương",
    category: "UNIVERSITY",
    province: "Bình Dương",
    coordinates: { lat: 10.9255, lng: 106.6985 },
  },
  {
    id: "bd-vgu",
    name: "ĐH Việt Đức (VGU - Bến Cát)",
    shortName: "ĐH Việt Đức",
    category: "UNIVERSITY",
    province: "Bình Dương",
    coordinates: { lat: 11.1115, lng: 106.6125 },
  },

  // ═══════════════════════════════════════════════════════════
  // 6. THỪA THIÊN HUẾ (Đại học Huế & các trường thành viên)
  // ═══════════════════════════════════════════════════════════
  {
    id: "hue-y-duoc",
    name: "ĐH Y Dược - Đại học Huế (Ngô Quyền, TP. Huế)",
    shortName: "Y Dược Huế",
    category: "UNIVERSITY",
    province: "Thừa Thiên Huế",
    coordinates: { lat: 16.4585, lng: 107.5845 },
  },
  {
    id: "hue-kinh-te",
    name: "ĐH Kinh Tế - Đại học Huế (Hồ Đắc Di, TP. Huế)",
    shortName: "Kinh Tế Huế",
    category: "UNIVERSITY",
    province: "Thừa Thiên Huế",
    coordinates: { lat: 16.4475, lng: 107.5985 },
  },
  {
    id: "hue-su-pham",
    name: "ĐH Sư Phạm - Đại học Huế (Lê Lợi, TP. Huế)",
    shortName: "Sư Phạm Huế",
    category: "UNIVERSITY",
    province: "Thừa Thiên Huế",
    coordinates: { lat: 16.4675, lng: 107.5895 },
  },
  {
    id: "hue-khoa-hoc",
    name: "ĐH Khoa Học - Đại học Huế (Nguyễn Huệ, TP. Huế)",
    shortName: "Khoa Học Huế",
    category: "UNIVERSITY",
    province: "Thừa Thiên Huế",
    coordinates: { lat: 16.4615, lng: 107.5915 },
  },

  // ═══════════════════════════════════════════════════════════
  // 7. KHÁNH HÒA (Nha Trang)
  // ═══════════════════════════════════════════════════════════
  {
    id: "kh-ntu",
    name: "Đại học Nha Trang (NTU - Nguyễn Đình Chiểu)",
    shortName: "ĐH Nha Trang",
    category: "UNIVERSITY",
    province: "Khánh Hòa",
    coordinates: { lat: 12.2685, lng: 109.2015 },
  },
  {
    id: "kh-khanhhoa",
    name: "Đại học Khánh Hòa (Trần Phú, TP. Nha Trang)",
    shortName: "ĐH Khánh Hòa",
    category: "UNIVERSITY",
    province: "Khánh Hòa",
    coordinates: { lat: 12.2415, lng: 109.1965 },
  },

  // ═══════════════════════════════════════════════════════════
  // 8. HẢI PHÒNG
  // ═══════════════════════════════════════════════════════════
  {
    id: "hp-vmu",
    name: "ĐH Hàng Hải Việt Nam (VMU - Lạch Tray, Ngô Quyền)",
    shortName: "ĐH Hàng Hải VMU",
    category: "UNIVERSITY",
    province: "Hải Phòng",
    coordinates: { lat: 20.8385, lng: 106.6975 },
  },
  {
    id: "hp-hpmu",
    name: "ĐH Y Dược Hải Phòng (Nguyễn Bỉnh Khiêm, Ngô Quyền)",
    shortName: "Y Dược Hải Phòng",
    category: "UNIVERSITY",
    province: "Hải Phòng",
    coordinates: { lat: 20.8445, lng: 106.7025 },
  },

  // ═══════════════════════════════════════════════════════════
  // 9. THÁI NGUYÊN (Đại học Thái Nguyên)
  // ═══════════════════════════════════════════════════════════
  {
    id: "tn-tnu",
    name: "ĐH Thái Nguyên (Trung tâm điều hành - TP. Thái Nguyên)",
    shortName: "ĐH Thái Nguyên",
    category: "UNIVERSITY",
    province: "Thái Nguyên",
    coordinates: { lat: 21.5865, lng: 105.8175 },
  },
  {
    id: "tn-tnmc",
    name: "ĐH Y Dược - ĐH Thái Nguyên (Quang Trung)",
    shortName: "Y Dược Thái Nguyên",
    category: "UNIVERSITY",
    province: "Thái Nguyên",
    coordinates: { lat: 21.5915, lng: 105.8285 },
  },

  // ═══════════════════════════════════════════════════════════
  // 10. LÂM ĐỒNG (Đà Lạt)
  // ═══════════════════════════════════════════════════════════
  {
    id: "ld-dlu",
    name: "Đại học Đà Lạt (Phù Đổng Thiên Vương, TP. Đà Lạt)",
    shortName: "ĐH Đà Lạt",
    category: "UNIVERSITY",
    province: "Lâm Đồng",
    coordinates: { lat: 11.9565, lng: 108.4445 },
  },

  // ═══════════════════════════════════════════════════════════
  // 11. NGHỆ AN (Vinh) & HÀ TĨNH
  // ═══════════════════════════════════════════════════════════
  {
    id: "na-vinhuni",
    name: "Đại học Vinh (Lê Duẩn, TP. Vinh)",
    shortName: "ĐH Vinh",
    category: "UNIVERSITY",
    province: "Nghệ An",
    coordinates: { lat: 18.6605, lng: 105.6945 },
  },
  {
    id: "ht-htu",
    name: "Đại học Hà Tĩnh (Đại Nài, TP. Hà Tĩnh)",
    shortName: "ĐH Hà Tĩnh",
    category: "UNIVERSITY",
    province: "Hà Tĩnh",
    coordinates: { lat: 18.3195, lng: 105.9085 },
  },

  // ═══════════════════════════════════════════════════════════
  // 12. ĐỒNG NAI
  // ═══════════════════════════════════════════════════════════
  {
    id: "dni-lachong",
    name: "Đại học Lạc Hồng (LHU - Bửu Long, TP. Biên Hòa)",
    shortName: "ĐH Lạc Hồng",
    category: "UNIVERSITY",
    province: "Đồng Nai",
    coordinates: { lat: 10.9635, lng: 106.8045 },
  },
  {
    id: "dni-dnu",
    name: "Đại học Đồng Nai (Lê Quý Đôn, TP. Biên Hòa)",
    shortName: "ĐH Đồng Nai",
    category: "UNIVERSITY",
    province: "Đồng Nai",
    coordinates: { lat: 10.9575, lng: 106.8485 },
  },

  // ═══════════════════════════════════════════════════════════
  // 13. BÌNH ĐỊNH (Quy Nhơn)
  // ═══════════════════════════════════════════════════════════
  {
    id: "bd-qnu",
    name: "Đại học Quy Nhơn (An Dương Vương, TP. Quy Nhơn)",
    shortName: "ĐH Quy Nhơn",
    category: "UNIVERSITY",
    province: "Bình Định",
    coordinates: { lat: 13.7595, lng: 109.2185 },
  },

  // ═══════════════════════════════════════════════════════════
  // 14. AN GIANG & TIỀN GIANG
  // ═══════════════════════════════════════════════════════════
  {
    id: "ag-agu",
    name: "Đại học An Giang (ĐHQG TP.HCM - TP. Long Xuyên)",
    shortName: "ĐH An Giang",
    category: "UNIVERSITY",
    province: "An Giang",
    coordinates: { lat: 10.3725, lng: 105.4335 },
  },
  {
    id: "tg-tgu",
    name: "Đại học Tiền Giang (Ấp Bắc, TP. Mỹ Tho)",
    shortName: "ĐH Tiền Giang",
    category: "UNIVERSITY",
    province: "Tiền Giang",
    coordinates: { lat: 10.3645, lng: 106.3475 },
  },

  // ═══════════════════════════════════════════════════════════
  // 15. CÁC TỈNH THÀNH MỞ RỘNG (Trường ĐH & Trọng Điểm Công Nghiệp)
  // ═══════════════════════════════════════════════════════════
  {
    id: "bn-kinhbac",
    name: "Đại học Kinh Bắc (TP. Bắc Ninh)",
    shortName: "ĐH Kinh Bắc",
    category: "UNIVERSITY",
    province: "Bắc Ninh",
    coordinates: { lat: 21.1861, lng: 106.0763 },
  },
  {
    id: "qn-halong",
    name: "Đại học Hạ Long (TP. Hạ Long)",
    shortName: "ĐH Hạ Long",
    category: "UNIVERSITY",
    province: "Quảng Ninh",
    coordinates: { lat: 20.9505, lng: 107.0734 },
  },
  {
    id: "hd-y-te",
    name: "ĐH Kỹ Thuật Y Tế Hải Dương (TP. Hải Dương)",
    shortName: "Y Tế Hải Dương",
    category: "UNIVERSITY",
    province: "Hải Dương",
    coordinates: { lat: 20.9372, lng: 106.3145 },
  },
  {
    id: "hy-utehy",
    name: "ĐH Sư Phạm Kỹ Thuật Hưng Yên (Mỹ Hào / Khoái Châu)",
    shortName: "SPKT Hưng Yên",
    category: "UNIVERSITY",
    province: "Hưng Yên",
    coordinates: { lat: 20.9458, lng: 106.0682 },
  },
  {
    id: "vp-utt",
    name: "ĐH Công Nghệ GTVT (Cơ sở Vĩnh Phúc)",
    shortName: "GTVT Vĩnh Phúc",
    category: "UNIVERSITY",
    province: "Vĩnh Phúc",
    coordinates: { lat: 21.3093, lng: 105.5968 },
  },
  {
    id: "nd-uneti",
    name: "ĐH Kinh Tế Kỹ Thuật Công Nghiệp (UNETI Nam Định)",
    shortName: "UNETI Nam Định",
    category: "UNIVERSITY",
    province: "Nam Định",
    coordinates: { lat: 20.4345, lng: 106.1772 },
  },
  {
    id: "tb-tbump",
    name: "Đại học Y Dược Thái Bình (Lý Bôn, TP. Thái Bình)",
    shortName: "Y Dược Thái Bình",
    category: "UNIVERSITY",
    province: "Thái Bình",
    coordinates: { lat: 20.4464, lng: 106.3365 },
  },
  {
    id: "pt-hvu",
    name: "Đại học Hùng Vương (TP. Việt Trì)",
    shortName: "ĐH Hùng Vương",
    category: "UNIVERSITY",
    province: "Phú Thọ",
    coordinates: { lat: 21.3228, lng: 105.4019 },
  },
  {
    id: "th-hdu",
    name: "Đại học Hồng Đức (Quang Trung, TP. Thanh Hóa)",
    shortName: "ĐH Hồng Đức",
    category: "UNIVERSITY",
    province: "Thanh Hóa",
    coordinates: { lat: 19.8067, lng: 105.7852 },
  },
  {
    id: "dl-tnu",
    name: "Đại học Tây Nguyên (Lê Duẩn, Buôn Ma Thuột)",
    shortName: "ĐH Tây Nguyên",
    category: "UNIVERSITY",
    province: "Đắk Lắk",
    coordinates: { lat: 12.6675, lng: 108.0383 },
  },
  {
    id: "vt-bvu",
    name: "Đại học Bà Rịa - Vũng Tàu (BVU Vũng Tàu)",
    shortName: "ĐH BR-Vũng Tàu",
    category: "UNIVERSITY",
    province: "Bà Rịa - Vũng Tàu",
    coordinates: { lat: 10.3460, lng: 107.0843 },
  },
  {
    id: "vl-vlute",
    name: "ĐH Sư Phạm Kỹ Thuật Vĩnh Long (VLUTE Vĩnh Long)",
    shortName: "SPKT Vĩnh Long",
    category: "UNIVERSITY",
    province: "Vĩnh Long",
    coordinates: { lat: 10.2537, lng: 105.9722 },
  },
  {
    id: "tv-tvu",
    name: "Đại học Trà Vinh (TVU Trà Vinh)",
    shortName: "ĐH Trà Vinh",
    category: "UNIVERSITY",
    province: "Trà Vinh",
    coordinates: { lat: 9.9347, lng: 106.3456 },
  },
  {
    id: "kg-kgu",
    name: "Đại học Kiên Giang (Châu Thành / Rạch Giá)",
    shortName: "ĐH Kiên Giang",
    category: "UNIVERSITY",
    province: "Kiên Giang",
    coordinates: { lat: 10.0125, lng: 105.0809 },
  },
  {
    id: "dt-dthu",
    name: "Đại học Đồng Tháp (DThU Cao Lãnh)",
    shortName: "ĐH Đồng Tháp",
    category: "UNIVERSITY",
    province: "Đồng Tháp",
    coordinates: { lat: 10.4602, lng: 105.6328 },
  },
  {
    id: "bg-kcn",
    name: "Khu công nghiệp Quang Châu / Vân Trung (Bắc Giang)",
    shortName: "KCN Quang Châu",
    category: "TECH_PARK",
    province: "Bắc Giang",
    coordinates: { lat: 21.2731, lng: 106.1946 },
  },
];
