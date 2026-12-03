import type { RoomListing } from "@/types/listing";

/**
 * Bản đồ giá/m²: xếp mỗi phòng vào 3 bậc so với mặt bằng giá/m² của các phòng cùng quận đang hiển thị
 * (đủ ít nhất 3 phòng; không đủ thì so với cùng tỉnh, rồi toàn bộ). Ngưỡng ±10% giống mô hình định giá phía máy chủ.
 */
export type PriceTier = "CHEAP" | "FAIR" | "PRICEY";

export const PRICE_TIER_COLOR: Record<PriceTier, string> = {
  CHEAP: "#10b981",
  FAIR: "#94a3b8",
  PRICEY: "#f97316",
};

export const PRICE_TIER_LABEL: Record<PriceTier, string> = {
  CHEAP: "Rẻ hơn mặt bằng",
  FAIR: "Ngang mặt bằng",
  PRICEY: "Đắt hơn mặt bằng",
};

const MIN_GROUP = 3;
const BAND = 0.1;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function pricePerM2GeoJson(listings: RoomListing[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const rows = listings
    .map((listing) => {
      const ppm2 = listing.area > 0 && listing.price?.monthly > 0 ? listing.price.monthly / listing.area : NaN;
      const c = listing.location?.coordinates;
      return { listing, ppm2, lat: c?.lat, lng: c?.lng };
    })
    .filter((row) => Number.isFinite(row.ppm2) && Number.isFinite(row.lat) && Number.isFinite(row.lng));

  const groups = new Map<string, number[]>();
  const add = (key: string, value: number) => groups.set(key, [...(groups.get(key) ?? []), value]);
  for (const row of rows) {
    add(`d|${row.listing.location.province}|${row.listing.location.district}`, row.ppm2);
    add(`p|${row.listing.location.province}`, row.ppm2);
    add("all", row.ppm2);
  }
  const medianOf = (key: string) => {
    const values = groups.get(key);
    return values && values.length >= MIN_GROUP ? median(values) : undefined;
  };

  return {
    type: "FeatureCollection",
    features: rows.map(({ listing, ppm2, lat, lng }) => {
      const base =
        medianOf(`d|${listing.location.province}|${listing.location.district}`) ??
        medianOf(`p|${listing.location.province}`) ??
        medianOf("all") ??
        ppm2;
      const delta = ppm2 / base - 1;
      const tier: PriceTier = delta < -BAND ? "CHEAP" : delta > BAND ? "PRICEY" : "FAIR";
      return {
        type: "Feature",
        geometry: { type: "Point", coordinates: [lng as number, lat as number] },
        properties: { tier, color: PRICE_TIER_COLOR[tier], ppm2: Math.round(ppm2), deltaPct: Math.round(delta * 100) },
      };
    }),
  };
}

export type RegionLevel = "province" | "district";

/**
 * Gộp theo vùng cho mức phóng xa: mỗi tỉnh (so với cả nước) hoặc mỗi quận (so với tỉnh) là một điểm đặt tại tâm
 * các phòng của vùng đó, kèm giá/m² trung vị, mức chênh và số phòng. Vùng ít hơn 2 phòng thì bỏ qua.
 */
export function priceRegionsGeoJson(listings: RoomListing[], level: RegionLevel): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const rows = listings
    .map((listing) => {
      const ppm2 = listing.area > 0 && listing.price?.monthly > 0 ? listing.price.monthly / listing.area : NaN;
      const c = listing.location?.coordinates;
      return { listing, ppm2, lat: c?.lat, lng: c?.lng };
    })
    .filter((row) => Number.isFinite(row.ppm2) && Number.isFinite(row.lat) && Number.isFinite(row.lng));

  const parentKey = (row: (typeof rows)[number]) => (level === "province" ? "all" : row.listing.location.province);
  const ownKey = (row: (typeof rows)[number]) =>
    level === "province" ? row.listing.location.province : `${row.listing.location.province}|${row.listing.location.district}`;

  const parents = new Map<string, number[]>();
  const regions = new Map<string, typeof rows>();
  for (const row of rows) {
    parents.set(parentKey(row), [...(parents.get(parentKey(row)) ?? []), row.ppm2]);
    regions.set(ownKey(row), [...(regions.get(ownKey(row)) ?? []), row]);
  }

  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
  for (const members of regions.values()) {
    if (members.length < 2) continue;
    const first = members[0].listing.location;
    const regionMedian = median(members.map((m) => m.ppm2));
    const parentValues = parents.get(parentKey(members[0])) ?? [];
    const parentMedian = parentValues.length >= MIN_GROUP ? median(parentValues) : regionMedian;
    const delta = regionMedian / parentMedian - 1;
    const tier: PriceTier = delta < -BAND ? "CHEAP" : delta > BAND ? "PRICEY" : "FAIR";
    const lat = members.reduce((sum, m) => sum + (m.lat as number), 0) / members.length;
    const lng = members.reduce((sum, m) => sum + (m.lng as number), 0) / members.length;
    const name = level === "province" ? first.province : `${first.district}, ${first.province}`;
    const versus = level === "province" ? "cả nước" : first.province;
    const relation = tier === "FAIR" ? "ngang mặt bằng" : `${tier === "CHEAP" ? "rẻ hơn" : "đắt hơn"} ${Math.abs(Math.round(delta * 100))}%`;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lng, lat] },
      properties: {
        tier,
        color: PRICE_TIER_COLOR[tier],
        count: members.length,
        size: Math.min(40, 10 + Math.sqrt(members.length) * 4),
        // Dưới 3 phòng: vẽ mờ và ghi "ít dữ liệu" vì quá ít mẫu để kết luận
        lowData: members.length < MIN_GROUP,
        short: level === "province" ? first.province : first.district,
        ppm2k: Math.round(regionMedian / 1000),
        title: name,
        detail: `${Math.round(regionMedian / 1000)}k/m² · ${relation} so với ${versus} · ${members.length} phòng`,
      },
    });
  }
  return { type: "FeatureCollection", features };
}
