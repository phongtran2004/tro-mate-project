/**
 * Quy tắc ghi nhận cho thuê và trả phòng (phần hàm thuần, kiểm thử được mà không cần cơ sở dữ liệu).
 *
 * Phòng có hai trạng thái: VACANT (trống) và OCCUPIED (đang cho thuê). Chủ trọ ghi nhận phòng đã cho
 * thuê theo một trong ba cách: chốt một khách trong sổ khách hàng, trả lời "đã cho thuê" trên tin đăng,
 * hoặc đánh dấu trực tiếp trên phòng. Cả ba cùng đi qua RoomOccupancyService.occupy, nên hệ quả luôn
 * giống nhau:
 *   - phòng chuyển sang đang cho thuê, ghi lại ngày bắt đầu;
 *   - mọi tin đang hiển thị của phòng bị ẩn, không tự đăng lại và không còn câu hỏi "còn phòng" đang chờ;
 *   - lịch xem phòng sắp tới của các khách khác bị hủy và từng khách nhận được thông báo.
 * Khi khách trả phòng, phòng về trạng thái trống; chủ trọ đăng lại tin cũ hoặc đăng tin mới.
 */
import { ViewingAppointmentStatus } from '@prisma/client';
import { AutomationNotice, formatAppointmentTime } from '../../engagement/leads/appointment-automation';

export const ROOM_RENTED = 'ROOM_RENTED';

/** Lý do ghi vào lịch sử kiểm duyệt khi tin bị ẩn vì phòng đã cho thuê (do chủ trọ, không phải quản trị viên). */
export const RENTED_HIDE_REASON = 'Chủ trọ ghi nhận phòng đã cho thuê';

export const RENTED_CANCEL_NOTE = 'Hệ thống tự hủy: phòng đã được cho thuê.';

/** Lịch hẹn còn mở: chưa diễn ra hoặc chưa được đóng lại. */
export const OPEN_APPOINTMENT_STATUSES: ViewingAppointmentStatus[] = [
  ViewingAppointmentStatus.PENDING,
  ViewingAppointmentStatus.CONFIRMED,
];

/** Ghi chú của lịch bị hủy vì phòng đã cho thuê: giữ lời nhắn của khách, thêm lý do (cột note tối đa 1000 ký tự). */
export function rentedCancelNote(existing: string | null | undefined): string {
  if (!existing) return RENTED_CANCEL_NOTE;
  if (existing.includes(RENTED_CANCEL_NOTE)) return existing;
  return `${existing} | ${RENTED_CANCEL_NOTE}`.slice(0, 1000);
}

export interface CancelledViewing {
  renterId: string;
  listingId: string;
  listingTitle: string;
  scheduledAt: Date;
}

/** Thông báo cho khách có lịch xem phòng bị hủy vì phòng vừa được cho thuê. */
export function roomRentedNotice(viewing: CancelledViewing): AutomationNotice {
  const when = formatAppointmentTime(viewing.scheduledAt);
  return {
    userId: viewing.renterId,
    category: ROOM_RENTED,
    title: 'Phòng bạn hẹn xem đã được cho thuê',
    content: `Chủ trọ đã cho thuê phòng "${viewing.listingTitle}", nên lịch xem phòng lúc ${when} được hủy. Bạn có thể tìm các phòng tương tự trên Trọ Mate.`,
    referenceId: viewing.listingId,
    actionUrl: '/phong-tro',
  };
}
