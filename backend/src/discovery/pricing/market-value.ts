import { RoomType } from '@prisma/client';
import { placeKey } from '../../ai/copilot/gazetteer';
import { MIN_SAMPLE, PriceInsight, quantile, ROOM_TYPE_NAME, TYPICAL_BAND } from './price-insight';

/**
 * Định giá theo mặt bằng thị trường: "phòng này hời hay đắt?".
 *
 * Khác với so sánh tổng giá thuê, mô hình này so sánh GIÁ MỖI M², nên một căn hộ 40 m² không bị đem
 * so với một sleepbox 10 m². Giá kỳ vọng của phòng = giá/m² trung vị của nhóm tham chiếu × diện tích.
 *
 * Nhóm tham chiếu được chọn theo thứ bậc, hẹp nhất mà còn đủ mẫu:
 *   1. cùng quận, cùng loại phòng
 *   2. cùng quận, mọi loại phòng, có hiệu chỉnh theo loại phòng
 *   3. cùng tỉnh/thành, cùng loại phòng
 *   4. cùng tỉnh/thành, mọi loại phòng, có hiệu chỉnh theo loại phòng
 *   5. toàn hệ thống, cùng loại phòng
 * Hệ số hiệu chỉnh loại phòng = giá/m² trung vị của loại đó / giá/m² trung vị chung (trong tỉnh nếu
 * đủ mẫu, nếu không thì toàn hệ thống). Trước khi lấy trung vị, các giá trị ngoại lai bị loại theo
 * quy tắc 1,5 × IQR để vài tin nhập sai giá hoặc diện tích không làm lệch mặt bằng.
 */

export type MarketVerdict = 'CHEAP' | 'FAIR' | 'PRICEY';
export type MarketScope = 'DISTRICT_SAME_TYPE' | 'DISTRICT' | 'PROVINCE_SAME_TYPE' | 'PROVINCE' | 'NATIONAL_SAME_TYPE';

/** Một tin dùng làm mẫu thị trường. ListingCandidate thỏa kiểu này. */
export interface MarketSample {
  id: string;
  rentalPrice: number;
  area: number;
  roomType: RoomType;
  province: string;
  district: string;
}

export interface MarketTarget {
  price: number;
  area: number;
  province: string;
  district: string;
  roomType?: RoomType;
  /** Tin đang xét, để không tự so với chính nó. */
  excludeId?: string;
}

export interface MarketValue {
  scope: MarketScope;
  /** Nhóm tham chiếu, ví dụ "studio ở Quận Gò Vấp". */
  groupLabel: string;
  /** Số tin dùng để tính mặt bằng (sau khi loại ngoại lai). */
  sampleSize: number;
  /** true khi mặt bằng được quy đổi từ mọi loại phòng theo hệ số loại phòng. */
  typeAdjusted: boolean;
  pricePerM2: number;
  medianPricePerM2: number;
  expectedPrice: number;
  expectedLow: number;
  expectedHigh: number;
  /** Chênh lệch so với giá kỳ vọng, tính theo phần trăm và làm tròn (âm là rẻ hơn). */
  deltaPct: number;
  verdict: MarketVerdict;
  /** Câu ngắn hiển thị cho người dùng. */
  note: string;
}

interface Stats {
  size: number;
  median: number;
  p25: number;
  p75: number;
}

const pricePerM2 = (sample: MarketSample) => sample.rentalPrice / sample.area;
const isUsable = (sample: MarketSample) => sample.rentalPrice > 0 && sample.area > 0;

/** Trung vị và tứ phân vị sau khi loại ngoại lai theo 1,5 × IQR. */
export function robustStats(values: number[]): Stats | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const fence = 1.5 * (q3 - q1);
  const kept = sorted.filter((value) => value >= q1 - fence && value <= q3 + fence);
  return { size: kept.length, median: quantile(kept, 0.5), p25: quantile(kept, 0.25), p75: quantile(kept, 0.75) };
}

function statsOf(samples: MarketSample[]): Stats | null {
  return samples.length >= MIN_SAMPLE ? robustStats(samples.map(pricePerM2)) : null;
}

/** Hệ số giá/m² của một loại phòng so với mặt bằng chung, ưu tiên số liệu trong cùng tỉnh. */
function roomTypeFactor(roomType: RoomType | undefined, pools: MarketSample[][]): number {
  if (!roomType) return 1;
  for (const pool of pools) {
    const typed = statsOf(pool.filter((sample) => sample.roomType === roomType));
    const overall = statsOf(pool);
    if (typed && overall && overall.median > 0) return typed.median / overall.median;
  }
  return 1;
}

/** "128k": giá/m² làm tròn tới nghìn đồng cho câu ngắn. */
export const formatPerM2 = (value: number) => `${Math.round(value / 1000).toLocaleString('vi-VN')}k`;

export function estimateMarketValue(samples: MarketSample[], target: MarketTarget): MarketValue | null {
  if (!(target.price > 0) || !(target.area > 0)) return null;
  const provinceKey = placeKey(target.province);
  const districtKey = placeKey(target.district);
  const all = samples.filter((sample) => sample.id !== target.excludeId && isUsable(sample));
  const inProvince = all.filter((sample) => placeKey(sample.province) === provinceKey);
  const inDistrict = inProvince.filter((sample) => placeKey(sample.district) === districtKey);
  const sameType = (list: MarketSample[]) => (target.roomType ? list.filter((sample) => sample.roomType === target.roomType) : []);
  const typeName = target.roomType ? ROOM_TYPE_NAME[target.roomType] : 'phòng';

  // Hệ số loại phòng chỉ tính khi cần tới (nhóm 2 và 4)
  let factor: number | undefined;
  const typeFactor = () => (factor ??= roomTypeFactor(target.roomType, [inProvince, all]));

  const levels: Array<{ scope: MarketScope; list: MarketSample[]; label: string; adjusted: boolean }> = [
    { scope: 'DISTRICT_SAME_TYPE', list: sameType(inDistrict), label: `${typeName} ở ${target.district}`, adjusted: false },
    { scope: 'DISTRICT', list: inDistrict, label: `${typeName} ở ${target.district}`, adjusted: Boolean(target.roomType) },
    { scope: 'PROVINCE_SAME_TYPE', list: sameType(inProvince), label: `${typeName} ở ${target.province}`, adjusted: false },
    { scope: 'PROVINCE', list: inProvince, label: `${typeName} ở ${target.province}`, adjusted: Boolean(target.roomType) },
    { scope: 'NATIONAL_SAME_TYPE', list: sameType(all), label: `${typeName} trên toàn hệ thống`, adjusted: false },
  ];

  for (const level of levels) {
    const stats = statsOf(level.list);
    if (!stats || !(stats.median > 0)) continue;
    const scale = level.adjusted ? typeFactor() : 1;
    const median = stats.median * scale;
    const expectedPrice = median * target.area;
    const delta = target.price / expectedPrice - 1;
    const deltaPct = Math.round(delta * 100);
    const verdict: MarketVerdict = Math.abs(delta) <= TYPICAL_BAND ? 'FAIR' : delta < 0 ? 'CHEAP' : 'PRICEY';
    const ownPerM2 = target.price / target.area;
    const basis = level.adjusted
      ? `giá/m² ${formatPerM2(ownPerM2)} so với ~${formatPerM2(median)}, quy đổi từ ${stats.size} tin cùng khu vực`
      : `giá/m² ${formatPerM2(ownPerM2)} so với ${formatPerM2(median)}, ${stats.size} tin`;
    const head =
      verdict === 'FAIR'
        ? `Ngang mặt bằng ${level.label}`
        : `${verdict === 'CHEAP' ? 'Rẻ hơn' : 'Cao hơn'} ${Math.abs(deltaPct)}% so với mặt bằng ${level.label}`;
    return {
      scope: level.scope,
      groupLabel: level.label,
      sampleSize: stats.size,
      typeAdjusted: level.adjusted,
      pricePerM2: Math.round(ownPerM2),
      medianPricePerM2: Math.round(median),
      expectedPrice: Math.round(expectedPrice),
      expectedLow: Math.round(stats.p25 * scale * target.area),
      expectedHigh: Math.round(stats.p75 * scale * target.area),
      deltaPct,
      verdict,
      note: `${head} (${basis})`,
    };
  }
  return null;
}

const LEGACY_VERDICT: Record<MarketVerdict, PriceInsight['verdict']> = { CHEAP: 'BELOW', FAIR: 'TYPICAL', PRICEY: 'ABOVE' };

/** Chuyển kết quả định giá sang dạng PriceInsight cũ (giữ nguyên các trường giao diện đang dùng). */
export function toPriceInsight(value: MarketValue): PriceInsight {
  return {
    scope: value.scope,
    comparedWith: value.groupLabel,
    sampleSize: value.sampleSize,
    median: value.expectedPrice,
    lowerQuartile: value.expectedLow,
    upperQuartile: value.expectedHigh,
    differencePercent: value.deltaPct,
    verdict: LEGACY_VERDICT[value.verdict],
    summary: value.note,
    basis: 'PRICE_PER_M2',
    groupLabel: value.groupLabel,
    pricePerM2: value.pricePerM2,
    medianPricePerM2: value.medianPricePerM2,
    typeAdjusted: value.typeAdjusted,
  };
}
