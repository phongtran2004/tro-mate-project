import { describe, expect, it } from 'vitest';
import { QueryParserService } from './query-parser.service';
import { describeSearch } from './search-interpretation';

const parser = new QueryParserService();
const labels = (query: string, explicit = {}) => describeSearch(parser.parse(query), explicit)?.chips.map((chip) => chip.label);

describe('search interpretation chips', () => {
  it('shows every condition taken from a free-text query', () => {
    const chips = describeSearch(parser.parse('phòng trọ gò vấp dưới 3 triệu có máy lạnh'), {})!.chips;
    expect(chips.map((chip) => chip.kind)).toEqual(['ROOM_TYPE', 'LOCATION', 'PRICE', 'AMENITY']);
    expect(chips[0].label).toBe('Phòng trọ');
    expect(chips[1].label).toContain('Gò Vấp');
    expect(chips[2].label).toBe('Dưới 3 triệu');
  });

  it('words price ranges, lower bounds and target prices differently', () => {
    expect(labels('studio từ 3 đến 5 triệu')).toContain('3 triệu - 5 triệu');
    expect(labels('căn hộ trên 4 triệu')).toContain('Trên 4 triệu');
    expect(labels('phòng trọ 2tr5')).toContain('Khoảng 2,5 triệu');
  });

  it('leaves out a condition that a filter on the page already overrides', () => {
    const chips = labels('phòng trọ gò vấp dưới 3 triệu', { district: 'Quận 7', maxPrice: 5_000_000 })!;
    expect(chips.join(' ')).not.toContain('Gò Vấp');
    expect(chips.join(' ')).not.toContain('Dưới');
    expect(chips).toContain('Phòng trọ');
  });

  it('keeps the words it could not turn into a condition as a keyword chip', () => {
    const chips = labels('phòng trọ gò vấp hẻm xe hơi')!;
    expect(chips[chips.length - 1]).toMatch(/^Từ khóa "/);
  });

  it('returns nothing when the query is only keywords or empty', () => {
    expect(describeSearch(parser.parse('hẻm xe hơi yên tĩnh'), {})).toBeUndefined();
    expect(describeSearch(parser.parse('   '), {})).toBeUndefined();
    expect(describeSearch(undefined, {})).toBeUndefined();
  });

  it('says when the results come from a literal title match instead', () => {
    expect(describeSearch(parser.parse('phòng trọ gò vấp dưới 3 triệu'), {}, true)?.matchedByTitle).toBe(true);
  });
});
