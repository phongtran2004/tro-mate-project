import { Injectable, Logger } from '@nestjs/common';
import { ListingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ModerationResult } from '../../ai/services/ai-moderation.service';
import {
  describeDuplicates,
  DUPLICATE_FLAG,
  DuplicateCandidate,
  DuplicateMatch,
  DuplicateSubject,
  findDuplicates,
} from './duplicate-detector';

/** Chỉ so với tin đang chiếm chỗ hiển thị: tin đã ẩn, hết hạn hay bị từ chối không tính là trùng. */
const ACTIVE_STATUSES: ListingStatus[] = [ListingStatus.PUBLISHED, ListingStatus.PENDING];
/** Biên độ giá dùng để thu hẹp tập so sánh với tin của người đăng khác. */
const PRICE_BAND = 0.15;
const MAX_CANDIDATES = 400;

export interface DuplicateCheckInput extends DuplicateSubject {
  province?: string | null;
}

@Injectable()
export class DuplicateDetectionService {
  private readonly logger = new Logger(DuplicateDetectionService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tìm các tin đang hoạt động nghi trùng với tin đang được đăng hoặc chỉnh sửa. Lỗi truy vấn không
   * được chặn việc đăng tin: trả về danh sách rỗng và ghi nhật ký.
   */
  async check(input: DuplicateCheckInput): Promise<DuplicateMatch[]> {
    try {
      const otherPosters: Prisma.ListingWhereInput = {
        posterId: { not: input.posterId },
        rentalPrice: { gte: input.rentalPrice * (1 - PRICE_BAND), lte: input.rentalPrice * (1 + PRICE_BAND) },
        ...(input.province ? { room: { property: { province: input.province } } } : {}),
      };
      const rows = await this.prisma.listing.findMany({
        where: {
          status: { in: ACTIVE_STATUSES },
          ...(input.id ? { id: { not: input.id } } : {}),
          OR: [{ posterId: input.posterId }, otherPosters],
        },
        select: {
          id: true,
          posterId: true,
          roomId: true,
          title: true,
          description: true,
          rentalPrice: true,
          images: { select: { imageUrl: true } },
          room: { select: { area: true, property: { select: { latitude: true, longitude: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: MAX_CANDIDATES,
      });

      const candidates: DuplicateCandidate[] = rows.map((row) => ({
        id: row.id,
        posterId: row.posterId,
        roomId: row.roomId,
        title: row.title,
        description: row.description,
        rentalPrice: Number(row.rentalPrice),
        area: row.room?.area ?? null,
        latitude: row.room?.property?.latitude ?? null,
        longitude: row.room?.property?.longitude ?? null,
        imageUrls: row.images.map((image) => image.imageUrl),
      }));
      return findDuplicates(input, candidates);
    } catch (error: any) {
      this.logger.warn(`Duplicate check failed: ${error?.message}`);
      return [];
    }
  }
}

/**
 * Gộp kết quả kiểm tra trùng vào kết quả kiểm duyệt: gắn cờ, ghi chú cho quản trị viên và buộc duyệt
 * tay. Không đổi điểm tin cậy và không biến tin thành vi phạm: nếu AI đã từ chối thì vẫn từ chối, còn
 * tin sạch thì chỉ chuyển sang chờ duyệt.
 */
export function applyDuplicateFinding(moderation: ModerationResult, matches: DuplicateMatch[]): ModerationResult {
  if (matches.length === 0) return moderation;
  const note = describeDuplicates(matches);
  return {
    ...moderation,
    flags: moderation.flags.includes(DUPLICATE_FLAG) ? moderation.flags : [...moderation.flags, DUPLICATE_FLAG],
    summary: moderation.summary ? `${moderation.summary} ${note}` : note,
    needsManualReview: true,
  };
}
