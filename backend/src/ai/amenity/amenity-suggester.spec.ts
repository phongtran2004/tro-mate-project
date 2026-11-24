import { describe, expect, it } from 'vitest';
import { acceptPhotoFindings, mergeSuggestions, suggestFromText } from './amenity-suggester';

const CATALOGUE = [
  'Ban công / Sân phơi', 'Bàn học / Bàn làm việc', 'Bình nóng lạnh', 'Bếp riêng', 'Camera an ninh 24/7', 'Chỗ để xe máy',
  'Giường + Nệm', 'Gác lửng / Gác xép', 'Khóa vân tay / Thẻ từ', 'Máy giặt chung', 'Máy giặt riêng', 'Thang máy', 'Tivi',
  'Tủ lạnh', 'Tủ quần áo', 'Vệ sinh khép kín', 'Wifi tốc độ cao', 'Điều hòa / Máy lạnh',
];
const names = (text: string, selected: string[] = []) => suggestFromText(text, CATALOGUE, selected).map((item) => item.name).sort();

describe('amenity suggestions from the description', () => {
  it('finds amenities the landlord wrote about, typed with or without accents', () => {
    expect(names('Phòng có máy lạnh, tủ lạnh, wifi miễn phí, có gác lửng và chỗ để xe rộng.')).toEqual(
      ['Chỗ để xe máy', 'Gác lửng / Gác xép', 'Tủ lạnh', 'Wifi tốc độ cao', 'Điều hòa / Máy lạnh'].sort(),
    );
    expect(names('phong co may lanh, binh nong lanh, thang may')).toEqual(['Bình nóng lạnh', 'Thang máy', 'Điều hòa / Máy lạnh'].sort());
  });

  it('skips what is already ticked and what is not in the catalogue', () => {
    expect(names('Có máy lạnh và tủ lạnh', ['Tủ lạnh'])).toEqual(['Điều hòa / Máy lạnh']);
    expect(suggestFromText('Có máy lạnh', ['Tủ lạnh'])).toEqual([]);
  });

  it('does not suggest an amenity the description says is missing', () => {
    expect(names('Phòng không có máy lạnh, chưa có wifi, không thang máy, có tủ lạnh')).toEqual(['Tủ lạnh']);
    expect(names('Phòng chưa lắp máy lạnh')).toEqual([]);
  });

  it('tells a private washing machine from a shared one and ignores an unspecified one', () => {
    expect(names('Có máy giặt riêng trong phòng')).toEqual(['Máy giặt riêng']);
    expect(names('Máy giặt chung ở sân thượng')).toEqual(['Máy giặt chung']);
    expect(names('Có máy giặt')).toEqual([]);
  });

  it('does not read too much into loose wording or look-alike words', () => {
    expect(names('Khu an ninh tốt, được nấu ăn, giờ giấc tự do')).toEqual([]);
    expect(names('Giá thuê tháng mấy cũng vậy, đồ đạc tự do sắp xếp')).toEqual([]);
  });

  it('gives the landlord the wording it relied on', () => {
    expect(suggestFromText('WC riêng trong phòng', CATALOGUE)[0]).toEqual({
      name: 'Vệ sinh khép kín',
      sources: ['DESCRIPTION'],
      evidence: 'Mô tả có nhắc "wc riêng"',
    });
  });
});

describe('amenity suggestions from photos', () => {
  it('keeps only confident findings from the allowed list', () => {
    const accepted = acceptPhotoFindings(
      [
        { name: 'Điều hòa / Máy lạnh', confidence: 0.92, seen: 'máy lạnh treo tường phía trên giường' },
        { name: 'Tủ lạnh', confidence: 0.4 },
        { name: 'Wifi tốc độ cao', confidence: 0.99 }, // không thể thấy trong ảnh
        { name: 'Hồ bơi', confidence: 0.99 }, // không có trong danh mục
        { name: 'Tivi', confidence: 0.8 },
        'rác',
      ],
      CATALOGUE,
      ['Tivi'],
    );
    expect(accepted).toEqual([
      { name: 'Điều hòa / Máy lạnh', sources: ['PHOTO'], evidence: 'Ảnh: máy lạnh treo tường phía trên giường' },
    ]);
  });

  it('survives a malformed model answer', () => {
    expect(acceptPhotoFindings(undefined, CATALOGUE)).toEqual([]);
    expect(acceptPhotoFindings({ amenities: 'x' }, CATALOGUE)).toEqual([]);
  });

  it('puts amenities confirmed by both the description and a photo first', () => {
    const merged = mergeSuggestions(
      suggestFromText('Có wifi và máy lạnh', CATALOGUE),
      acceptPhotoFindings([{ name: 'Tủ lạnh', confidence: 0.9 }, { name: 'Điều hòa / Máy lạnh', confidence: 0.9 }], CATALOGUE),
    );
    expect(merged[0].name).toBe('Điều hòa / Máy lạnh');
    expect(merged[0].sources).toEqual(['DESCRIPTION', 'PHOTO']);
    expect(merged.map((item) => item.name).sort()).toEqual(['Tủ lạnh', 'Wifi tốc độ cao', 'Điều hòa / Máy lạnh'].sort());
  });
});
