import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ListingStatus, NotificationChannel, NotificationType, RoomStatus } from '@prisma/client';
import { ListingSnapshotService } from '../../discovery/snapshot/listing-snapshot.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RoomOccupancyService } from '../../properties/occupancy/room-occupancy.service';
import {
  askCutoff,
  askNotice,
  AVAILABILITY_BATCH,
  availabilityConfig,
  AvailabilityConfig,
  hiddenNotice,
  hideCutoff,
} from './availability-check';

interface ListingRow {
  id: string;
  title: string;
  posterId: string;
}

export interface AvailabilityAnswerResult {
  id: string;
  status: ListingStatus;
  availabilityConfirmedAt: Date | null;
  availabilityAskedAt: Date | null;
}

@Injectable()
export class AvailabilityCheckService {
  private readonly logger = new Logger(AvailabilityCheckService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly occupancy: RoomOccupancyService,
    private readonly snapshots?: ListingSnapshotService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async handleCron() {
    try {
      const result = await this.run();
      if (result.asked > 0 || result.hidden > 0) {
        this.logger.log(`Availability check: asked=${result.asked} hidden=${result.hidden}`);
      }
    } catch (err: any) {
      this.logger.error(`Availability check failed: ${err.message}`, err.stack);
    }
  }

  async run(
    now: Date = new Date(),
    config: AvailabilityConfig = availabilityConfig(),
  ): Promise<{ asked: number; hidden: number }> {
    if (!config.enabled) return { asked: 0, hidden: 0 };
    // Ẩn trước, hỏi sau: một tin không thể vừa được hỏi vừa bị ẩn trong cùng một lượt chạy
    const hidden = await this.hideUnanswered(now, config);
    const asked = await this.askDue(now, config);
    if (hidden > 0) this.snapshots?.invalidate();
    return { asked, hidden };
  }

  private async askDue(now: Date, config: AvailabilityConfig): Promise<number> {
    const cutoff = askCutoff(now, config);
    const due: ListingRow[] = await this.prisma.listing.findMany({
      where: {
        status: ListingStatus.PUBLISHED,
        availabilityAskedAt: null,
        OR: [
          { availabilityConfirmedAt: { lt: cutoff } },
          // Tin chưa từng được xác nhận: tính từ lúc tạo tin
          { availabilityConfirmedAt: null, createdAt: { lt: cutoff } },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: AVAILABILITY_BATCH,
      select: { id: true, title: true, posterId: true },
    });

    let asked = 0;
    for (const listing of due) {
      const claimed = await this.prisma.listing.updateMany({
        where: { id: listing.id, status: ListingStatus.PUBLISHED, availabilityAskedAt: null },
        data: { availabilityAskedAt: now },
      });
      if (claimed.count !== 1) continue;
      await this.notify(askNotice(listing, config));
      asked++;
    }
    return asked;
  }

  private async hideUnanswered(now: Date, config: AvailabilityConfig): Promise<number> {
    const unanswered: ListingRow[] = await this.prisma.listing.findMany({
      where: { status: ListingStatus.PUBLISHED, availabilityAskedAt: { lt: hideCutoff(now, config) } },
      orderBy: { availabilityAskedAt: 'asc' },
      take: AVAILABILITY_BATCH,
      select: { id: true, title: true, posterId: true },
    });

    let hidden = 0;
    for (const listing of unanswered) {
      // availabilityAskedAt được giữ lại: đó là dấu hiệu cho biết tin bị ẩn vì chưa trả lời,
      // nhờ vậy chủ trọ mở lại được bằng một lần xác nhận (xem answer).
      const claimed = await this.prisma.listing.updateMany({
        where: { id: listing.id, status: ListingStatus.PUBLISHED, availabilityAskedAt: { not: null } },
        data: { status: ListingStatus.HIDDEN },
      });
      if (claimed.count !== 1) continue;
      await this.notify(hiddenNotice(listing));
      hidden++;
    }
    return hidden;
  }

  /** Chủ trọ trả lời câu hỏi (hoặc chủ động xác nhận) cho một tin của mình. */
  async answer(listingId: string, userId: string, available: boolean, now: Date = new Date()): Promise<AvailabilityAnswerResult> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        posterId: true,
        status: true,
        expiredAt: true,
        rejectionReason: true,
        availabilityAskedAt: true,
        roomId: true,
        room: { select: { status: true } },
      },
    });
    if (!listing) throw new NotFoundException('Không tìm thấy tin đăng');
    if (listing.posterId !== userId) throw new ForbiddenException('Bạn không có quyền thao tác trên tin đăng này');

    const select = { id: true, status: true, availabilityConfirmedAt: true, availabilityAskedAt: true } as const;
    const isPublished = listing.status === ListingStatus.PUBLISHED;
    // Tin bị ẩn do không trả lời câu hỏi (không phải do quản trị viên ẩn, cũng chưa hết hạn)
    const isAutoHidden =
      listing.status === ListingStatus.HIDDEN &&
      listing.availabilityAskedAt !== null &&
      !listing.rejectionReason &&
      (!listing.expiredAt || listing.expiredAt > now);

    if (available) {
      if (!isPublished && !isAutoHidden)
        throw new BadRequestException('Chỉ xác nhận được cho tin đang hiển thị hoặc tin tạm ẩn do chưa xác nhận còn phòng');
      if (listing.room?.status === RoomStatus.OCCUPIED)
        throw new BadRequestException('Phòng đang được ghi nhận là có người thuê. Hãy ghi nhận trả phòng trước.');
      // Điều kiện trạng thái trong câu cập nhật chặn trường hợp quản trị viên vừa ẩn tin ở giữa hai bước
      const updated = await this.prisma.listing.updateMany({
        where: { id: listingId, status: listing.status },
        data: { status: ListingStatus.PUBLISHED, availabilityConfirmedAt: now, availabilityAskedAt: null },
      });
      if (updated.count !== 1) throw new BadRequestException('Tin đăng vừa thay đổi trạng thái, vui lòng tải lại trang');
      if (isAutoHidden) this.snapshots?.invalidate();
    } else {
      if (!isPublished && !isAutoHidden)
        throw new BadRequestException('Tin này không ở trạng thái đang hiển thị');
      // Phòng đã có người thuê: ghi nhận trên phòng như mọi cách chốt thuê khác (ẩn tin, tắt tự đăng lại,
      // xóa câu hỏi đang chờ, hủy lịch xem phòng sắp tới của khách)
      await this.occupancy.occupy(listing.roomId, userId, { now });
    }
    return this.prisma.listing.findUniqueOrThrow({ where: { id: listingId }, select });
  }

  private async notify(notice: ReturnType<typeof askNotice>): Promise<void> {
    try {
      await this.prisma.notification.create({
        data: { ...notice, type: NotificationType.LISTING, channel: NotificationChannel.IN_APP },
      });
    } catch (err: any) {
      this.logger.warn(`Failed to store availability notification: ${err.message}`);
    }
  }
}
