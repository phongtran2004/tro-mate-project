import { describe, expect, it } from 'vitest';
import { proximityReminder } from './proximity';

const FAR = 8;

describe('proximityReminder: nhắc khoảng cách ở đầu câu trả lời', () => {
  it('đang ở TP.HCM hỏi phòng Hà Nội: vẫn gợi ý nhưng nhắc rõ khác thành phố', () => {
    const note = proximityReminder(
      [
        { distanceFromUserKm: 1138.4, province: 'Hà Nội' },
        { distanceFromUserKm: 1142.9, province: 'Hà Nội' },
      ],
      FAR,
    );
    expect(note?.message).toContain('Hà Nội');
    expect(note?.message).toContain('1.140 km');
    expect(note?.message).toContain('sắp chuyển đến');
    expect(note?.quickReply).toBe('Tìm phòng gần tôi');
  });

  it('cùng thành phố nhưng xa (10–15 km): nhắc khoảng cách để đi lại', () => {
    const note = proximityReminder(
      [
        { distanceFromUserKm: 10.2, province: 'TP. Hồ Chí Minh' },
        { distanceFromUserKm: 14.6, province: 'TP. Hồ Chí Minh' },
      ],
      FAR,
    );
    expect(note?.message).toContain('từ **10,2** đến **14,6 km**');
    expect(note?.message).toContain('khá xa');
  });

  it('có ít nhất một phòng ở gần: không nhắc chung (cảnh báo trên từng thẻ là đủ)', () => {
    expect(
      proximityReminder(
        [
          { distanceFromUserKm: 2, province: 'TP. Hồ Chí Minh' },
          { distanceFromUserKm: 20, province: 'TP. Hồ Chí Minh' },
        ],
        FAR,
      ),
    ).toBeNull();
  });

  it('không biết vị trí người dùng: không nhắc', () => {
    expect(proximityReminder([{ province: 'Hà Nội' }], FAR)).toBeNull();
    expect(proximityReminder([], FAR)).toBeNull();
  });
});
