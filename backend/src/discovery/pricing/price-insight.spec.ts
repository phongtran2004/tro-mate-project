import { describe, expect, it } from 'vitest';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { computePriceInsight, quantile } from './price-insight';

const M = 1_000_000;
let seq = 0;
const room = (price: number, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id: `l-${++seq}`,
  title: '',
  description: '',
  rentalPrice: price,
  area: 25,
  maxOccupants: 2,
  roomType: 'STUDIO',
  rentalType: 'PRIVATE',
  amenityNames: [],
  province: 'TP. Hồ Chí Minh',
  district: 'Quận Gò Vấp',
  address: '',
  latitude: 10.82,
  longitude: 106.68,
  vipTier: 'NORMAL',
  priorityLevel: 0,
  isVerified: false,
  aiTrustScore: 85,
  publishedAt: null,
  imageUrl: null,
  posterId: 'o',
  ...data,
});

const target = { province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', roomType: 'STUDIO' as const };

describe('price insight', () => {
  it('computes quantiles by linear interpolation', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([10, 20, 30, 40, 50], 0.25)).toBe(20);
  });

  it('compares with the same room type in the same district when there are enough listings', () => {
    const pool = [2.6, 2.8, 3, 3.2, 3.4].map((p) => room(p * M));
    const insight = computePriceInsight(pool, { ...target, price: 2.4 * M });

    expect(insight).toMatchObject({ scope: 'DISTRICT_SAME_TYPE', sampleSize: 5, median: 3 * M, verdict: 'BELOW', differencePercent: -20 });
    expect(insight?.summary).toBe('Thấp hơn 20% so với mức giá phổ biến của 5 studio ở Quận Gò Vấp');
  });

  it('calls a price within 10% of the median typical, and flags a clearly higher one', () => {
    const pool = [2.6, 2.8, 3, 3.2, 3.4].map((p) => room(p * M));
    expect(computePriceInsight(pool, { ...target, price: 3.2 * M })?.verdict).toBe('TYPICAL');
    expect(computePriceInsight(pool, { ...target, price: 4.5 * M })).toMatchObject({ verdict: 'ABOVE', differencePercent: 50 });
  });

  it('widens the comparison group step by step when the sample is too small', () => {
    const pool = [
      ...[2.8, 3].map((p) => room(p * M)), // chỉ 2 studio trong quận
      ...[2, 2.2, 2.4].map((p) => room(p * M, { roomType: 'SLEEPBOX' })), // đủ 5 phòng trong quận khi gộp mọi loại
    ];
    expect(computePriceInsight(pool, { ...target, price: 3 * M })).toMatchObject({ scope: 'DISTRICT', sampleSize: 5 });

    const thinDistrict = [room(3 * M), ...[3, 3.5, 4, 4.5, 5].map((p) => room(p * M, { district: 'Quận 1' }))];
    expect(computePriceInsight(thinDistrict, { ...target, price: 3 * M })).toMatchObject({ scope: 'PROVINCE_SAME_TYPE', sampleSize: 6 });
  });

  it('gives no verdict rather than a misleading one when there is too little data', () => {
    const pool = [room(3 * M), room(3.2 * M), room(9 * M, { province: 'Hà Nội', district: 'Quận Cầu Giấy' })];
    expect(computePriceInsight(pool, { ...target, price: 3 * M })).toBeNull();
    expect(computePriceInsight(pool, { ...target, price: 0 })).toBeNull();
  });

  it('does not compare a listing with itself and is not skewed by one extreme price', () => {
    const pool = [2.6, 2.8, 3, 3.2, 3.4, 60].map((p) => room(p * M));
    const self = pool[2];
    const insight = computePriceInsight(pool, { ...target, price: self.rentalPrice, excludeId: self.id });
    expect(insight?.sampleSize).toBe(5);
    expect(insight?.median).toBe(3.2 * M); // trung vị, không bị tin 60 triệu kéo lệch
    expect(insight?.verdict).toBe('TYPICAL');
  });
});
