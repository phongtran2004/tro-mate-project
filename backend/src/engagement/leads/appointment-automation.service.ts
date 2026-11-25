import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationChannel, NotificationType, ViewingAppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import {
  AppointmentView,
  AUTOMATION_BATCH,
  AutomationNotice,
  expiredNote,
  expiryNotices,
  reminderNotices,
  reminderWindow,
} from './appointment-automation';

const APPOINTMENT_SELECT = {
  id: true,
  scheduledAt: true,
  note: true,
  lead: {
    select: {
      userId: true,
      user: { select: { fullName: true } },
      listing: { select: { id: true, title: true, posterId: true } },
    },
  },
} as const;

interface AppointmentRow {
  id: string;
  scheduledAt: Date;
  note: string | null;
  lead: {
    userId: string;
    user: { fullName: string | null } | null;
    listing: { id: string; title: string; posterId: string };
  };
}

/**
 * Tác vụ định kỳ cho lịch hẹn xem phòng: nhắc lịch đã xác nhận trước giờ hẹn và tự hủy lịch chờ xác nhận
 * đã quá giờ. Mỗi lịch được "nhận" bằng một câu cập nhật có điều kiện trước khi gửi thông báo, nên chạy
 * lặp lại hoặc chạy đồng thời trên nhiều tiến trình cũng không gửi trùng.
 */
@Injectable()
export class AppointmentAutomationService {
  private readonly logger = new Logger(AppointmentAutomationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleCron() {
    try {
      const result = await this.run();
      if (result.reminded > 0 || result.expired > 0) {
        this.logger.log(`Appointment automation: reminded=${result.reminded} expired=${result.expired}`);
      }
    } catch (err: any) {
      this.logger.error(`Appointment automation failed: ${err.message}`, err.stack);
    }
  }

  async run(now: Date = new Date()): Promise<{ reminded: number; expired: number }> {
    const expired = await this.expireOverduePending(now);
    const reminded = await this.sendReminders(now);
    return { reminded, expired };
  }

  private async sendReminders(now: Date): Promise<number> {
    const { after, until } = reminderWindow(now);
    const due: AppointmentRow[] = await this.prisma.viewingAppointment.findMany({
      where: {
        status: ViewingAppointmentStatus.CONFIRMED,
        reminderSentAt: null,
        scheduledAt: { gt: after, lte: until },
      },
      orderBy: { scheduledAt: 'asc' },
      take: AUTOMATION_BATCH,
      select: APPOINTMENT_SELECT,
    });

    let reminded = 0;
    for (const row of due) {
      const claimed = await this.prisma.viewingAppointment.updateMany({
        where: {
          id: row.id,
          status: ViewingAppointmentStatus.CONFIRMED,
          reminderSentAt: null,
          scheduledAt: row.scheduledAt,
        },
        data: { reminderSentAt: now },
      });
      if (claimed.count !== 1) continue;
      await this.notify(reminderNotices(this.toView(row), now));
      reminded++;
    }
    return reminded;
  }

  private async expireOverduePending(now: Date): Promise<number> {
    const overdue: AppointmentRow[] = await this.prisma.viewingAppointment.findMany({
      where: { status: ViewingAppointmentStatus.PENDING, scheduledAt: { lt: now } },
      orderBy: { scheduledAt: 'asc' },
      take: AUTOMATION_BATCH,
      select: APPOINTMENT_SELECT,
    });

    let expired = 0;
    for (const row of overdue) {
      // Trạng thái khách hàng (sổ theo dõi của chủ trọ) được giữ nguyên: khách vẫn quan tâm, chỉ là
      // buổi hẹn này không còn hiệu lực.
      const claimed = await this.prisma.viewingAppointment.updateMany({
        where: { id: row.id, status: ViewingAppointmentStatus.PENDING, scheduledAt: row.scheduledAt },
        data: { status: ViewingAppointmentStatus.CANCELLED, note: expiredNote(row.note) },
      });
      if (claimed.count !== 1) continue;
      const view = this.toView(row);
      await this.notify(expiryNotices(view));
      this.realtimeGateway?.notifyAppointmentUpdated(view.posterId, {
        appointment: { id: row.id, status: ViewingAppointmentStatus.CANCELLED, scheduledAt: row.scheduledAt },
        scheduledAt: row.scheduledAt,
        isUpdate: true,
        automatic: true,
      });
      expired++;
    }
    return expired;
  }

  private toView(row: AppointmentRow): AppointmentView {
    return {
      scheduledAt: row.scheduledAt,
      listingId: row.lead.listing.id,
      listingTitle: row.lead.listing.title,
      renterId: row.lead.userId,
      renterName: row.lead.user?.fullName?.trim() || 'Khách thuê',
      posterId: row.lead.listing.posterId,
    };
  }

  /** Thông báo hỏng không được làm hỏng việc chính (lịch đã được cập nhật xong). */
  private async notify(notices: AutomationNotice[]): Promise<void> {
    try {
      await this.prisma.notification.createMany({
        data: notices.map((notice) => ({
          ...notice,
          type: NotificationType.LISTING,
          channel: NotificationChannel.IN_APP,
        })),
      });
    } catch (err: any) {
      this.logger.warn(`Failed to store appointment notifications: ${err.message}`);
    }
  }
}
