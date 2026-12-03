import { describe, expect, it } from 'vitest';
import { answerListingQuestion, ListingFacts } from './listing-qa';

/**
 * Bảng hồi quy cho việc xếp chủ đề câu hỏi: mỗi dòng là một câu người thuê hay hỏi và chủ đề phải nhận ra.
 * Các câu đầu bảng từng bị xếp nhầm (từ chung chung như "điện", "cọc trước", "ở đâu" lấn chủ đề cụ thể hơn).
 */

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

interface Row {
  question: string;
  topics: string[];
  unknown?: string[];
  contains?: string;
  notContains?: string;
}

const PREVIOUSLY_MISROUTED: Row[] = [
  { question: 'Diện tích bao nhiêu?', topics: ['AREA'], unknown: [], contains: '25 m²', notContains: 'điện' },
  { question: 'Cọc trước bao nhiêu?', topics: ['DEPOSIT'], unknown: [], contains: '3,2 triệu' },
  { question: 'tiền cọc bao nhiêu', topics: ['DEPOSIT'], unknown: [], contains: '3,2 triệu' },
  { question: 'Mùa mưa có ngập nước không?', topics: ['FLOOD'], unknown: ['FLOOD'], notContains: '100' },
  { question: 'Mấy giờ đóng cổng?', topics: ['POLICY:FREE_HOURS'], unknown: [], contains: 'giờ giấc tự do' },
  { question: 'Khi nào phải đóng tiền phòng?', topics: ['PAYMENT'], unknown: ['PAYMENT'], notContains: '01/12/2026' },
  { question: 'Giá có bớt được không?', topics: ['PRICE_NEGOTIATION'], unknown: ['PRICE_NEGOTIATION'], contains: '3,2 triệu' },
  { question: 'Để xe ở đâu?', topics: ['AMENITY:PARKING'], notContains: 'Quang Trung' },
];

const ALREADY_GOOD: Row[] = [
  { question: 'Giá thuê bao nhiêu?', topics: ['PRICE'], contains: '3,2 triệu/tháng' },
  { question: 'Đặt cọc mấy tháng?', topics: ['DEPOSIT'], contains: 'bằng 1 tháng tiền thuê' },
  { question: 'Tiền điện bao nhiêu một số?', topics: ['UTILITIES'], contains: '3.800 đ/kWh' },
  { question: 'Ở được mấy người?', topics: ['OCCUPANTS'], contains: '2 người' },
  { question: 'Địa chỉ ở đâu vậy?', topics: ['ADDRESS'], contains: 'Quang Trung' },
  { question: 'Khi nào vào ở được?', topics: ['AVAILABLE'], contains: '01/12/2026' },
  { question: 'Có máy lạnh không?', topics: ['AMENITY:AIR_CON'], contains: 'Điều hòa / Máy lạnh' },
  { question: 'Có cho nuôi mèo không?', topics: ['POLICY:PET'], unknown: ['POLICY:PET'] },
  { question: 'Có còn phòng không?', topics: ['AVAILABLE'] },
  { question: 'Ở đâu vậy, giá bao nhiêu?', topics: ['ADDRESS', 'PRICE'] },
];

describe('listing Q&A topic routing (regression table)', () => {
  it.each([...PREVIOUSLY_MISROUTED, ...ALREADY_GOOD])('$question -> $topics', ({ question, topics, unknown, contains, notContains }) => {
    const result = ask(question);
    expect(result.basis).not.toBe('SAFETY');
    expect(result.topics).toEqual(topics);
    if (unknown) expect(result.unknownTopics).toEqual(unknown);
    if (contains) expect(result.answer).toContain(contains);
    if (notContains) expect(result.answer).not.toContain(notContains);
  });

  it('adds a short safety tip to deposit answers', () => {
    expect(ask('Cọc trước bao nhiêu?').answer).toContain('chỉ nên đặt cọc sau khi đã xem phòng');
  });

  it('quotes the description for an extra topic when the landlord wrote about it', () => {
    const result = ask('Mùa mưa có ngập nước không?', { description: 'Phòng thoáng mát. Khu vực cao ráo, không bị ngập nước khi mưa.' });
    expect(result.topics).toEqual(['FLOOD']);
    expect(result.unknownTopics).toEqual([]);
    expect(result.answer).toContain('"Khu vực cao ráo, không bị ngập nước khi mưa"');
  });

  it('warns only when asked to transfer money or give a bank account before viewing', () => {
    for (const question of ['chuyển khoản cọc trước được không', 'cho xin số tài khoản', 'cọc online giữ chỗ', 'Cọc trước khi xem phòng được không?']) {
      expect(ask(question).basis).toBe('SAFETY');
    }
    const payment = ask('Đóng tiền phòng bằng chuyển khoản được không?');
    expect(payment.basis).not.toBe('SAFETY');
    expect(payment.topics).toEqual(['PAYMENT']);
  });
});
