import { ViewingAppointmentStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APPOINTMENT_EXPIRED,
  APPOINTMENT_REMINDER,
  expiredNote,
  EXPIRY_NOTE,
  formatAppointmentTime,
  reminderNotices,
  reminderWindow,
  timeLeft,
} from './appointment-automation';
import { AppointmentAutomationService } from './appointment-automation.service';

const now = new Date('2026-11-26T03:00:00.000Z'); // 10:00 giờ Việt Nam

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'apt-1',
  scheduledAt: new Date('2026-11-26T07:30:00.000Z'),
  note: null,
  lead: {
    userId: 'renter-1',
    user: { fullName: 'Nguyễn An' },
    listing: { id: 'listing-1', title: 'Phòng gần ĐH Công nghiệp', posterId: 'landlord-1' },
  },
  ...overrides,
});

describe('appointment automation rules', () => {
  it('formats the appointment time in Vietnam time, not server time', () => {
    expect(formatAppointmentTime(new Date('2026-11-26T07:30:00.000Z'))).toBe('14:30 ngày 26/11/2026');
    // 23:30 UTC đã là sáng hôm sau ở Việt Nam
    expect(formatAppointmentTime(new Date('2026-11-26T23:30:00.000Z'))).toBe('06:30 ngày 27/11/2026');
  });

  it('describes the remaining time in minutes under an hour and in hours otherwise', () => {
    expect(timeLeft(new Date(now.getTime() + 45 * 60000), now)).toBe('còn khoảng 45 phút');
    expect(timeLeft(new Date(now.getTime() + 4.5 * 3600000), now)).toBe('còn khoảng 5 giờ');
  });

  it('reminds only appointments in the next 24 hours', () => {
    const { after, until } = reminderWindow(now);
    expect(after).toEqual(now);
    expect(until.getTime() - now.getTime()).toBe(24 * 3600000);
  });

  it('sends the renter to the listing and the landlord to the appointment screen', () => {
    const notices = reminderNotices(
      {
        scheduledAt: new Date('2026-11-26T07:30:00.000Z'),
        listingId: 'listing-1',
        listingTitle: 'Phòng A',
        renterId: 'renter-1',
        renterName: 'Nguyễn An',
        posterId: 'landlord-1',
      },
      now,
    );
    expect(notices.map((n) => [n.userId, n.actionUrl])).toEqual([
      ['renter-1', '/phong-tro/listing-1'],
      ['landlord-1', '/quan-ly/lich-hen'],
    ]);
    expect(notices[1].content).toContain('Nguyễn An');
    expect(notices[0].content).toContain('14:30 ngày 26/11/2026');
  });

  it('keeps the renter message when adding the automatic cancellation reason', () => {
    expect(expiredNote(null)).toBe(EXPIRY_NOTE);
    expect(expiredNote('Em đi 2 người')).toBe(`Em đi 2 người | ${EXPIRY_NOTE}`);
    expect(expiredNote(`Em đi 2 người | ${EXPIRY_NOTE}`)).toBe(`Em đi 2 người | ${EXPIRY_NOTE}`);
    expect(expiredNote('x'.repeat(1000)).length).toBe(1000);
  });
});

describe('AppointmentAutomationService', () => {
  let prisma: any;
  let gateway: any;
  let service: AppointmentAutomationService;

  beforeEach(() => {
    prisma = {
      viewingAppointment: { findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      notification: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    gateway = { notifyAppointmentUpdated: vi.fn() };
    service = new AppointmentAutomationService(prisma, gateway);
  });

  const queueRows = (pending: unknown[], confirmed: unknown[]) =>
    prisma.viewingAppointment.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(where.status === ViewingAppointmentStatus.PENDING ? pending : confirmed),
    );

  it('reminds both sides once and marks the appointment as reminded', async () => {
    queueRows([], [row()]);

    const result = await service.run(now);

    expect(result).toEqual({ reminded: 1, expired: 0 });
    expect(prisma.viewingAppointment.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: 'apt-1', reminderSentAt: null, status: ViewingAppointmentStatus.CONFIRMED }),
      data: { reminderSentAt: now },
    });
    const stored = prisma.notification.createMany.mock.calls[0][0].data;
    expect(stored.map((n: any) => n.userId)).toEqual(['renter-1', 'landlord-1']);
    expect(stored.every((n: any) => n.category === APPOINTMENT_REMINDER)).toBe(true);
  });

  it('only asks for confirmed appointments that are still ahead and within the window', async () => {
    await service.run(now);
    const where = prisma.viewingAppointment.findMany.mock.calls
      .map((call: any) => call[0].where)
      .find((w: any) => w.status === ViewingAppointmentStatus.CONFIRMED);
    expect(where.reminderSentAt).toBeNull();
    expect(where.scheduledAt).toEqual({ gt: now, lte: new Date(now.getTime() + 24 * 3600000) });
  });

  it('does not notify when another worker already took the appointment', async () => {
    queueRows([], [row()]);
    prisma.viewingAppointment.updateMany.mockResolvedValue({ count: 0 });

    const result = await service.run(now);

    expect(result.reminded).toBe(0);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it('cancels a pending appointment whose time has passed and tells both sides', async () => {
    const overdue = row({ scheduledAt: new Date('2026-11-26T01:00:00.000Z'), note: 'Em đi 2 người' });
    queueRows([overdue], []);

    const result = await service.run(now);

    expect(result).toEqual({ reminded: 0, expired: 1 });
    expect(prisma.viewingAppointment.updateMany).toHaveBeenCalledWith({
      where: { id: 'apt-1', status: ViewingAppointmentStatus.PENDING, scheduledAt: overdue.scheduledAt },
      data: { status: ViewingAppointmentStatus.CANCELLED, note: `Em đi 2 người | ${EXPIRY_NOTE}` },
    });
    const stored = prisma.notification.createMany.mock.calls[0][0].data;
    expect(stored.every((n: any) => n.category === APPOINTMENT_EXPIRED)).toBe(true);
    expect(gateway.notifyAppointmentUpdated).toHaveBeenCalledWith('landlord-1', expect.objectContaining({ automatic: true }));
  });

  it('still counts the work as done when storing the notification fails', async () => {
    queueRows([], [row()]);
    prisma.notification.createMany.mockRejectedValue(new Error('db down'));

    await expect(service.run(now)).resolves.toEqual({ reminded: 1, expired: 0 });
  });
});
