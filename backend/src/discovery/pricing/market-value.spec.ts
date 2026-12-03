import { describe, expect, it } from 'vitest';
import { estimateMarketValue, MarketSample, robustStats, toPriceInsight } from './market-value';

const K = 1_000;
let seq = 0;
/** Mẫu được khai báo theo giá/m² để dễ đọc: room(100) là phòng 20 m² giá 2 triệu. */
const room = (perM2K: number, data: Partial<MarketSample> = {}): MarketSample => {
  const area = data.area ?? 20;
  return {
    id: `m-${++seq}`,
    rentalPrice: perM2K * K * area,
    area,
    roomType: 'STUDIO',
    province: 'TP. Hồ Chí Minh',
    district: 'Quận Gò Vấp',
    ...data,
  };
};
const target = { province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', roomType: 'STUDIO' as const };

describe('market value (price per m²)', () => {
  it('drops outliers by 1.5 × IQR before taking the median', () => {
    const stats = robustStats([100, 110, 120, 130, 140, 2000]);
    expect(stats?.size).toBe(5);
    expect(stats?.median).toBe(120);
  });

  it('compares by price per m², so a bigger room is not called expensive just for costing more', () => {
    const pool = [130, 140, 145, 150, 160].map((p) => room(p));
    // Phòng 40 m² giá 5,8 triệu: tổng giá cao gần gấp đôi các phòng 20 m² nhưng giá/m² ngang mặt bằng
    const value = estimateMarketValue(pool, { ...target, price: 5_800 * K, area: 40 });
    expect(value).toMatchObject({
      scope: 'DISTRICT_SAME_TYPE',
      groupLabel: 'studio ở Quận Gò Vấp',
      sampleSize: 5,
      medianPricePerM2: 145 * K,
      expectedPrice: 5_800 * K,
      verdict: 'FAIR',
      deltaPct: 0,
      typeAdjusted: false,
    });
    expect(value?.expectedLow).toBe(140 * K * 40);
    expect(value?.expectedHigh).toBe(150 * K * 40);
  });

  it('labels a clearly cheaper or pricier room and explains it in one sentence', () => {
    const pool = [130, 140, 145, 150, 160].map((p) => room(p));
    const cheap = estimateMarketValue(pool, { ...target, price: 2_560 * K, area: 20 }); // 128k/m²
    expect(cheap).toMatchObject({ verdict: 'CHEAP', deltaPct: -12, pricePerM2: 128 * K });
    expect(cheap?.note).toBe('Rẻ hơn 12% so với mặt bằng studio ở Quận Gò Vấp (giá/m² 128k so với 145k, 5 tin)');
    const pricey = estimateMarketValue(pool, { ...target, price: 3_480 * K, area: 20 }); // 174k/m²
    expect(pricey).toMatchObject({ verdict: 'PRICEY', deltaPct: 20 });
    expect(pricey?.note.startsWith('Cao hơn 20% so với mặt bằng studio ở Quận Gò Vấp')).toBe(true);
  });

  it('falls back to the whole district adjusted by the room type factor when the type is sparse there', () => {
    const pool = [
      // Trong quận: chỉ 2 studio, nhưng đủ 6 phòng khi gộp mọi loại
      room(150),
      room(150),
      ...[100, 100, 100, 100].map((p) => room(p, { roomType: 'HOUSE' })),
      // Trong tỉnh (quận khác): studio đắt hơn mặt bằng chung
      ...[150, 150, 150, 150, 150].map((p) => room(p, { district: 'Quận 1' })),
      ...[100, 100, 100].map((p) => room(p, { district: 'Quận 1', roomType: 'HOUSE' })),
    ];
    const value = estimateMarketValue(pool, { ...target, price: 3_000 * K, area: 20 });
    expect(value).toMatchObject({ scope: 'DISTRICT', typeAdjusted: true, sampleSize: 6 });
    // Trung vị quận 100k × hệ số studio (150k / 125k là trung vị chung trong tỉnh) = 120k/m²
    expect(value?.medianPricePerM2).toBe(120 * K);
    expect(value?.note).toContain('quy đổi từ 6 tin cùng khu vực');
  });

  it('widens to the province, then the whole system for the same room type', () => {
    const province = [140, 145, 150, 155, 160].map((p) => room(p, { district: 'Quận 1' }));
    expect(estimateMarketValue(province, { ...target, price: 3_000 * K, area: 20 })).toMatchObject({
      scope: 'PROVINCE_SAME_TYPE',
      groupLabel: 'studio ở TP. Hồ Chí Minh',
    });

    const national = [140, 145, 150, 155, 160].map((p) => room(p, { province: 'Hà Nội', district: 'Quận Cầu Giấy' }));
    expect(estimateMarketValue(national, { ...target, price: 3_000 * K, area: 20 })).toMatchObject({
      scope: 'NATIONAL_SAME_TYPE',
      groupLabel: 'studio trên toàn hệ thống',
    });
  });

  it('excludes the listing itself and gives no verdict when data is missing', () => {
    const pool = [130, 140, 145, 150, 160].map((p) => room(p));
    const self = pool[0];
    expect(estimateMarketValue(pool, { ...target, price: self.rentalPrice, area: self.area, excludeId: self.id })).toBeNull();
    expect(estimateMarketValue(pool, { ...target, price: 3_000 * K, area: 0 })).toBeNull();
    expect(estimateMarketValue(pool, { ...target, price: 0, area: 20 })).toBeNull();
  });

  it('keeps the legacy price-insight fields so the existing note keeps working', () => {
    const pool = [130, 140, 145, 150, 160].map((p) => room(p));
    const value = estimateMarketValue(pool, { ...target, price: 2_560 * K, area: 20 })!;
    expect(toPriceInsight(value)).toMatchObject({
      verdict: 'BELOW',
      differencePercent: -12,
      median: 2_900 * K,
      sampleSize: 5,
      comparedWith: 'studio ở Quận Gò Vấp',
      basis: 'PRICE_PER_M2',
      medianPricePerM2: 145 * K,
      summary: value.note,
    });
  });
});
