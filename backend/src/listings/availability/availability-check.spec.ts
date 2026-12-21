import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ListingStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answerDeadline, askCutoff, AVAILABILITY_CHECK, AVAILABILITY_HIDDEN, availabilityConfig, hideCutoff } from './availability-check';
import { AvailabilityCheckService } from './availability-check.service';

const DAY = 86400000;
const now = new Date('2026-11-26T03:00:00.000Z');
const config = { enabled: true, checkAfterDays: 14, graceDays: 3 };

describe('availability check rules', () => {
  it('uses 14 days and 3 days unless configured otherwise', () => {
    expect(availabilityConfig({})).toEqual(config);
    expect(availabilityConfig({ AVAILABILITY_CHECK_AFTER_DAYS: '7', AVAILABILITY_CHECK_GRACE_DAYS: '2' })).toEqual({
      enabled: true,
      checkAfterDays: 7,
      graceDays: 2,
    });
  });

  it('ignores invalid settings instead of asking every hour', () => {
    expect(availabilityConfig({ AVAILABILITY_CHECK_AFTER_DAYS: '0', AVAILABILITY_CHECK_GRACE_DAYS: 'abc' })).toEqual(config);
  });

  it('can be switched off', () => {
    expect(availabilityConfig({ AVAILABILITY_CHECK_ENABLED: 'false' }).enabled).toBe(false);
  });

  it('computes the cut-offs and the answer deadline', () => {
    expect(askCutoff(now, config).getTime()).toBe(now.getTime() - 14 * DAY);
    expect(hideCutoff(now, config).getTime()).toBe(now.getTime() - 3 * DAY);
    expect(answerDeadline(now, config).getTime()).toBe(now.getTime() + 3 * DAY);
  });
});

describe('AvailabilityCheckService', () => {
  let prisma: any;
  let snapshots: any;
  let occupancy: any;
  let service: AvailabilityCheckService;
  const listing = { id: 'l1', title: 'Phòng A', posterId: 'owner' };

  beforeEach(() => {
    prisma = {
      listing: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn().mockImplementation(() => Promise.resolve({ id: 'l1' })),
      },
      notification: { create: vi.fn().mockResolvedValue({}) },
    };
    snapshots = { invalidate: vi.fn() };
    occupancy = { occupy: vi.fn().mockResolvedValue({}) };
    service = new AvailabilityCheckService(prisma, occupancy, snapshots);
  });

  const queue = (toHide: unknown[], toAsk: unknown[]) =>
    prisma.listing.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(where.availabilityAskedAt === null ? toAsk : toHide),
    );

  it('asks the owner of a listing that has not been confirmed for 14 days', async () => {
    queue([], [listing]);

    const result = await service.run(now, config);

    expect(result).toEqual({ asked: 1, hidden: 0 });
    expect(prisma.listing.updateMany).toHaveBeenCalledWith({
      where: { id: 'l1', status: ListingStatus.PUBLISHED, availabilityAskedAt: null },
      data: { availabilityAskedAt: now },
    });
    expect(prisma.notification.create.mock.calls[0][0].data).toMatchObject({
      userId: 'owner',
      category: AVAILABILITY_CHECK,
      referenceId: 'l1',
    });
  });

  it('hides a listing whose question went unanswered, without a moderation reason', async () => {
    queue([listing], []);

    const result = await service.run(now, config);

    expect(result).toEqual({ asked: 0, hidden: 1 });
    expect(prisma.listing.updateMany.mock.calls[0][0].data).toEqual({ status: ListingStatus.HIDDEN });
    expect(prisma.notification.create.mock.calls[0][0].data.category).toBe(AVAILABILITY_HIDDEN);
    expect(snapshots.invalidate).toHaveBeenCalled();
  });

  it('does nothing when switched off', async () => {
    queue([listing], [listing]);
    expect(await service.run(now, { ...config, enabled: false })).toEqual({ asked: 0, hidden: 0 });
    expect(prisma.listing.updateMany).not.toHaveBeenCalled();
  });

  it('does not notify twice when another worker already asked', async () => {
    queue([], [listing]);
    prisma.listing.updateMany.mockResolvedValue({ count: 0 });
    expect((await service.run(now, config)).asked).toBe(0);
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  const stored = (overrides: Record<string, unknown> = {}) => ({
    id: 'l1',
    posterId: 'owner',
    status: ListingStatus.PUBLISHED,
    expiredAt: new Date(now.getTime() + 10 * DAY),
    rejectionReason: null,
    availabilityAskedAt: new Date(now.getTime() - DAY),
    roomId: 'room-1',
    room: { status: 'VACANT' },
    ...overrides,
  });

  it('lets only the owner answer', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored());
    await expect(service.answer('l1', 'someone-else', true, now)).rejects.toThrow(ForbiddenException);
  });

  it('"còn trống" clears the question and restarts the cycle', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored());
    await service.answer('l1', 'owner', true, now);
    expect(prisma.listing.updateMany).toHaveBeenCalledWith({
      where: { id: 'l1', status: ListingStatus.PUBLISHED },
      data: { status: ListingStatus.PUBLISHED, availabilityConfirmedAt: now, availabilityAskedAt: null },
    });
  });

  it('"còn trống" brings back a listing that was hidden for not answering, keeping its package and expiry', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored({ status: ListingStatus.HIDDEN }));
    await service.answer('l1', 'owner', true, now);
    const data = prisma.listing.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe(ListingStatus.PUBLISHED);
    expect(Object.keys(data).sort()).toEqual(['availabilityAskedAt', 'availabilityConfirmedAt', 'status']);
    expect(snapshots.invalidate).toHaveBeenCalled();
  });

  it('does not bring back a listing hidden by an administrator', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored({ status: ListingStatus.HIDDEN, rejectionReason: 'Vi phạm' }));
    await expect(service.answer('l1', 'owner', true, now)).rejects.toThrow(BadRequestException);
  });

  it('does not bring back a listing the owner hid themselves or one that has expired', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored({ status: ListingStatus.HIDDEN, availabilityAskedAt: null }));
    await expect(service.answer('l1', 'owner', true, now)).rejects.toThrow(BadRequestException);
    prisma.listing.findUnique.mockResolvedValue(stored({ status: ListingStatus.HIDDEN, expiredAt: new Date(now.getTime() - DAY) }));
    await expect(service.answer('l1', 'owner', true, now)).rejects.toThrow(BadRequestException);
  });

  it('"đã cho thuê" records the rental on the room, which hides the listing and stops auto-repost', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored());
    await service.answer('l1', 'owner', false, now);
    expect(occupancy.occupy).toHaveBeenCalledWith('room-1', 'owner', { now });
    expect(prisma.listing.updateMany).not.toHaveBeenCalled();
  });

  it('"đã cho thuê" also works on a listing hidden for not answering', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored({ status: ListingStatus.HIDDEN }));
    await service.answer('l1', 'owner', false, now);
    expect(occupancy.occupy).toHaveBeenCalledWith('room-1', 'owner', { now });
  });

  it('refuses "còn trống" while the room is recorded as rented', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored({ room: { status: 'OCCUPIED' } }));
    await expect(service.answer('l1', 'owner', true, now)).rejects.toThrow(BadRequestException);
    expect(prisma.listing.updateMany).not.toHaveBeenCalled();
  });

  it('reports a conflict when the status changed between the read and the write', async () => {
    prisma.listing.findUnique.mockResolvedValue(stored());
    prisma.listing.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.answer('l1', 'owner', true, now)).rejects.toThrow(BadRequestException);
  });
});
