import { ForbiddenException } from '@nestjs/common';
import { ListingStatus } from '@prisma/client';
import type { ModerationResult } from '../ai/services/ai-moderation.service';

/** Cờ vi phạm nghiêm trọng: chỉ cần xuất hiện một cờ là tin bị từ chối. */
export const SEVERE_MODERATION_FLAGS: readonly string[] = [
  'SENSITIVE_CONTENT',
  'PROFANITY',
  'GAMBLING',
  'FRAUD_SCAM',
  'PRICE_ANOMALY_TOO_LOW',
  'PRICE_ANOMALY_TOO_HIGH',
  'VIOLATING_VIDEO',
  'UNRELATED_VIDEO',
];

/** Dưới ngưỡng này tin không được xuất bản. */
export const MIN_PUBLISHABLE_TRUST_SCORE = 60;

/**
 * Quy tắc duy nhất quyết định một kết quả kiểm duyệt có bị coi là vi phạm hay không.
 * Dùng chung cho lúc tạo tin và lúc chỉnh sửa tin để hai luồng không lệch nhau.
 */
export function isModerationViolating(result: ModerationResult): boolean {
  return Boolean(
    result.autoReject ||
      result.riskLevel === 'HIGH' ||
      result.riskLevel === 'CRITICAL' ||
      (result.trustScore !== undefined &&
        result.trustScore < MIN_PUBLISHABLE_TRUST_SCORE) ||
      result.flags?.some((flag) => SEVERE_MODERATION_FLAGS.includes(flag)),
  );
}

/** Các trường nội dung mà nếu chủ trọ thay đổi thì tin phải được kiểm duyệt lại. */
export const MODERATED_CONTENT_FIELDS = [
  'title',
  'description',
  'rentalPrice',
  'deposit',
  'images',
  'videoUrl',
] as const;

export function hasModeratedContentChange(dto: Record<string, unknown>): boolean {
  return MODERATED_CONTENT_FIELDS.some((field) => dto[field] !== undefined);
}

export interface OwnerStatusChangeContext {
  currentStatus: ListingStatus;
  /** Tin đang ẩn do quản trị viên / xử lý khiếu nại, không phải do chủ trọ tự ẩn. */
  hiddenByModeration: boolean;
}

/**
 * Chủ trọ chỉ được tự đổi trạng thái theo hai hướng:
 *   - PUBLISHED -> HIDDEN: tạm ẩn tin của mình;
 *   - HIDDEN (tự ẩn) hoặc EXPIRED -> PUBLISHED: đăng lại.
 * Mọi hướng khác (đặc biệt là tự đưa tin REJECTED hoặc tin bị quản trị viên ẩn trở lại
 * PUBLISHED) đều bị từ chối: tin bị từ chối chỉ quay lại sàn sau khi sửa nội dung và qua
 * kiểm duyệt lại, tin bị ẩn do vi phạm chỉ quản trị viên mới khôi phục được.
 */
export function assertOwnerStatusChange(
  target: ListingStatus,
  context: OwnerStatusChangeContext,
): void {
  const { currentStatus, hiddenByModeration } = context;
  if (target === currentStatus) return;

  if (target === ListingStatus.HIDDEN) {
    if (currentStatus === ListingStatus.PUBLISHED) return;
    throw new ForbiddenException('Chỉ có thể tạm ẩn tin đang hiển thị');
  }

  if (target === ListingStatus.PUBLISHED) {
    if (currentStatus === ListingStatus.REJECTED) {
      throw new ForbiddenException(
        'Tin đăng đã bị từ chối. Vui lòng chỉnh sửa nội dung để hệ thống kiểm duyệt lại.',
      );
    }
    if (currentStatus === ListingStatus.HIDDEN && hiddenByModeration) {
      throw new ForbiddenException(
        'Tin đăng đang bị tạm ẩn do vi phạm. Vui lòng liên hệ quản trị viên để được xem xét khôi phục.',
      );
    }
    if (
      currentStatus === ListingStatus.HIDDEN ||
      currentStatus === ListingStatus.EXPIRED
    ) {
      return;
    }
    throw new ForbiddenException('Tin đăng ở trạng thái hiện tại không thể tự đăng lại');
  }

  throw new ForbiddenException(
    'Chỉ quản trị viên mới được chuyển tin đăng sang trạng thái này',
  );
}
