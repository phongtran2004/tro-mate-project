import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EntitlementService } from '../../src/accounts/billing/entitlement.service';
import { LeadsService } from '../../src/engagement/leads/leads.service';
import { AvailabilityCheckService } from '../../src/listings/availability/availability-check.service';
import { ListingsService } from '../../src/listings/listings.service';
import { RENTED_CANCEL_NOTE, ROOM_RENTED } from '../../src/properties/occupancy/room-occupancy';
import { RoomOccupancyService } from '../../src/properties/occupancy/room-occupancy.service';
import { createLandlord, createListing, createTestPrisma, hasTestDatabase, resetTestDatabase, TestLandlord } from './test-database';

const HOUR = 60 * 60 * 1000;

/**
 * Vòng đời cho thuê trên PostgreSQL thật: chốt khách -> phòng đang cho thuê, tin bị ẩn, lịch của khách khác
 * bị hủy -> không đăng lại được -> khách trả phòng -> đăng lại được. Kiểm tra cả việc hoàn tác giao tác.
 */
describe.skipIf(!hasTestDatabase)('rental lifecycle: record a rental and a move-out (real PostgreSQL)', () => {
  let prisma: PrismaClient;
  let occupancy: RoomOccupancyService;
  let leads: LeadsService;
  let listings: ListingsService;
  let availability: AvailabilityCheckService;
  let landlord: TestLandlord;

  const createRenter = () =>
    prisma.user.create({ data: { fullName: 'Khách thuê thử', email: `renter-${randomUUID().slice(0, 8)}@integration.test` } });

  /** Một tin đang hiển thị, khách thắng (lịch đã xác nhận), khách khác (lịch chờ duyệt) và một lịch đã qua. */
  async function scenario() {
    const listing = await createListing(prisma, landlord, { autoRepostEnabled: true });
    const [winner, other, earlier] = await Promise.all([createRenter(), createRenter(), createRenter()]);
    const wonLead = await prisma.lead.create({ data: { userId: winner.id, listingId: listing.id, status: 'APPOINTMENT' } });
    const otherLead = await prisma.lead.create({ data: { userId: other.id, listingId: listing.id, status: 'NEW' } });
    const earlierLead = await prisma.lead.create({ data: { userId: earlier.id, listingId: listing.id, status: 'APPOINTMENT' } });
    const wonViewing = await prisma.viewingAppointment.create({
      data: { leadId: wonLead.id, scheduledAt: new Date(Date.now() + 2 * HOUR), status: 'CONFIRMED' },
    });
    const otherViewing = await prisma.viewingAppointment.create({
      data: { leadId: otherLead.id, scheduledAt: new Date(Date.now() + 26 * HOUR), status: 'PENDING', note: 'Em đi 2 người' },
    });
    const pastViewing = await prisma.viewingAppointment.create({
      data: { leadId: earlierLead.id, scheduledAt: new Date(Date.now() - 26 * HOUR), status: 'CONFIRMED' },
    });
    return { listing, other, wonLead, otherLead, earlierLead, wonViewing, otherViewing, pastViewing };
  }

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    landlord = await createLandlord(prisma);
    occupancy = new RoomOccupancyService(prisma as any);
    leads = new LeadsService(prisma as any, occupancy);
    listings = new ListingsService(prisma as any, {} as any, new EntitlementService(prisma as any), undefined, undefined);
    availability = new AvailabilityCheckService(prisma as any, occupancy);
  });

  it('closing a lead as RENTED updates the lead, the room, the listing and the other viewings together', async () => {
    const s = await scenario();

    const result: any = await leads.update(s.wonLead.id, landlord.userId, { status: 'RENTED' });

    expect(result.status).toBe('RENTED');
    expect(result.occupancy).toMatchObject({ hiddenListingIds: [s.listing.id], cancelledAppointments: 1 });

    const room = await prisma.room.findUniqueOrThrow({ where: { id: s.listing.roomId } });
    expect(room.status).toBe('OCCUPIED');
    expect(room.occupiedAt).toBeInstanceOf(Date);

    const listing = await prisma.listing.findUniqueOrThrow({ where: { id: s.listing.id } });
    expect(listing.status).toBe('HIDDEN');
    expect(listing.autoRepostEnabled).toBe(false);
    const hide = await prisma.listingModerationHistory.findFirstOrThrow({ where: { listingId: s.listing.id } });
    expect(hide).toMatchObject({ action: 'HIDE', moderatorId: null, newStatus: 'HIDDEN' });

    expect((await prisma.viewingAppointment.findUniqueOrThrow({ where: { id: s.wonViewing.id } })).status).toBe('COMPLETED');
    const cancelled = await prisma.viewingAppointment.findUniqueOrThrow({ where: { id: s.otherViewing.id } });
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.note).toBe(`Em đi 2 người | ${RENTED_CANCEL_NOTE}`);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: s.otherLead.id } })).status).toBe('REJECTED');
    const notice = await prisma.notification.findFirstOrThrow({ where: { userId: s.other.id } });
    expect(notice.category).toBe(ROOM_RENTED);

    // Lịch đã qua giờ của khách khác không bị đụng tới
    expect((await prisma.viewingAppointment.findUniqueOrThrow({ where: { id: s.pastViewing.id } })).status).toBe('CONFIRMED');
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: s.earlierLead.id } })).status).toBe('APPOINTMENT');
  });

  it('rolls everything back when one step fails: the room stays vacant and the listing stays visible', async () => {
    const s = await scenario();
    const elsewhere = await createListing(prisma, landlord);
    const strayLead = await prisma.lead.create({ data: { userId: (await createRenter()).id, listingId: elsewhere.id } });

    // Phòng được cập nhật trước khi phát hiện khách không thuộc phòng này
    await expect(occupancy.occupy(s.listing.roomId, landlord.userId, { leadId: strayLead.id })).rejects.toThrow();

    expect((await prisma.room.findUniqueOrThrow({ where: { id: s.listing.roomId } })).status).toBe('VACANT');
    expect((await prisma.listing.findUniqueOrThrow({ where: { id: s.listing.id } })).status).toBe('PUBLISHED');
    expect((await prisma.viewingAppointment.findUniqueOrThrow({ where: { id: s.otherViewing.id } })).status).toBe('PENDING');
  });

  it('blocks reposting while the room is rented, and allows it again after the move-out', async () => {
    const s = await scenario();
    await leads.update(s.wonLead.id, landlord.userId, { status: 'RENTED' });

    await expect(
      listings.update(s.listing.id, landlord.userId, 'USER', { status: 'PUBLISHED' } as any),
    ).rejects.toThrow(/đang có người thuê/);

    const vacated = await occupancy.vacate(s.listing.roomId, landlord.userId);
    expect(vacated.room).toMatchObject({ status: 'VACANT', occupiedAt: null });
    expect(vacated.latestListing).toMatchObject({ id: s.listing.id, status: 'HIDDEN' });

    await listings.update(s.listing.id, landlord.userId, 'USER', { status: 'PUBLISHED' } as any);
    expect((await prisma.listing.findUniqueOrThrow({ where: { id: s.listing.id } })).status).toBe('PUBLISHED');
    // Khách đã thuê vẫn được giữ trong sổ khách hàng như lịch sử
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: s.wonLead.id } })).status).toBe('RENTED');
  });

  it('answering "đã cho thuê" on a listing records the rental on the room the same way', async () => {
    const s = await scenario();

    await availability.answer(s.listing.id, landlord.userId, false);

    expect((await prisma.room.findUniqueOrThrow({ where: { id: s.listing.roomId } })).status).toBe('OCCUPIED');
    expect((await prisma.listing.findUniqueOrThrow({ where: { id: s.listing.id } })).status).toBe('HIDDEN');
    // Không có khách nào được chốt: mọi lịch sắp tới đều bị hủy
    expect((await prisma.viewingAppointment.findUniqueOrThrow({ where: { id: s.wonViewing.id } })).status).toBe('CANCELLED');
    expect((await prisma.viewingAppointment.findUniqueOrThrow({ where: { id: s.otherViewing.id } })).status).toBe('CANCELLED');
  });

  it('keeps the start date when a rented room is recorded as rented again', async () => {
    const s = await scenario();
    const first = await occupancy.occupy(s.listing.roomId, landlord.userId);
    const second = await occupancy.occupy(s.listing.roomId, landlord.userId);
    expect(second.room.occupiedAt).toEqual(first.room.occupiedAt);
    expect(second.hiddenListingIds).toEqual([]);
  });
});
