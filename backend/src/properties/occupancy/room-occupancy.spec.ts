import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { LeadStatus, ListingStatus, RoomStatus, ViewingAppointmentStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RENTED_CANCEL_NOTE, RENTED_HIDE_REASON, rentedCancelNote, ROOM_RENTED, roomRentedNotice } from './room-occupancy';
import { RoomOccupancyService } from './room-occupancy.service';

const now = new Date('2026-12-22T03:00:00.000Z');
const tomorrow = new Date(now.getTime() + 86400000);

describe('room occupancy rules', () => {
  it('keeps the renter note and adds the reason once', () => {
    expect(rentedCancelNote(null)).toBe(RENTED_CANCEL_NOTE);
    expect(rentedCancelNote('Em đi 2 người')).toBe(`Em đi 2 người | ${RENTED_CANCEL_NOTE}`);
    expect(rentedCancelNote(`Em đi 2 người | ${RENTED_CANCEL_NOTE}`)).toBe(`Em đi 2 người | ${RENTED_CANCEL_NOTE}`);
    expect(rentedCancelNote('x'.repeat(1200))).toHaveLength(1000);
  });

  it('tells the renter which viewing was cancelled and where to look next', () => {
    const notice = roomRentedNotice({ renterId: 'r1', listingId: 'l1', listingTitle: 'Phòng 101', scheduledAt: tomorrow });
    expect(notice).toMatchObject({ userId: 'r1', category: ROOM_RENTED, referenceId: 'l1', actionUrl: '/phong-tro' });
    expect(notice.content).toContain('Phòng 101');
    expect(notice.content).toContain('ngày 23/12/2026');
  });
});

describe('RoomOccupancyService', () => {
  let tx: any;
  let prisma: any;
  let snapshots: any;
  let service: RoomOccupancyService;
  const room = (overrides: Record<string, unknown> = {}) => ({
    id: 'room-1',
    roomNumber: '101',
    status: RoomStatus.VACANT,
    occupiedAt: null,
    property: { ownerId: 'owner' },
    ...overrides,
  });

  beforeEach(() => {
    tx = {
      room: {
        findUnique: vi.fn().mockResolvedValue(room()),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'room-1', roomNumber: '101', status: RoomStatus.OCCUPIED, occupiedAt: now }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      lead: {
        findUnique: vi.fn().mockResolvedValue({ id: 'lead-won', listing: { roomId: 'room-1' } }),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      listing: {
        findMany: vi.fn().mockResolvedValue([{ id: 'l1' }]),
        findFirst: vi.fn().mockResolvedValue({ id: 'l1', title: 'Phòng 101', status: ListingStatus.HIDDEN }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      listingModerationHistory: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      viewingAppointment: {
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      notification: { createMany: vi.fn().mockResolvedValue({ count: 0 }) },
    };
    prisma = { $transaction: vi.fn((fn: (client: any) => unknown) => fn(tx)) };
    snapshots = { invalidate: vi.fn() };
    service = new RoomOccupancyService(prisma, snapshots);
  });

  describe('occupy', () => {
    it('marks a vacant room as rented from now on, in a single transaction', async () => {
      const result = await service.occupy('room-1', 'owner', { now });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.room.updateMany).toHaveBeenCalledWith({
        where: { id: 'room-1', status: RoomStatus.VACANT },
        data: { status: RoomStatus.OCCUPIED, occupiedAt: now },
      });
      expect(result.room.status).toBe(RoomStatus.OCCUPIED);
    });

    it('hides the visible listings of the room as an owner action, so the owner can post again later', async () => {
      const result = await service.occupy('room-1', 'owner', { now });

      expect(tx.listing.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['l1'] }, status: ListingStatus.PUBLISHED },
        data: { status: ListingStatus.HIDDEN },
      });
      const history = tx.listingModerationHistory.createMany.mock.calls[0][0].data[0];
      expect(history).toMatchObject({ listingId: 'l1', moderatorId: null, action: 'HIDE', reason: RENTED_HIDE_REASON });
      expect(result.hiddenListingIds).toEqual(['l1']);
      expect(snapshots.invalidate).toHaveBeenCalled();
    });

    it('stops auto-repost and the pending "còn phòng" question on every listing of the room', async () => {
      await service.occupy('room-1', 'owner', { now });

      expect(tx.listing.updateMany).toHaveBeenCalledWith({
        where: { roomId: 'room-1', OR: [{ autoRepostEnabled: true }, { availabilityAskedAt: { not: null } }] },
        data: { autoRepostEnabled: false, availabilityAskedAt: null },
      });
    });

    it('does not refresh the search snapshot when no listing was visible', async () => {
      tx.listing.findMany.mockResolvedValue([]);
      const result = await service.occupy('room-1', 'owner', { now });

      expect(tx.listingModerationHistory.createMany).not.toHaveBeenCalled();
      expect(result.hiddenListingIds).toEqual([]);
      expect(snapshots.invalidate).not.toHaveBeenCalled();
    });

    it('closes the won lead: RENTED, and its open viewing becomes COMPLETED', async () => {
      await service.occupy('room-1', 'owner', { leadId: 'lead-won', now });

      expect(tx.lead.update).toHaveBeenCalledWith({
        where: { id: 'lead-won' },
        data: { status: LeadStatus.RENTED, lastInteractionAt: now },
      });
      expect(tx.viewingAppointment.updateMany).toHaveBeenCalledWith({
        where: {
          leadId: 'lead-won',
          status: { in: [ViewingAppointmentStatus.PENDING, ViewingAppointmentStatus.CONFIRMED] },
        },
        data: { status: ViewingAppointmentStatus.COMPLETED },
      });
    });

    it('refuses a lead that asked about another room, before anything else changes', async () => {
      tx.lead.findUnique.mockResolvedValue({ id: 'lead-x', listing: { roomId: 'room-2' } });

      await expect(service.occupy('room-1', 'owner', { leadId: 'lead-x', now })).rejects.toThrow(BadRequestException);
      expect(tx.lead.update).not.toHaveBeenCalled();
      expect(tx.listing.updateMany).not.toHaveBeenCalled();
    });

    it('cancels upcoming viewings of the other renters, keeps their note, and tells each of them', async () => {
      tx.viewingAppointment.findMany.mockResolvedValue([
        {
          id: 'apt-2',
          note: 'Em đi 2 người',
          scheduledAt: tomorrow,
          leadId: 'lead-2',
          lead: { userId: 'renter-2', listing: { id: 'l1', title: 'Phòng 101' } },
        },
      ]);

      const result = await service.occupy('room-1', 'owner', { leadId: 'lead-won', now });

      const query = tx.viewingAppointment.findMany.mock.calls[0][0].where;
      expect(query).toMatchObject({ scheduledAt: { gte: now }, lead: { listing: { roomId: 'room-1' }, id: { not: 'lead-won' } } });
      expect(tx.viewingAppointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-2' },
        data: { status: ViewingAppointmentStatus.CANCELLED, note: `Em đi 2 người | ${RENTED_CANCEL_NOTE}` },
      });
      expect(tx.lead.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['lead-2'] }, status: { not: LeadStatus.RENTED } },
        data: { status: LeadStatus.REJECTED },
      });
      expect(tx.notification.createMany.mock.calls[0][0].data[0]).toMatchObject({ userId: 'renter-2', category: ROOM_RENTED });
      expect(result.cancelledAppointments).toBe(1);
    });

    it('only lets the owner of the room record a rental', async () => {
      await expect(service.occupy('room-1', 'someone-else', { now })).rejects.toThrow(ForbiddenException);
      expect(tx.room.updateMany).not.toHaveBeenCalled();
      tx.room.findUnique.mockResolvedValue(null);
      await expect(service.occupy('room-404', 'owner', { now })).rejects.toThrow(NotFoundException);
    });
  });

  describe('vacate', () => {
    it('makes a rented room vacant again and points to its latest listing', async () => {
      tx.room.findUnique.mockResolvedValue(room({ status: RoomStatus.OCCUPIED, occupiedAt: now }));
      tx.room.findUniqueOrThrow.mockResolvedValue({ id: 'room-1', roomNumber: '101', status: RoomStatus.VACANT, occupiedAt: null });

      const result = await service.vacate('room-1', 'owner');

      expect(tx.room.updateMany).toHaveBeenCalledWith({
        where: { id: 'room-1', status: RoomStatus.OCCUPIED },
        data: { status: RoomStatus.VACANT, occupiedAt: null },
      });
      expect(result.room.status).toBe(RoomStatus.VACANT);
      expect(result.latestListing).toMatchObject({ id: 'l1', status: ListingStatus.HIDDEN });
    });

    it('refuses a room that is already vacant', async () => {
      await expect(service.vacate('room-1', 'owner')).rejects.toThrow(BadRequestException);
      expect(tx.room.updateMany).not.toHaveBeenCalled();
    });

    it('reports a conflict when the room changed between the read and the write', async () => {
      tx.room.findUnique.mockResolvedValue(room({ status: RoomStatus.OCCUPIED }));
      tx.room.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.vacate('room-1', 'owner')).rejects.toThrow(BadRequestException);
    });

    it('only lets the owner record a move-out', async () => {
      tx.room.findUnique.mockResolvedValue(room({ status: RoomStatus.OCCUPIED }));
      await expect(service.vacate('room-1', 'someone-else')).rejects.toThrow(ForbiddenException);
    });
  });
});
