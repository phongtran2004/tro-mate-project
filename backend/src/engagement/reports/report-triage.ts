import { ListingStatus, ReportReason } from '@prisma/client';
import { hasAnyPhrase, toWords } from '../../ai/copilot/text';

/**
 * Phân loại mức ưu tiên của khiếu nại cho quản trị viên.
 *
 * Hàm thuần, tính bằng quy tắc trên dữ liệu có thật (lý do, nội dung phản ánh, số người cùng phản ánh,
 * lịch sử của người đăng và người phản ánh, điểm kiểm duyệt của tin). Mỗi điểm cộng/trừ đều đi kèm một
 * dòng căn cứ để quản trị viên hiểu vì sao khiếu nại được xếp trước. Hệ thống chỉ gợi ý thứ tự và
 * hướng xử lý; quyết định hạ tin hay bác bỏ vẫn thuộc về quản trị viên.
 */

export type TriagePriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface TriageInput {
  reason: ReportReason;
  description: string;
  listing: {
    status: ListingStatus;
    aiTrustScore?: number | null;
    aiFlags?: string[];
    isVerified?: boolean;
  };
  /** Số người KHÁC cũng đang phản ánh tin này (khiếu nại chờ xử lý). */
  otherPendingReporters: number;
  /** Số khiếu nại đã được chấp thuận trước đây đối với các tin của cùng người đăng. */
  posterUpheldReports: number;
  /** Lịch sử của người phản ánh: số khiếu nại đã bị bác bỏ và đã được chấp thuận. */
  reporterRejected: number;
  reporterUpheld: number;
}

export interface Triage {
  priority: TriagePriority;
  score: number;
  /** Các căn cứ dẫn tới mức ưu tiên, theo thứ tự quan trọng. */
  reasons: string[];
  suggestion: string;
}

const REASON_WEIGHT: Record<ReportReason, number> = {
  FAKE_LISTING: 40,
  FAKE_PHOTOS: 25,
  ALREADY_RENTED: 20,
  WRONG_INFO: 15,
  WRONG_ADDRESS: 15,
  DUPLICATED: 15,
  UNREACHABLE: 15,
  MAP_ERROR: 10,
  OTHER: 10,
};

/** Dấu hiệu người phản ánh đã (hoặc suýt) mất tiền: việc cần xử lý ngay. */
const MONEY_LOSS_PHRASES = [
  'da chuyen khoan', 'da chuyen tien', 'da coc', 'da dat coc', 'mat coc', 'mat tien', 'khong tra coc',
  'khong tra lai coc', 'khong hoan coc', 'chiem doat', 'lua dao', 'lua tien', 'bi lua', 'chan so', 'chan zalo',
  'bi chan', 'doi chuyen khoan truoc', 'bat chuyen khoan truoc', 'yeu cau chuyen khoan', 'yeu cau coc truoc',
];

const HIGH_THRESHOLD = 60;
const MEDIUM_THRESHOLD = 35;
const INACTIVE_STATUSES: ListingStatus[] = [ListingStatus.HIDDEN, ListingStatus.REJECTED, ListingStatus.EXPIRED];

const SUGGESTION_BY_REASON: Record<ReportReason, string> = {
  FAKE_LISTING: 'Tạm ẩn tin trong lúc xác minh và liên hệ người đăng yêu cầu chứng minh quyền cho thuê.',
  FAKE_PHOTOS: 'So ảnh của tin với ảnh xác thực (nếu có) và yêu cầu người đăng bổ sung ảnh thật.',
  ALREADY_RENTED: 'Gọi người đăng xác nhận phòng còn trống; nếu đã cho thuê thì hạ tin.',
  WRONG_INFO: 'Đối chiếu giá, diện tích và tiện ích trong tin với phản ánh; yêu cầu người đăng sửa.',
  WRONG_ADDRESS: 'Kiểm tra địa chỉ và vị trí trên bản đồ của tin; yêu cầu người đăng sửa.',
  MAP_ERROR: 'Kiểm tra vị trí ghim trên bản đồ so với địa chỉ ghi trong tin.',
  DUPLICATED: 'So với các tin khác của cùng người đăng và các tin cùng địa điểm; giữ lại một tin.',
  UNREACHABLE: 'Gọi thử số liên hệ của tin; nếu không liên lạc được thì tạm ẩn tin.',
  OTHER: 'Đọc nội dung phản ánh và xem tin để quyết định.',
};

export function triageReport(input: TriageInput): Triage {
  const reasons: string[] = [];
  let score = REASON_WEIGHT[input.reason] ?? 10;
  if (input.reason === ReportReason.FAKE_LISTING) reasons.push('Lý do thuộc nhóm nghiêm trọng nhất: lừa đảo / phòng ảo');

  const mentionsMoneyLoss = hasAnyPhrase(toWords(input.description), MONEY_LOSS_PHRASES);
  // Người phản ánh nói tới tiền cọc hoặc lừa đảo thì xét như khiếu nại lừa đảo, dù họ chọn lý do nào
  const fraudLike = input.reason === ReportReason.FAKE_LISTING || mentionsMoneyLoss;
  if (mentionsMoneyLoss) {
    score += 25;
    reasons.unshift('Nội dung phản ánh nhắc tới việc chuyển tiền, mất cọc hoặc bị lừa');
  }

  if (input.otherPendingReporters > 0) {
    score += Math.min(30, input.otherPendingReporters * 15);
    reasons.push(`Có thêm ${input.otherPendingReporters} người khác đang phản ánh cùng tin này`);
  }

  if (input.posterUpheldReports > 0) {
    score += Math.min(20, input.posterUpheldReports * 10);
    reasons.push(`Người đăng đã có ${input.posterUpheldReports} khiếu nại được chấp thuận trước đây`);
  }

  const trust = input.listing.aiTrustScore;
  if (trust != null && trust < 70) {
    score += 10;
    reasons.push(`Điểm tin cậy của tin thấp (${trust}/100)`);
  }
  if (input.reason === ReportReason.DUPLICATED && input.listing.aiFlags?.includes('DUPLICATE_SUSPECTED')) {
    score += 10;
    reasons.push('Hệ thống cũng đã gắn cờ nghi trùng cho tin này');
  }

  if (input.listing.isVerified && !fraudLike) {
    score -= 10;
    reasons.push('Tin đã được xác thực chính chủ');
  }

  // Người phản ánh nhiều lần sai và chưa lần nào đúng: giảm ưu tiên, không bỏ qua
  if (input.reporterRejected >= 3 && input.reporterUpheld === 0) {
    score -= 15;
    reasons.push(`Người phản ánh có ${input.reporterRejected} khiếu nại trước đây đều bị bác bỏ`);
  }

  score = Math.max(mentionsMoneyLoss ? MEDIUM_THRESHOLD : 0, Math.min(100, score));

  if (INACTIVE_STATUSES.includes(input.listing.status)) {
    return {
      priority: 'LOW',
      score,
      reasons: ['Tin đã không còn hiển thị trên sàn', ...reasons],
      suggestion: 'Tin đã bị ẩn, bị từ chối hoặc hết hạn: có thể đóng khiếu nại và ghi chú lại kết quả.',
    };
  }

  const priority: TriagePriority = score >= HIGH_THRESHOLD ? 'HIGH' : score >= MEDIUM_THRESHOLD ? 'MEDIUM' : 'LOW';
  if (reasons.length === 0) reasons.push('Chưa có dấu hiệu nào làm tăng mức ưu tiên');
  return { priority, score, reasons, suggestion: SUGGESTION_BY_REASON[input.reason] ?? SUGGESTION_BY_REASON.OTHER };
}

const PRIORITY_ORDER: Record<TriagePriority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

/** Thứ tự hàng chờ: ưu tiên cao trước, cùng mức thì điểm cao trước, rồi khiếu nại chờ lâu hơn trước. */
export function compareTriaged(
  a: { triage?: Triage; createdAt: Date },
  b: { triage?: Triage; createdAt: Date },
): number {
  const rank = (row: { triage?: Triage }) => (row.triage ? PRIORITY_ORDER[row.triage.priority] : 3);
  return (
    rank(a) - rank(b) ||
    (b.triage?.score ?? 0) - (a.triage?.score ?? 0) ||
    a.createdAt.getTime() - b.createdAt.getTime()
  );
}
