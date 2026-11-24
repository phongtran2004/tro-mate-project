import { describe, expect, it } from 'vitest';
import { answerListingQuestion, ListingFacts } from './listing-qa';

const NOW = new Date('2026-11-25T08:00:00Z');
const facts = (data: Partial<ListingFacts> = {}): ListingFacts => ({
  title: 'Phòng trọ khép kín gần IUH',
  description:
    'Phòng mới xây, sạch sẽ. Giờ giấc tự do, không chung chủ. Có máy giặt chung ở sân thượng. Hẻm xe hơi vào tận nơi, cách chợ Gò Vấp 300m. Ưu tiên nữ sinh viên.',
  rentalPrice: 3_200_000,
  deposit: 3_200_000,
  electricityPrice: 3_800,
  waterPrice: 100_000,
  internetPrice: null,
  area: 25,
  maxOccupants: 2,
  roomType: 'HOUSE',
  rentalType: 'PRIVATE',
  amenityNames: ['Điều hòa / Máy lạnh', 'Wifi tốc độ cao'],
  address: '55/3 Quang Trung, Phường 10, Quận Gò Vấp, TP. Hồ Chí Minh',
  availableFrom: new Date('2026-12-01T00:00:00Z'),
  isVerified: false,
  ...data,
});
const ask = (question: string, data: Partial<ListingFacts> = {}) => answerListingQuestion(question, facts(data), NOW);

describe('listing Q&A answers from the structured data of the listing', () => {
  it('answers price, deposit and utilities with the listing figures', () => {
    expect(ask('Giá thuê bao nhiêu một tháng?').answer).toContain('3,2 triệu');
    const deposit = ask('Cọc mấy tháng vậy ạ?');
    expect(deposit.answer).toContain('bằng 1 tháng tiền thuê');
    expect(deposit.topics).toEqual(['DEPOSIT']);
    const utilities = ask('giá điện nước tính sao');
    expect(utilities.topics).toEqual(['UTILITIES']);
    expect(utilities.answer).toContain('điện 3.800 đ/kWh');
    expect(utilities.answer).toContain('nước');
    expect(utilities.answer).not.toContain('internet');
  });

  it('says so when the listing does not state a figure, and points to the landlord', () => {
    const answer = ask('tiền điện nước thế nào', { electricityPrice: null, waterPrice: null });
    expect(answer.basis).toBe('NOT_STATED');
    expect(answer.answer).toContain('không ghi giá điện');
    expect(answer.suggestContact).toBe(true);
  });

  it('answers several things asked in one sentence', () => {
    const answer = ask('Phòng rộng bao nhiêu, ở được mấy người?');
    expect(answer.topics).toEqual(['AREA', 'OCCUPANTS']);
    expect(answer.answer).toContain('25 m²');
    expect(answer.answer).toContain('2 người');
  });

  it('answers amenity questions from the ticked amenities, typed with or without accents', () => {
    expect(ask('Phòng có máy lạnh không?').answer).toMatch(/^Có: tin đăng liệt kê "Điều hòa \/ Máy lạnh"/);
    expect(ask('phong co may lanh ko').basis).toBe('LISTING_DATA');
  });

  it('separates "not ticked but mentioned in the description" from "not mentioned at all"', () => {
    expect(ask('Có máy giặt không?').answer).toContain('mô tả có nhắc tới');
    const missing = ask('Có thang máy không?');
    expect(missing.basis).toBe('NOT_STATED');
    expect(missing.answer).toContain('không liệt kê thang máy');
  });

  it('answers policy questions from the wording of the description', () => {
    expect(ask('Giờ giấc tự do không ạ').answer).toContain('Có: mô tả của tin có ghi "giờ giấc tự do"');
    expect(ask('Có cho nuôi mèo không?').basis).toBe('NOT_STATED');
    expect(ask('Có cho nuôi mèo không?', { description: 'Không nuôi thú cưng.' }).answer).toContain('không đáp ứng');
  });

  it('tells when the room is available without promising it is still free', () => {
    expect(ask('Khi nào dọn vào được?').answer).toContain('01/12/2026');
    expect(ask('còn phòng không', { availableFrom: new Date('2026-11-01T00:00:00Z') }).answer).toContain('xác nhận lại với chủ trọ');
  });

  it('does not let a word inside an amenity trigger an unrelated topic', () => {
    expect(ask('Có bình nước nóng không?').topics).toEqual(['AMENITY:WATER_HEATER']);
    expect(ask('có internet không').topics).toEqual(['AMENITY:WIFI']);
  });
});

describe('listing Q&A outside the structured data', () => {
  it('quotes the landlord verbatim when the description covers the question', () => {
    const answer = ask('Xe hơi có vào được hẻm không?');
    expect(answer.basis).toBe('DESCRIPTION');
    expect(answer.answer).toContain('"Hẻm xe hơi vào tận nơi, cách chợ Gò Vấp 300m"');
  });

  it('admits it does not know instead of guessing', () => {
    const answer = ask('Chủ trọ có khó tính không?');
    expect(answer.basis).toBe('NOT_STATED');
    expect(answer.answer).toContain('không có thông tin');
    expect(answer.suggestContact).toBe(true);
  });

  it('answers a request for a bank account or an upfront deposit with a safety warning only', () => {
    for (const question of ['Cho mình số tài khoản để chuyển cọc giữ chỗ', 'chuyen khoan truoc duoc khong']) {
      const answer = ask(question);
      expect(answer.basis).toBe('SAFETY');
      expect(answer.answer).toContain('không cung cấp số tài khoản');
      expect(answer.answer).not.toContain('3,2 triệu');
    }
  });

  it('warns about unverified listings when asked whether the listing can be trusted', () => {
    expect(ask('Tin này có uy tín không?').answer).toContain('chưa được xác thực');
    expect(ask('Tin này chính chủ không?', { isVerified: true }).answer).toContain('đã được Trọ Mate xác thực');
  });
});
