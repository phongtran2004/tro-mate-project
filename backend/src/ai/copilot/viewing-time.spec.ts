import { describe, expect, it } from 'vitest';
import { describeViewingTime, parseViewingTime, resolveViewingTime } from './viewing-time';

// Thứ Tư 25/11/2026, 10:00 giờ Việt Nam
const NOW = new Date('2026-11-25T03:00:00.000Z');

/** Kết quả dạng "17:00 thứ Năm 26/11" để phép thử đọc được như người dùng đọc. */
const read = (message: string, now: Date = NOW): string | undefined => {
  const resolved = resolveViewingTime(parseViewingTime(message, now), now);
  return resolved ? describeViewingTime(resolved.at) : undefined;
};

describe('parseViewingTime', () => {
  it.each([
    ['đặt lịch xem phòng 2 lúc 5 giờ chiều mai', '17:00 thứ Năm 26/11'],
    ['xem phòng 1 chiều mai 5h', '17:00 thứ Năm 26/11'],
    ['hẹn xem phòng 1 sáng mai 9h30', '09:30 thứ Năm 26/11'],
    ['đặt lịch phòng 3 17:30 ngày 28/11', '17:30 thứ Bảy 28/11'],
    ['đặt lịch xem phòng 1 9 giờ sáng thứ bảy', '09:00 thứ Bảy 28/11'],
    ['xem phòng 2 tối nay 7 giờ rưỡi', '19:30 thứ Tư 25/11'],
    ['xem phòng 1 lúc 14h hôm nay', '14:00 thứ Tư 25/11'],
    ['hẹn xem phòng 1 8h tối mốt', '20:00 thứ Sáu 27/11'],
    ['dat lich xem phong 1 luc 5 gio chieu mai', '17:00 thứ Năm 26/11'],
    ['xem phòng 1 chủ nhật 10h', '10:00 Chủ nhật 29/11'],
    ['xem phòng 1 ngày 2 tháng 12 lúc 15h', '15:00 thứ Tư 02/12'],
    ['xem phòng 1 12 giờ trưa mai', '12:00 thứ Năm 26/11'],
    ['xem phòng 1 thứ hai tuần sau 9h sáng', '09:00 thứ Hai 30/11'],
    ['xem phòng 1 thứ bảy tuần sau 9h sáng', '09:00 thứ Bảy 05/12'],
  ])('%s -> %s', (message, expected) => {
    expect(read(message)).toBe(expected);
  });

  it('reads a bare afternoon hour as afternoon and says it was assumed', () => {
    const parsed = parseViewingTime('xem phòng 1 lúc 5 giờ mai', NOW);
    expect(parsed.clock).toEqual({ hour: 17, minute: 0 });
    expect(parsed.assumedPeriod).toBe(true);
    expect(parseViewingTime('xem phòng 1 lúc 9 giờ mai', NOW).clock).toEqual({ hour: 9, minute: 0 });
  });

  it('with only an hour, picks the next time that hour comes round', () => {
    expect(read('xem phòng 1 lúc 3 giờ chiều')).toBe('15:00 thứ Tư 25/11');
    // 9 giờ sáng hôm nay đã qua
    const resolved = resolveViewingTime(parseViewingTime('xem phòng 1 lúc 9 giờ sáng', NOW), NOW)!;
    expect(describeViewingTime(resolved.at)).toBe('09:00 thứ Năm 26/11');
    expect(resolved.assumedDay).toBe(true);
  });

  it('returns nothing to resolve when the message has a day but no hour', () => {
    const parsed = parseViewingTime('đặt lịch xem phòng 1 ngày mai', NOW);
    expect(parsed.day).toEqual({ year: 2026, month: 11, day: 26 });
    expect(parsed.clock).toBeUndefined();
    expect(resolveViewingTime(parsed, NOW)).toBeUndefined();
  });

  it('does not mistake a room number, a price or a date for an hour', () => {
    expect(parseViewingTime('đặt lịch xem phòng 2', NOW).clock).toBeUndefined();
    expect(parseViewingTime('phòng 3 triệu có giờ giấc tự do', NOW).clock).toBeUndefined();
    expect(parseViewingTime('xem phòng 1 ngày 28/11', NOW).clock).toBeUndefined();
  });

  it('"phòng thứ hai" is the second room, "thứ hai" alone is Monday', () => {
    const room = parseViewingTime('đặt lịch xem phòng thứ hai lúc 9h sáng mai', NOW);
    expect(room.weekdayOrdinals).toEqual([]);
    expect(room.day).toEqual({ year: 2026, month: 11, day: 26 });
    const monday = parseViewingTime('đặt lịch xem phòng 1 thứ hai lúc 9h sáng', NOW);
    expect(monday.weekdayOrdinals).toEqual([2]);
    expect(monday.day).toEqual({ year: 2026, month: 11, day: 30 });
  });

  it('"mốt" is the day after tomorrow but "một" is not', () => {
    expect(parseViewingTime('xem phòng 1 mốt', NOW).day).toEqual({ year: 2026, month: 11, day: 27 });
    expect(parseViewingTime('xem phòng một', NOW).day).toBeUndefined();
  });

  it('a date already past this year means next year', () => {
    expect(parseViewingTime('xem phòng 1 ngày 5/1 lúc 9h sáng', NOW).day).toEqual({ year: 2027, month: 1, day: 5 });
  });

  it('ignores impossible dates', () => {
    expect(parseViewingTime('xem phòng 1 ngày 31/2 lúc 9h sáng', NOW).day).toBeUndefined();
  });

  it('uses Vietnam time even when the server clock is still on the previous day', () => {
    // 23:30 UTC ngày 25/11 là 06:30 ngày 26/11 ở Việt Nam
    const lateUtc = new Date('2026-11-25T23:30:00.000Z');
    expect(read('xem phòng 1 lúc 5 giờ chiều mai', lateUtc)).toBe('17:00 thứ Sáu 27/11');
  });
});

describe('resolveViewingTime problems', () => {
  const problem = (message: string) => resolveViewingTime(parseViewingTime(message, NOW), NOW)?.problem;

  it('flags a time that has passed', () => {
    expect(problem('xem phòng 1 lúc 8 giờ sáng hôm nay')).toBe('PAST');
  });
  it('flags a time too close to now', () => {
    expect(problem('xem phòng 1 lúc 10h15 hôm nay')).toBe('TOO_SOON');
  });
  it('flags hours when nobody shows rooms', () => {
    expect(problem('xem phòng 1 lúc 11 giờ đêm mai')).toBe('OUTSIDE_HOURS');
    expect(problem('xem phòng 1 lúc 4 giờ sáng mai')).toBe('OUTSIDE_HOURS');
  });
  it('flags a date too far ahead', () => {
    expect(problem('xem phòng 1 ngày 15/2 lúc 9h sáng')).toBe('TOO_FAR');
  });
  it('accepts a normal request', () => {
    expect(problem('xem phòng 1 lúc 5 giờ chiều mai')).toBeUndefined();
  });
});
