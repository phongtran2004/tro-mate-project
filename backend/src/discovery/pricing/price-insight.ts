import { RoomType } from '@prisma/client';
import { placeKey } from '../../ai/copilot/gazetteer';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';

/**
 * So sánh giá một phòng với các phòng tương tự đang cho thuê.
 *
 * Đây là thống kê mô tả (trung vị, tứ phân vị) trên tin đang hiển thị, không phải mô hình dự đoán:
 * kết quả luôn giải thích được bằng "so với N phòng nào". Trung vị được dùng thay cho trung bình để
 * vài tin giá bất thường không kéo lệch mức tham chiếu.
 */

/** Dưới ngưỡng này thì mẫu quá nhỏ để kết luận; hệ thống mở rộng phạm vi hoặc không đưa ra nhận định. */
export const MIN_SAMPLE = 5;
/** Lệch dưới mức này so với trung vị được coi là ngang giá khu vực. */
export const TYPICAL_BAND = 0.1;

export type PriceVerdict = 'BELOW' | 'TYPICAL' | 'ABOVE';
export type InsightScope = 'DISTRICT_SAME_TYPE' | 'DISTRICT' | 'PROVINCE_SAME_TYPE' | 'PROVINCE' | 'NATIONAL_SAME_TYPE';

export interface PriceInsight {
  scope: InsightScope;
  /** Mô tả nhóm so sánh, ví dụ "14 phòng studio ở Quận Gò Vấp". */
  comparedWith: string;
  sampleSize: number;
  median: number;
  lowerQuartile: number;
  upperQuartile: number;
  /** Chênh lệch so với trung vị, tính theo phần trăm (âm là rẻ hơn). */
  differencePercent: number;
  verdict: PriceVerdict;
  /** Câu hiển thị cho người dùng. */
  summary: string;
  /**
   * PRICE_PER_M2: so theo giá mỗi m² (median/quartile là giá kỳ vọng cho đúng diện tích phòng).
   * TOTAL_PRICE: so theo tổng giá thuê (khi chưa biết diện tích).
   */
  basis?: 'PRICE_PER_M2' | 'TOTAL_PRICE';
  /** Nhóm tham chiếu không kèm số lượng, ví dụ "studio ở Quận Gò Vấp". */
  groupLabel?: string;
  pricePerM2?: number;
  medianPricePerM2?: number;
  /** true khi mặt bằng được quy đổi từ mọi loại phòng theo hệ số loại phòng. */
  typeAdjusted?: boolean;
}

export interface PriceTarget {
  price: number;
  province: string;
  district: string;
  roomType?: RoomType;
  /** Tin đang xét, để không tự so với chính nó. */
  excludeId?: string;
}

export const ROOM_TYPE_NAME: Record<RoomType, string> = {
  STUDIO: 'studio',
  APARTMENT: 'căn hộ mini',
  HOUSE: 'phòng trọ',
  DORMITORY: 'ký túc xá',
  SLEEPBOX: 'sleepbox',
  OTHER: 'phòng',
};

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function computePriceInsight(candidates: ListingCandidate[], target: PriceTarget): PriceInsight | null {
  if (!(target.price > 0)) return null;
  const provinceKey = placeKey(target.province);
  const districtKey = placeKey(target.district);
  const others = candidates.filter((candidate) => candidate.id !== target.excludeId);
  const inProvince = others.filter((candidate) => placeKey(candidate.province) === provinceKey);
  const inDistrict = inProvince.filter((candidate) => placeKey(candidate.district) === districtKey);
  const sameType = (list: ListingCandidate[]) => (target.roomType ? list.filter((c) => c.roomType === target.roomType) : []);
  const typeName = target.roomType ? ROOM_TYPE_NAME[target.roomType] : 'phòng';

  // Nhóm so sánh hẹp nhất còn đủ mẫu: cùng quận cùng loại -> cùng quận -> cùng tỉnh cùng loại -> cùng tỉnh
  const groups: Array<{ scope: InsightScope; list: ListingCandidate[]; label: (n: number) => string }> = [
    { scope: 'DISTRICT_SAME_TYPE', list: sameType(inDistrict), label: (n) => `${n} ${typeName} ở ${target.district}` },
    { scope: 'DISTRICT', list: inDistrict, label: (n) => `${n} phòng ở ${target.district}` },
    { scope: 'PROVINCE_SAME_TYPE', list: sameType(inProvince), label: (n) => `${n} ${typeName} ở ${target.province}` },
    { scope: 'PROVINCE', list: inProvince, label: (n) => `${n} phòng ở ${target.province}` },
  ];
  const group = groups.find((candidate) => candidate.list.length >= MIN_SAMPLE);
  if (!group) return null;

  const prices = group.list.map((candidate) => candidate.rentalPrice).sort((a, b) => a - b);
  const median = quantile(prices, 0.5);
  const difference = (target.price - median) / median;
  const differencePercent = Math.round(difference * 100);
  const verdict: PriceVerdict = Math.abs(difference) <= TYPICAL_BAND ? 'TYPICAL' : difference < 0 ? 'BELOW' : 'ABOVE';
  const comparedWith = group.label(prices.length);
  const summary =
    verdict === 'TYPICAL'
      ? `Ngang mức giá phổ biến của ${comparedWith}`
      : `${verdict === 'BELOW' ? 'Thấp hơn' : 'Cao hơn'} ${Math.abs(differencePercent)}% so với mức giá phổ biến của ${comparedWith}`;

  return {
    scope: group.scope,
    comparedWith,
    sampleSize: prices.length,
    median: Math.round(median),
    lowerQuartile: Math.round(quantile(prices, 0.25)),
    upperQuartile: Math.round(quantile(prices, 0.75)),
    differencePercent,
    verdict,
    summary,
    basis: 'TOTAL_PRICE',
  };
}
