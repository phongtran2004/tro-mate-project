import { describe, expect, it } from 'vitest';
import { ListingQueryDto } from '../dto/listing.dto';
import { toTrackedSearch } from './search-tracking';

const query = (data: Partial<ListingQueryDto>) => Object.assign(new ListingQueryDto(), data);

describe('toTrackedSearch', () => {
  it('ignores background loads, later pages and filter-less calls', () => {
    expect(toTrackedSearch(query({ limit: 3000 }))).toBeUndefined();
    expect(toTrackedSearch(query({ page: 2, maxPrice: 3_000_000 }))).toBeUndefined();
    expect(toTrackedSearch(query({}))).toBeUndefined();
    expect(toTrackedSearch(query({ sortBy: 'newest' }))).toBeUndefined();
  });

  it('records the filters chosen on the interface', () => {
    expect(toTrackedSearch(query({ district: 'Gò Vấp', maxPrice: 3_000_000, roomType: 'STUDIO' }))).toEqual({
      rawQuery: undefined,
      searchType: 'FILTER',
      criteria: expect.objectContaining({ district: 'Gò Vấp', maxPrice: 3_000_000, roomType: 'STUDIO' }),
    });
  });

  it('adds what the system understood from the keyword, but lets explicit filters win', () => {
    const parsed = {
      rawQuery: 'phòng gò vấp 4 triệu',
      normalizedQuery: 'phong go vap 4 trieu',
      district: 'Gò Vấp',
      province: 'Hồ Chí Minh',
      targetPrice: 4_000_000,
    };
    const fromKeyword = toTrackedSearch(query({ search: ' phòng gò vấp 4 triệu ' }), parsed);
    expect(fromKeyword).toMatchObject({
      rawQuery: 'phòng gò vấp 4 triệu',
      searchType: 'KEYWORD',
      criteria: { district: 'Gò Vấp', province: 'Hồ Chí Minh', minPrice: 3_200_000, maxPrice: 4_800_000 },
    });

    const withFilter = toTrackedSearch(query({ search: 'phòng gò vấp 4 triệu', district: 'Tân Bình', maxPrice: 3_000_000 }), parsed);
    expect(withFilter?.criteria).toMatchObject({ district: 'Tân Bình', maxPrice: 3_000_000 });
    expect(withFilter?.criteria?.minPrice).toBeUndefined();
  });

  it('keeps a keyword that produced no structured filter', () => {
    expect(toTrackedSearch(query({ search: 'hẻm xe hơi' }), { rawQuery: 'hẻm xe hơi', normalizedQuery: 'hem xe hoi' })).toEqual({
      rawQuery: 'hẻm xe hơi',
      searchType: 'KEYWORD',
      criteria: undefined,
    });
  });
});
