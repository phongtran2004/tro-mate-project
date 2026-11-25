/**
 * Quy tắc tự động cho lịch hẹn xem phòng (không dùng AI):
 *   - Lịch đã xác nhận được nhắc một lần cho cả hai bên khi còn không quá REMINDER_LEAD_HOURS giờ.
 *   - Lịch chờ xác nhận mà đã qua giờ hẹn thì tự hủy, vì buổi xem phòng đó không thể diễn ra nữa.
 * Phần này chỉ chứa hàm thuần để kiểm thử được mà không cần cơ sở dữ liệu.
 */

export const REMINDER_LEAD_HOURS = 24;
/** Mỗi lượt chạy chỉ xử lý chừng này lịch; phần còn lại để lượt sau. */
export const AUTOMATION_BATCH = 100;

export const APPOINTMENT_REMINDER = 'APPOINTMENT_REMINDER';
export const APPOINTMENT_EXPIRED = 'APPOINTMENT_EXPIRED';

const HOUR_MS = 60 * 60 * 1000;

export interface AppointmentView {
  scheduledAt: Date;
  listingId: string;
  listingTitle: string;
  renterId: string;
  renterName: string;
  posterId: string;
}

export interface AutomationNotice {
  userId: string;
  category: string;
  title: string;
  content: string;
  referenceId: string;
  actionUrl: string;
}

/** Khoảng thời gian chứa các lịch cần nhắc ở thời điểm `now`. */
export function reminderWindow(now: Date): { after: Date; until: Date } {
  return { after: now, until: new Date(now.getTime() + REMINDER_LEAD_HOURS * HOUR_MS) };
}

/** Giờ hẹn theo giờ Việt Nam, ví dụ "14:30 ngày 27/11/2026". */
export function formatAppointmentTime(at: Date): string {
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')} ngày ${get('day')}/${get('month')}/${get('year')}`;
}

/** "còn khoảng 3 giờ", "còn khoảng 45 phút": người đọc cần biết gấp đến mức nào. */
export function timeLeft(at: Date, now: Date): string {
  const minutes = Math.max(1, Math.round((at.getTime() - now.getTime()) / 60000));
  if (minutes < 60) return `còn khoảng ${minutes} phút`;
  return `còn khoảng ${Math.round(minutes / 60)} giờ`;
}

export function reminderNotices(appointment: AppointmentView, now: Date): AutomationNotice[] {
  const when = formatAppointmentTime(appointment.scheduledAt);
  const left = timeLeft(appointment.scheduledAt, now);
  return [
    {
      userId: appointment.renterId,
      category: APPOINTMENT_REMINDER,
      title: 'Nhắc lịch xem phòng',
      content: `Bạn có lịch xem phòng "${appointment.listingTitle}" lúc ${when} (${left}). Nếu không đi được, hãy hủy lịch để chủ trọ sắp xếp cho người khác.`,
      referenceId: appointment.listingId,
      actionUrl: `/phong-tro/${appointment.listingId}`,
    },
    {
      userId: appointment.posterId,
      category: APPOINTMENT_REMINDER,
      title: 'Nhắc lịch khách xem phòng',
      content: `${appointment.renterName} sẽ đến xem phòng "${appointment.listingTitle}" lúc ${when} (${left}).`,
      referenceId: appointment.listingId,
      actionUrl: '/quan-ly/lich-hen',
    },
  ];
}

export function expiryNotices(appointment: AppointmentView): AutomationNotice[] {
  const when = formatAppointmentTime(appointment.scheduledAt);
  return [
    {
      userId: appointment.renterId,
      category: APPOINTMENT_EXPIRED,
      title: 'Lịch xem phòng đã tự hủy',
      content: `Chủ trọ chưa xác nhận lịch xem phòng "${appointment.listingTitle}" lúc ${when} và giờ hẹn đã qua, nên lịch được hủy. Bạn có thể đặt một giờ khác hoặc gọi trực tiếp cho chủ trọ.`,
      referenceId: appointment.listingId,
      actionUrl: `/phong-tro/${appointment.listingId}`,
    },
    {
      userId: appointment.posterId,
      category: APPOINTMENT_EXPIRED,
      title: 'Bạn đã bỏ lỡ một yêu cầu xem phòng',
      content: `${appointment.renterName} muốn xem phòng "${appointment.listingTitle}" lúc ${when} nhưng yêu cầu chưa được xác nhận trước giờ hẹn nên đã tự hủy. Bạn có thể liên hệ lại khách trong mục Khách hàng.`,
      referenceId: appointment.listingId,
      actionUrl: '/quan-ly/khach-hang',
    },
  ];
}

export const EXPIRY_NOTE = 'Hệ thống tự hủy: quá giờ hẹn mà chưa được chủ trọ xác nhận.';

/** Ghi chú của lịch bị tự hủy: giữ lời nhắn của khách, thêm lý do hủy (cột note tối đa 1000 ký tự). */
export function expiredNote(existing: string | null | undefined): string {
  if (!existing) return EXPIRY_NOTE;
  if (existing.includes(EXPIRY_NOTE)) return existing;
  return `${existing} | ${EXPIRY_NOTE}`.slice(0, 1000);
}
