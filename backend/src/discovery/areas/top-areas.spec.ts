import { describe, expect, it } from 'vitest';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { topAreas } from './top-areas';

let seq = 0;
const listing = (province: string, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id: `l${++seq}`,
  title: '',
  description: '',
  rentalPrice: 3_000_000,
  area: 20,
  maxOccupants: 2,
  roomType: 'HOUSE',
  rentalType: 'PRIVATE',
  amenityNames: [],
  province,
  district: 'Quận 1',
  address: '',
  latitude: 0,
  longitude: 0,
  vipTier: 'NORMAL',
  priorityLevel: 0,
  isVerified: false,
  aiTrustScore: 80,
  publishedAt: null,
  imageUrl: null,
  posterId: 'owner',
  ...data,
});

describe('topAreas', () => {
  it('counts the listings that are really on show, most first', () => {
    const areas = topAreas([listing('Hà Nội'), listing('TP. Hồ Chí Minh'), listing('TP. Hồ Chí Minh'), listing('Đà Nẵng'), listing('Hà Nội'), listing('TP. Hồ Chí Minh')], 2);
    expect(areas.map((area) => [area.province, area.count])).toEqual([['TP. Hồ Chí Minh', 3], ['Hà Nội', 2]]);
  });

  it('reports the lowest rent in the area', () => {
    const [area] = topAreas([listing('Hà Nội', { rentalPrice: 2_500_000 }), listing('Hà Nội', { rentalPrice: 1_800_000 })], 5);
    expect(area.minPrice).toBe(1_800_000);
  });

  it('uses the photo of the most prominent listing in that area', () => {
    const [area] = topAreas(
      [listing('Hà Nội', { imageUrl: 'plain.jpg' }), listing('Hà Nội', { imageUrl: 'vip.jpg', priorityLevel: 3 }), listing('Hà Nội')],
      5,
    );
    expect(area.imageUrl).toBe('vip.jpg');
  });

  it('does not show the same photo on two cards when another is available', () => {
    const areas = topAreas(
      [
        listing('A', { imageUrl: 'shared.jpg', priorityLevel: 3 }),
        listing('A', { imageUrl: 'a2.jpg' }),
        listing('B', { imageUrl: 'shared.jpg', priorityLevel: 3 }),
        listing('B', { imageUrl: 'b2.jpg' }),
        listing('A'),
      ],
      5,
    );
    expect(areas.map((area) => area.imageUrl)).toEqual(['shared.jpg', 'b2.jpg']);
  });

  it('returns no photo rather than an unrelated one when the area has none', () => {
    expect(topAreas([listing('Hà Nội')], 5)[0].imageUrl).toBeNull();
    expect(topAreas([], 5)).toEqual([]);
  });
});
