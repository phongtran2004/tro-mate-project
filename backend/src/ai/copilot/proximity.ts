/**
 * Nhắc khoảng cách ở mức câu trả lời.
 *
 * Trợ lý vẫn gợi ý đúng khu vực người dùng hỏi (ví dụ đang ở TP.HCM nhưng hỏi phòng Hà Nội: có thể họ sắp
 * chuyển đến), nhưng chủ động nói rõ các phòng cách vị trí hiện tại bao xa và gợi ý tìm quanh chỗ đang ở.
 * Thẻ phòng vẫn có cảnh báo riêng (FAR_FROM_USER_KM); đây là lời nhắc tổng quát đặt ở đầu câu trả lời.
 */

/** Từ mức này trở lên coi là "khác thành phố": nhắc mạnh và hỏi lại ý định. */
export const OTHER_CITY_KM = 40;

export interface ShownPlace {
  /** Khoảng cách từ vị trí hiện tại của người dùng (km). */
  distanceFromUserKm?: number;
  province: string;
}

export interface ProximityReminder {
  message: string;
  quickReply: string;
}

function km(value: number): string {
  if (value >= 100) return `${Math.round(value / 10) * 10}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return String(Math.round(value * 10) / 10).replace('.', ',');
}

/**
 * Trả về lời nhắc khi MỌI phòng được gợi ý đều cách người dùng xa hơn ngưỡng; null khi có ít nhất một phòng ở gần
 * (khi đó cảnh báo trên từng thẻ là đủ) hoặc khi không biết vị trí người dùng.
 */
export function proximityReminder(shown: ShownPlace[], farKm: number): ProximityReminder | null {
  const distances = shown.map((item) => item.distanceFromUserKm).filter((d): d is number => d !== undefined);
  if (distances.length === 0 || distances.length !== shown.length) return null;
  const nearest = Math.min(...distances);
  if (nearest <= farKm) return null;

  const provinces = [...new Set(shown.map((item) => item.province).filter(Boolean))];
  const where = provinces.length === 1 ? `ở **${provinces[0]}**` : 'dưới đây';
  if (nearest >= OTHER_CITY_KM) {
    return {
      message: `📍 **Lưu ý:** các phòng ${where} cách vị trí hiện tại của bạn khoảng **${km(nearest)} km**. Mình vẫn gợi ý theo đúng khu vực bạn hỏi, phù hợp nếu bạn sắp chuyển đến đó. Nếu bạn muốn ở gần chỗ đang ở, bấm **"Tìm phòng gần tôi"** nhé.`,
      quickReply: 'Tìm phòng gần tôi',
    };
  }
  const farthest = Math.max(...distances);
  const range = farthest - nearest < 1 ? `khoảng **${km(nearest)} km**` : `từ **${km(nearest)}** đến **${km(farthest)} km**`;
  return {
    message: `📍 **Lưu ý:** các phòng ${where} cách vị trí hiện tại của bạn ${range}, khá xa để đi lại hằng ngày.`,
    quickReply: 'Tìm phòng gần tôi',
  };
}
