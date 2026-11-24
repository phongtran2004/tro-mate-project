import { describe, expect, it } from 'vitest';
import {
  detectFeatures,
  detectRelative,
  detectRoomRefs,
  detectRoomTypes,
  detectSort,
  parseAreaRange,
  parseOccupants,
  parsePriceRange,
} from './rule-parser';
import { toWords } from './text';

const M = 1_000_000;

describe('parsePriceRange', () => {
  it.each([
    ['phòng dưới 3 triệu có máy lạnh', { max: 3 * M }],
    ['phòng dưới 3tr5 ở Gò Vấp', { max: 3.5 * M }],
    ['ktx sleepbox dưới 1 triệu 5', { max: 1.5 * M }],
    ['tối đa 4 triệu rưỡi', { max: 4.5 * M }],
    ['không quá 2,5tr', { max: 2.5 * M }],
    ['giá 3 triệu trở xuống', { max: 3 * M }],
    ['tăng ngân sách lên 3,5 triệu', { max: 3.5 * M }],
    ['ngân sách 5 củ', { max: 5 * M }],
    ['rẻ hơn 3 triệu', { max: 3 * M }],
    ['< 4tr', { max: 4 * M }],
  ])('upper bound: %s', (text, expected) => {
    expect(parsePriceRange(text)).toEqual(expected);
  });

  it.each([
    ['phòng từ 5 triệu trở lên', { min: 5 * M }],
    ['trên 4 triệu', { min: 4 * M }],
    ['ít nhất 3tr', { min: 3 * M }],
  ])('lower bound: %s', (text, expected) => {
    expect(parsePriceRange(text)).toEqual(expected);
  });

  it.each([
    ['tìm phòng từ 2 đến 3 triệu quận Bình Thạnh', { min: 2 * M, max: 3 * M }],
    ['từ 2tr đến 3tr5', { min: 2 * M, max: 3.5 * M }],
    ['giá 2-3 triệu', { min: 2 * M, max: 3 * M }],
    ['khoảng 2.500.000 đến 3.500.000', { min: 2.5 * M, max: 3.5 * M }],
    ['từ 1500k tới 2500k', { min: 1.5 * M, max: 2.5 * M }],
  ])('range: %s', (text, expected) => {
    expect(parsePriceRange(text)).toEqual(expected);
  });

  it('treats "khoảng X" as a band that leans cheaper', () => {
    expect(parsePriceRange('phòng khoảng 2 triệu rưỡi gần Bách Khoa')).toEqual({ min: 2 * M, max: 2.75 * M });
    expect(parsePriceRange('phòng 3 củ gần Văn Lang')).toEqual({ min: 2.4 * M, max: 3.3 * M });
  });

  it('does not read people, district numbers, area or utility prices as rent', () => {
    expect(parsePriceRange('phòng 3 triệu 2 người ở')).toEqual({ min: 2.4 * M, max: 3.3 * M });
    expect(parsePriceRange('studio quận 7 dưới 6 triệu')).toEqual({ max: 6 * M });
    expect(parsePriceRange('phòng rộng trên 30m2 ở quận 10')).toEqual({});
    expect(parsePriceRange('phòng q7 có 2 phòng ngủ')).toEqual({});
    expect(parsePriceRange('điện 3.5k nước 20k dưới 4 triệu')).toEqual({ max: 4 * M });
    expect(parsePriceRange('cọc 2 triệu, giá dưới 4 triệu')).toEqual({ max: 4 * M });
    expect(parsePriceRange('tìm phòng ở Thủ Đức')).toEqual({});
  });
});

describe('parseAreaRange', () => {
  it('reads minimum, maximum, range and approximate areas', () => {
    expect(parseAreaRange('phòng rộng trên 30m2 có máy giặt')).toEqual({ min: 30 });
    expect(parseAreaRange('dưới 20 m2')).toEqual({ max: 20 });
    expect(parseAreaRange('từ 20 đến 30m2')).toEqual({ min: 20, max: 30 });
    expect(parseAreaRange('phòng 25m²')).toEqual({ min: 20, max: 31 });
    expect(parseAreaRange('phòng dưới 3 triệu')).toEqual({});
  });
});

describe('parseOccupants', () => {
  it('reads how many people will live there', () => {
    expect(parseOccupants('phòng 3 triệu 2 người ở')).toBe(2);
    expect(parseOccupants('phòng cho 3 bạn nữ')).toBe(3);
    expect(parseOccupants('mình ở một mình')).toBe(1);
    expect(parseOccupants('phòng 3 triệu')).toBeUndefined();
  });
});

describe('detectFeatures', () => {
  it('never mistakes a fridge for an air conditioner', () => {
    expect(detectFeatures('phòng có tủ lạnh').amenities).toEqual(['FRIDGE']);
    expect(detectFeatures('phòng có máy lạnh và tủ lạnh').amenities.sort()).toEqual(['AIR_CON', 'FRIDGE']);
  });

  it('separates a private washing machine from any washing machine', () => {
    expect(detectFeatures('có máy giặt riêng').amenities).toEqual(['WASHER_PRIVATE']);
    expect(detectFeatures('có máy giặt').amenities).toEqual(['WASHER']);
  });

  it('reads policies that are not catalogue amenities', () => {
    const found = detectFeatures('phòng cho nuôi thú cưng, giờ giấc tự do, full nội thất, có ban công');
    expect(found.policies.sort()).toEqual(['FREE_HOURS', 'FURNISHED', 'PET']);
    expect(found.amenities).toEqual(['BALCONY']);
  });

  it('does not confuse words that only look alike once accents are removed', () => {
    expect(detectFeatures('nên thuê trọ vào tháng mấy thì dễ tìm').amenities).toEqual([]);
    expect(detectFeatures('phòng ra vào tự do, không ai quản').amenities).toEqual([]);
    expect(detectFeatures('phòng có thang máy và tủ đồ').amenities.sort()).toEqual(['ELEVATOR', 'WARDROBE']);
    // gõ không dấu vẫn được hiểu
    expect(detectFeatures('phong co thang may, may lanh').amenities.sort()).toEqual(['AIR_CON', 'ELEVATOR']);
  });

  it('turns "không cần ..." into a removal instead of a requirement', () => {
    expect(detectFeatures('không cần máy lạnh')).toEqual({ amenities: [], policies: [], remove: ['amenity:AIR_CON'] });
    expect(detectFeatures('bỏ điều kiện giá')).toEqual({ amenities: [], policies: [], remove: ['price'] });
    expect(detectFeatures('có ban công nhưng không cần thang máy')).toEqual({
      amenities: ['BALCONY'],
      policies: [],
      remove: ['amenity:ELEVATOR'],
    });
  });
});

describe('room type, sort, relative change, room references', () => {
  it('detects several room types in one request', () => {
    expect(detectRoomTypes(toWords('ktx sleepbox dưới 1 triệu 5')).sort()).toEqual(['DORMITORY', 'SLEEPBOX']);
    expect(detectRoomTypes(toWords('studio full nội thất'))).toEqual(['STUDIO']);
    expect(detectRoomTypes(toWords('phòng trọ gần trường'))).toEqual([]);
  });

  it('detects the requested ordering', () => {
    expect(detectSort(toWords('phòng trọ rẻ nhất ở Tân Bình'))).toBe('PRICE_ASC');
    expect(detectSort(toWords('phòng mới đăng'))).toBe('NEWEST');
    expect(detectSort(toWords('phòng ở Gò Vấp'))).toBeUndefined();
  });

  it('tells a relative request from a concrete price', () => {
    expect(detectRelative(toWords('có phòng nào rẻ hơn không'))).toBe('CHEAPER');
    expect(detectRelative(toWords('rẻ hơn 3 triệu'))).toBeUndefined();
    expect(detectRelative(toWords('phòng rộng hơn'))).toBe('LARGER');
  });

  it('finds which suggested rooms the user refers to', () => {
    expect(detectRoomRefs('đặt lịch xem phòng số 2')).toEqual([2]);
    expect(detectRoomRefs('so sánh phòng 1 và phòng 3')).toEqual([1, 3]);
    expect(detectRoomRefs('so sánh 1 và 2', true)).toEqual([1, 2]);
    expect(detectRoomRefs('phòng đầu tiên còn không')).toEqual([1]);
    expect(detectRoomRefs('phòng 3 triệu')).toEqual([]);
  });
});
