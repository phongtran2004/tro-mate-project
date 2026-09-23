/**
 * Tiện ích tính toán không gian và địa lý (Spatial & Geolocation Utilities)
 * Chuẩn thuật toán Haversine đo cự ly hình cầu và sinh đa giác GeoJSON cho MapLibre GL
 */

export interface LandmarkPoint {
  id: string;
  name: string;
  shortName: string;
  category: "UNIVERSITY" | "TECH_PARK" | "LANDMARK";
  province: "TP. Hồ Chí Minh" | "Hà Nội" | "Đà Nẵng";
  coordinates: {
    lat: number;
    lng: number;
  };
}

/**
 * Danh bạ các trường Đại học lớn và Trung tâm việc làm trọng điểm
 */
export const POPULAR_LANDMARKS: LandmarkPoint[] = [
  // TP. HỒ CHÍ MINH
  {
    id: "hcm-bk-cs1",
    name: "ĐH Bách Khoa TP.HCM (Cơ sở 1)",
    shortName: "Bách Khoa Q.10",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7725, lng: 106.6577 },
  },
  {
    id: "hcm-dhqg",
    name: "Khu Đô thị ĐHQG TP.HCM (Làng Đại Học)",
    shortName: "Làng ĐH Thủ Đức",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.8753, lng: 106.8007 },
  },
  {
    id: "hcm-ueh",
    name: "ĐH Kinh Tế TP.HCM (UEH - Cơ sở A)",
    shortName: "UEH Quận 3",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7828, lng: 106.6958 },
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
    id: "hcm-y-duoc",
    name: "ĐH Y Dược TP.HCM",
    shortName: "Y Dược Q.5",
    category: "UNIVERSITY",
    province: "TP. Hồ Chí Minh",
    coordinates: { lat: 10.7554, lng: 106.661 },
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

  // HÀ NỘI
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
    name: "ĐH Kinh Tế Quốc Dân (NEU)",
    shortName: "NEU Giải Phóng",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 20.9995, lng: 105.8427 },
  },
  {
    id: "hn-ftu",
    name: "ĐH Ngoại Thương Hà Nội (FTU)",
    shortName: "Ngoại Thương Chùa Láng",
    category: "UNIVERSITY",
    province: "Hà Nội",
    coordinates: { lat: 21.0232, lng: 105.8038 },
  },
];

/**
 * Thuật toán Haversine: Tính khoảng cách đường chim bay giữa hai tọa độ địa lý
 * Độ chính xác tính theo bán kính Trái Đất (R = 6371 km)
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 9999;
  const R = 6371; // Bán kính Trái Đất (km)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10; // Làm tròn 1 chữ số thập phân
}

/**
 * Định dạng khoảng cách hiển thị thân thiện (VD: 850m hoặc 2.3km)
 */
export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

/**
 * Sinh đa giác GeoJSON hình tròn (Polygon) với số đỉnh chỉ định (mặc định 64 đỉnh)
 * Dùng để vẽ vùng bán kính phát sáng bao quanh trường học trên MapLibre GL
 */
export function createGeoJsonCircle(
  centerLat: number,
  centerLng: number,
  radiusKm: number,
  points = 64
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const kmToDegreeLat = 1 / 110.574;
  const kmToDegreeLng = 1 / (111.32 * Math.cos((centerLat * Math.PI) / 180));

  for (let i = 0; i <= points; i++) {
    const angle = (i * 2 * Math.PI) / points;
    const dx = radiusKm * Math.cos(angle);
    const dy = radiusKm * Math.sin(angle);
    const lng = centerLng + dx * kmToDegreeLng;
    const lat = centerLat + dy * kmToDegreeLat;
    coords.push([lng, lat]);
  }

  return {
    type: "Feature",
    properties: {
      radiusKm,
    },
    geometry: {
      type: "Polygon",
      coordinates: [coords],
    },
  };
}

/**
 * Tọa độ trung tâm các Quận/Huyện phổ biến (dùng làm fallback chính xác khi phòng trọ chưa có GPS tọa độ)
 */
export const DISTRICT_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  // TP. HỒ CHÍ MINH
  "quận 1": { lat: 10.7756, lng: 106.7004 },
  "quận 3": { lat: 10.7844, lng: 106.6844 },
  "quận 4": { lat: 10.7578, lng: 106.7013 },
  "quận 5": { lat: 10.7554, lng: 106.6661 },
  "quận 6": { lat: 10.7481, lng: 106.6352 },
  "quận 7": { lat: 10.734, lng: 106.7218 },
  "quận 8": { lat: 10.7241, lng: 106.6286 },
  "quận 10": { lat: 10.7726, lng: 106.6677 },
  "quận 11": { lat: 10.7629, lng: 106.6503 },
  "quận 12": { lat: 10.8672, lng: 106.6413 },
  "bình thạnh": { lat: 10.8106, lng: 106.7091 },
  "quận bình thạnh": { lat: 10.8106, lng: 106.7091 },
  "gò vấp": { lat: 10.8387, lng: 106.6653 },
  "quận gò vấp": { lat: 10.8387, lng: 106.6653 },
  "phú nhuận": { lat: 10.7992, lng: 106.6803 },
  "quận phú nhuận": { lat: 10.7992, lng: 106.6803 },
  "tân bình": { lat: 10.8015, lng: 106.6558 },
  "quận tân bình": { lat: 10.8015, lng: 106.6558 },
  "tân phú": { lat: 10.7901, lng: 106.628 },
  "quận tân phú": { lat: 10.7901, lng: 106.628 },
  "bình tân": { lat: 10.7653, lng: 106.6039 },
  "quận bình tân": { lat: 10.7653, lng: 106.6039 },
  "thủ đức": { lat: 10.8494, lng: 106.7537 },
  "thành phố thủ đức": { lat: 10.8494, lng: 106.7537 },
  "tp. thủ đức": { lat: 10.8494, lng: 106.7537 },

  // HÀ NỘI
  "cầu giấy": { lat: 21.0333, lng: 105.7833 },
  "quận cầu giấy": { lat: 21.0333, lng: 105.7833 },
  "đống đa": { lat: 21.0181, lng: 105.8286 },
  "quận đống đa": { lat: 21.0181, lng: 105.8286 },
  "thanh xuân": { lat: 20.998, lng: 105.8125 },
  "quận thanh xuân": { lat: 20.998, lng: 105.8125 },
  "hai bà trưng": { lat: 21.0068, lng: 105.8524 },
  "quận hai bà trưng": { lat: 21.0068, lng: 105.8524 },
  "ba đình": { lat: 21.0341, lng: 105.8244 },
  "quận ba đình": { lat: 21.0341, lng: 105.8244 },
  "hoàn kiếm": { lat: 21.0285, lng: 105.8542 },
  "quận hoàn kiếm": { lat: 21.0285, lng: 105.8542 },
  "nam từ liêm": { lat: 21.0152, lng: 105.7649 },
  "quận nam từ liêm": { lat: 21.0152, lng: 105.7649 },
  "bắc từ liêm": { lat: 21.0717, lng: 105.7562 },
  "quận bắc từ liêm": { lat: 21.0717, lng: 105.7562 },
  "hà đông": { lat: 20.972, lng: 105.777 },
  "quận hà đông": { lat: 20.972, lng: 105.777 },
  "hoàng mai": { lat: 20.9754, lng: 105.8453 },
  "quận hoàng mai": { lat: 20.9754, lng: 105.8453 },
  "tây hồ": { lat: 21.0706, lng: 105.8197 },
  "quận tây hồ": { lat: 21.0706, lng: 105.8197 },

  // CẦN THƠ
  "ninh kiều": { lat: 10.0333, lng: 105.7833 },
  "quận ninh kiều": { lat: 10.0333, lng: 105.7833 },
  "cái răng": { lat: 10.0016, lng: 105.7532 },
  "quận cái răng": { lat: 10.0016, lng: 105.7532 },

  // ĐÀ NẴNG
  "hải châu": { lat: 16.0544, lng: 108.2208 },
  "quận hải châu": { lat: 16.0544, lng: 108.2208 },
  "thanh khê": { lat: 16.0667, lng: 108.1833 },
  "quận thanh khê": { lat: 16.0667, lng: 108.1833 },
  "ngũ hành sơn": { lat: 16.0333, lng: 108.25 },
  "quận ngũ hành sơn": { lat: 16.0333, lng: 108.25 },

  // BÌNH DƯƠNG / ĐỒNG NAI
  "dĩ an": { lat: 10.9067, lng: 106.772 },
  "thành phố dĩ an": { lat: 10.9067, lng: 106.772 },
  "thuận an": { lat: 10.9256, lng: 106.6978 },
  "thủ dầu một": { lat: 10.9804, lng: 106.6519 },
  "biên hòa": { lat: 10.9574, lng: 106.8427 },
};

export const PROVINCE_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  "tp. hồ chí minh": { lat: 10.7769, lng: 106.7009 },
  "thành phố hồ chí minh": { lat: 10.7769, lng: 106.7009 },
  "hồ chí minh": { lat: 10.7769, lng: 106.7009 },
  "hà nội": { lat: 21.0285, lng: 105.8542 },
  "đà nẵng": { lat: 16.0544, lng: 108.2208 },
  "cần thơ": { lat: 10.0333, lng: 105.7833 },
  "bình dương": { lat: 10.9804, lng: 106.6519 },
  "đồng nai": { lat: 10.9574, lng: 106.8427 },
};

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Tự động phân giải tọa độ phòng trọ:
 * Áp dụng độ trôi phân tán nhẹ (deterministic micro-jitter 200m - 600m) theo mã tin đăng (seed)
 * Ngăn chặn triệt để các phòng cùng quận/tòa nhà bị đè chính xác lên nhau gây rối mắt
 */
export function resolveCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
  district?: string,
  province?: string,
  seed = ""
): { lat: number; lng: number } {
  const numLat = Number(lat);
  const numLng = Number(lng);

  // Nếu tọa độ thực tế đã có và hợp lệ trong phạm vi địa lý Việt Nam (lat 8-24, lng 102-110)
  // Giữ nguyên 100% tọa độ chính xác tuyệt đối từ GPS của bài đăng
  if (
    !isNaN(numLat) &&
    !isNaN(numLng) &&
    numLat >= 8 &&
    numLat <= 24 &&
    numLng >= 102 &&
    numLng <= 110
  ) {
    return {
      lat: Math.round(numLat * 100000) / 100000,
      lng: Math.round(numLng * 100000) / 100000,
    };
  }

  // Fallback: Khi bài đăng chưa có GPS chính xác, dùng centroid Quận/Huyện hoặc Tỉnh/TP
  // Kèm độ trôi phân tán nhẹ (deterministic micro-jitter 200m - 600m) dựa trên ID bài đăng
  // Giúp các phòng cùng quận không bị chồng đè chính xác lên một điểm
  const dKey = district?.toLowerCase().trim() || "";
  const pKey = province?.toLowerCase().trim() || "";

  const base =
    DISTRICT_CENTROIDS[dKey] || PROVINCE_CENTROIDS[pKey] || { lat: 10.7769, lng: 106.7009 };

  const hash = simpleHash(seed || `${dKey}-${pKey}`);
  const angle = ((hash % 360) * Math.PI) / 180;
  // Bán kính phân tán: 0.002 đến 0.006 độ (~200m - 600m)
  const radius = 0.002 + ((hash % 100) / 100) * 0.004;

  const latOffset = Math.sin(angle) * radius;
  const lngOffset = Math.cos(angle) * radius;

  return {
    lat: Math.round((base.lat + latOffset) * 10000) / 10000,
    lng: Math.round((base.lng + lngOffset) * 10000) / 10000,
  };
}

/**
 * Giới hạn khung nhìn bao quát Việt Nam và vùng lân cận Đông Nam Á (chuẩn Batdongsan Hình 1)
 * Đảm bảo người dùng có thể zoom xa để xem trọn vẹn dải đất chữ S và biển đảo
 */
export const VIETNAM_BOUNDS: [[number, number], [number, number]] = [
  [88.0, 0.0],   // Tây Nam: Vịnh Bengal, Malaysia, Indonesia
  [128.0, 30.0], // Đông Bắc: Biển Đông (Hoàng Sa, Trường Sa), Đài Loan, Nam Trung Quốc
];

import vietnamBoundaryData from "./vietnam-boundary.json";

/**
 * Đa giác ranh giới Quốc gia Việt Nam (Natural Earth 50m ADM0 - 613 điểm tọa độ chuẩn xác WGS84)
 * Bao quát toàn bộ đất liền hình chữ S mượt mà cùng các đảo lớn (Phú Quốc, Côn Đảo, Cát Bà,...)
 * Chuẩn phong cách và hình dáng thực tế 100% như Batdongsan.com.vn
 */
export const VIETNAM_BOUNDARY_GEOJSON = vietnamBoundaryData as unknown as GeoJSON.FeatureCollection<GeoJSON.MultiPolygon>;



