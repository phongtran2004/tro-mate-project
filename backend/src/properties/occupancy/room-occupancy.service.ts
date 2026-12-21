import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  LeadStatus,
  ListingStatus,
  NotificationChannel,
  NotificationType,
  Prisma,
  RoomStatus,
  ViewingAppointmentStatus,
} from '@prisma/client';
import { ListingSnapshotService } from '../../discovery/snapshot/listing-snapshot.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  OPEN_APPOINTMENT_STATUSES,
  RENTED_HIDE_REASON,
  rentedCancelNote,
  roomRentedNotice,
} from './room-occupancy';

const ROOM_STATE = { id: true, roomNumber: true, status: true, occupiedAt: true } as const;

export type RoomState = Prisma.RoomGetPayload<{ select: typeof ROOM_STATE }>;

export interface OccupyResult {
  room: RoomState;
  /** Các tin đang hiển thị đã được ẩn vì phòng không còn trống. */
  hiddenListingIds: string[];
  /** Số lịch xem phòng sắp tới của khách khác đã bị hủy. */
  cancelledAppointments: number;
}

export interface VacateResult {
  room: RoomState;
  /** Tin gần nhất của phòng, để giao diện gợi ý đăng lại sau khi khách trả phòng. */
  latestListing: { id: string; title: string; status: ListingStatus } | null;
}

export interface OccupyOptions {
  /** Khách được chốt thuê (khi chủ trọ chốt từ sổ khách hàng). */
  leadId?: string;
  now?: Date;
}

/**
 * Ghi nhận phòng đã cho thuê và khách trả phòng. Mọi thay đổi của một lần ghi nhận nằm trong một giao
 * tác: hoặc tất cả cùng có hiệu lực, hoặc không có thay đổi nào (xem quy tắc ở room-occupancy.ts).
 */
@Injectable()
export class RoomOccupancyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots?: ListingSnapshotService,
  ) {}

  async occupy(roomId: string, ownerId: string, options: OccupyOptions = {}): Promise<OccupyResult> {
    const now = options.now ?? new Date();
    const result = await this.prisma.$transaction(
      async (tx) => {
        await this.findOwnedRoom(tx, roomId, ownerId);
        // Điều kiện "đang trống" giữ nguyên ngày bắt đầu khi phòng đã được ghi nhận trước đó
        await tx.room.updateMany({
          where: { id: roomId, status: RoomStatus.VACANT },
          data: { status: RoomStatus.OCCUPIED, occupiedAt: now },
        });
        if (options.leadId) await this.closeWonLead(tx, options.leadId, roomId, now);
        const hiddenListingIds = await this.hideRoomListings(tx, roomId);
        const cancelledAppointments = await this.cancelOtherViewings(tx, roomId, options.leadId, now);
        const room = await tx.room.findUniqueOrThrow({ where: { id: roomId }, select: ROOM_STATE });
        return { room, hiddenListingIds, cancelledAppointments };
      },
      { timeout: 15000 },
    );
    if (result.hiddenListingIds.length > 0) this.snapshots?.invalidate();
    return result;
  }

  async vacate(roomId: string, ownerId: string): Promise<VacateResult> {
    return this.prisma.$transaction(async (tx) => {
      const room = await this.findOwnedRoom(tx, roomId, ownerId);
      if (room.status !== RoomStatus.OCCUPIED)
        throw new BadRequestException('Phòng này đang trống nên không có khách để trả phòng');
      const updated = await tx.room.updateMany({
        where: { id: roomId, status: RoomStatus.OCCUPIED },
        data: { status: RoomStatus.VACANT, occupiedAt: null },
      });
      if (updated.count !== 1) throw new BadRequestException('Phòng vừa thay đổi trạng thái, vui lòng tải lại trang');
      const state = await tx.room.findUniqueOrThrow({ where: { id: roomId }, select: ROOM_STATE });
      const latestListing = await tx.listing.findFirst({
        where: { roomId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, status: true },
      });
      return { room: state, latestListing };
    });
  }

  private async findOwnedRoom(tx: Prisma.TransactionClient, roomId: string, ownerId: string): Promise<RoomState> {
    const room = await tx.room.findUnique({
      where: { id: roomId },
      select: { ...ROOM_STATE, property: { select: { ownerId: true } } },
    });
    if (!room) throw new NotFoundException('Không tìm thấy thông tin phòng');
    if (room.property.ownerId !== ownerId) throw new ForbiddenException('Bạn không có quyền quản lý phòng này');
    return { id: room.id, roomNumber: room.roomNumber, status: room.status, occupiedAt: room.occupiedAt };
  }

  /** Khách được chốt: chuyển sang "đã chốt thuê" và đóng lịch xem phòng còn mở của khách đó. */
  private async closeWonLead(tx: Prisma.TransactionClient, leadId: string, roomId: string, now: Date) {
    const lead = await tx.lead.findUnique({
      where: { id: leadId },
      select: { id: true, listing: { select: { roomId: true } } },
    });
    if (!lead || lead.listing.roomId !== roomId)
      throw new BadRequestException('Khách này không liên hệ về phòng đang được ghi nhận cho thuê');
    await tx.lead.update({ where: { id: leadId }, data: { status: LeadStatus.RENTED, lastInteractionAt: now } });
    await tx.viewingAppointment.updateMany({
      where: { leadId, status: { in: OPEN_APPOINTMENT_STATUSES } },
      data: { status: ViewingAppointmentStatus.COMPLETED },
    });
  }

  /** Ẩn mọi tin đang hiển thị của phòng; tin nào của phòng cũng thôi tự đăng lại và thôi chờ câu trả lời "còn phòng". */
  private async hideRoomListings(tx: Prisma.TransactionClient, roomId: string): Promise<string[]> {
    const visible = await tx.listing.findMany({
      where: { roomId, status: ListingStatus.PUBLISHED },
      select: { id: true },
    });
    const ids = visible.map((listing) => listing.id);
    if (ids.length > 0) {
      await tx.listing.updateMany({
        where: { id: { in: ids }, status: ListingStatus.PUBLISHED },
        data: { status: ListingStatus.HIDDEN },
      });
      // moderatorId để trống: tin do chủ trọ ẩn nên chủ trọ tự đăng lại được (xem isHiddenByModeration)
      await tx.listingModerationHistory.createMany({
        data: ids.map((listingId) => ({
          listingId,
          moderatorId: null,
          action: 'HIDE',
          oldStatus: ListingStatus.PUBLISHED,
          newStatus: ListingStatus.HIDDEN,
          reason: RENTED_HIDE_REASON,
        })),
      });
    }
    await tx.listing.updateMany({
      where: { roomId, OR: [{ autoRepostEnabled: true }, { availabilityAskedAt: { not: null } }] },
      data: { autoRepostEnabled: false, availabilityAskedAt: null },
    });
    return ids;
  }

  /**
   * Lịch xem phòng sắp tới của các khách khác không thể diễn ra nữa: hủy lịch, chuyển khách sang
   * "không phù hợp" như khi lịch bị hủy theo cách thông thường, và báo cho từng khách.
   */
  private async cancelOtherViewings(
    tx: Prisma.TransactionClient,
    roomId: string,
    wonLeadId: string | undefined,
    now: Date,
  ): Promise<number> {
    const open = await tx.viewingAppointment.findMany({
      where: {
        status: { in: OPEN_APPOINTMENT_STATUSES },
        scheduledAt: { gte: now },
        lead: { listing: { roomId }, ...(wonLeadId ? { id: { not: wonLeadId } } : {}) },
      },
      select: {
        id: true,
        note: true,
        scheduledAt: true,
        leadId: true,
        lead: { select: { userId: true, listing: { select: { id: true, title: true } } } },
      },
    });
    if (open.length === 0) return 0;

    for (const appointment of open) {
      await tx.viewingAppointment.update({
        where: { id: appointment.id },
        data: { status: ViewingAppointmentStatus.CANCELLED, note: rentedCancelNote(appointment.note) },
      });
    }
    await tx.lead.updateMany({
      where: { id: { in: [...new Set(open.map((item) => item.leadId))] }, status: { not: LeadStatus.RENTED } },
      data: { status: LeadStatus.REJECTED },
    });
    await tx.notification.createMany({
      data: open.map((item) => ({
        ...roomRentedNotice({
          renterId: item.lead.userId,
          listingId: item.lead.listing.id,
          listingTitle: item.lead.listing.title,
          scheduledAt: item.scheduledAt,
        }),
        type: NotificationType.LISTING,
        channel: NotificationChannel.IN_APP,
      })),
    });
    return open.length;
  }
}
