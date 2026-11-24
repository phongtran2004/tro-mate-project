import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readVisitorId } from '../../src/discovery/tracking/actor';
import {
  BehaviorTrackingService,
  isMeaningfulSearch,
  searchSignature,
} from '../../src/discovery/tracking/behavior-tracking.service';
import {
  createLandlord,
  createListing,
  createTestPrisma,
  hasTestDatabase,
  resetTestDatabase,
  TestLandlord,
} from './test-database';

const MINUTE = 60_000;

describe('readVisitorId', () => {
  it('accepts only a UUID v4 and normalises its case', () => {
    const id = randomUUID();
    expect(readVisitorId({ headers: { 'x-visitor-id': id.toUpperCase() } })).toBe(id);
    expect(readVisitorId({ headers: { 'x-visitor-id': "1' OR '1'='1" } })).toBeUndefined();
    expect(readVisitorId({ headers: {} })).toBeUndefined();
  });
});

describe('search helpers', () => {
  it('treats an empty search as not worth recording', () => {
    expect(isMeaningfulSearch({ searchType: 'FILTER' })).toBe(false);
    expect(isMeaningfulSearch({ searchType: 'FILTER', rawQuery: ' ', criteria: {} })).toBe(false);
    expect(isMeaningfulSearch({ searchType: 'FILTER', criteria: { maxPrice: 3_000_000 } })).toBe(true);
    expect(isMeaningfulSearch({ searchType: 'KEYWORD', rawQuery: 'gò vấp' })).toBe(true);
  });

  it('gives the same signature regardless of amenity order and letter case', () => {
    const a = searchSignature({ searchType: 'FILTER', rawQuery: 'Gò Vấp', criteria: { amenityIds: ['b', 'a'] } });
    const b = searchSignature({ searchType: 'FILTER', rawQuery: 'gò vấp ', criteria: { amenityIds: ['a', 'b'] } });
    expect(a).toBe(b);
  });
});

describe.skipIf(!hasTestDatabase)('behaviour tracking (real PostgreSQL)', () => {
  let prisma: PrismaClient;
  let tracking: BehaviorTrackingService;
  let landlord: TestLandlord;
  let listingId: string;
  let renterId: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    tracking = new BehaviorTrackingService(prisma as any);
    landlord = await createLandlord(prisma);
    listingId = (await createListing(prisma, landlord)).id;
    renterId = (
      await prisma.user.create({
        data: { fullName: 'Người thuê thử', email: `renter-${randomUUID().slice(0, 8)}@integration.test` },
      })
    ).id;
  });

  it('records a view for an anonymous visitor without any account', async () => {
    const visitorId = randomUUID();
    const result = await tracking.recordInteractions({ visitorId }, [{ type: 'VIEW', listingId }]);

    expect(result.recorded).toBe(1);
    const rows = await prisma.listingInteraction.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'VIEW', listingId, visitorId, userId: null });
  });

  it('ignores events when the caller has no identity at all', async () => {
    const result = await tracking.recordInteractions({}, [{ type: 'VIEW', listingId }]);
    expect(result.recorded).toBe(0);
    expect(await prisma.listingInteraction.count()).toBe(0);
  });

  it('counts a repeated view once inside the window and again after it', async () => {
    const actor = { userId: renterId };
    const t0 = new Date('2026-11-25T08:00:00Z');

    await tracking.recordInteractions(actor, [{ type: 'VIEW', listingId }], t0);
    await tracking.recordInteractions(actor, [{ type: 'VIEW', listingId }], new Date(t0.getTime() + 5 * MINUTE));
    expect(await prisma.listingInteraction.count()).toBe(1);

    await tracking.recordInteractions(actor, [{ type: 'VIEW', listingId }], new Date(t0.getTime() + 31 * MINUTE));
    expect(await prisma.listingInteraction.count()).toBe(2);
  });

  it('keeps different behaviours on the same listing apart', async () => {
    const result = await tracking.recordInteractions({ userId: renterId }, [
      { type: 'VIEW', listingId },
      { type: 'LONG_VIEW', listingId },
      { type: 'VIEW', listingId },
    ]);
    expect(result.recorded).toBe(2);
  });

  it('skips unknown listings and the owner looking at their own listing', async () => {
    const unknown = await tracking.recordInteractions({ userId: renterId }, [
      { type: 'VIEW', listingId: randomUUID() },
    ]);
    const own = await tracking.recordInteractions({ userId: landlord.userId }, [{ type: 'VIEW', listingId }]);

    expect(unknown.recorded).toBe(0);
    expect(own.recorded).toBe(0);
    expect(await prisma.listingInteraction.count()).toBe(0);
  });

  it('moves the anonymous history of a device into the account at login', async () => {
    const visitorId = randomUUID();
    const otherVisitor = randomUUID();
    await tracking.recordInteractions({ visitorId }, [{ type: 'VIEW', listingId }]);
    await tracking.recordSearch({ visitorId }, { searchType: 'FILTER', criteria: { maxPrice: 3_000_000 } });
    await tracking.recordInteractions({ visitorId: otherVisitor }, [{ type: 'VIEW', listingId }]);

    // lần gọi đầu tiên sau khi đăng nhập trên chính thiết bị đó
    await tracking.recordInteractions({ userId: renterId, visitorId }, [{ type: 'LONG_VIEW', listingId }]);

    const mine = await prisma.listingInteraction.findMany({ where: { userId: renterId } });
    expect(mine.map((r) => r.type).sort()).toEqual(['LONG_VIEW', 'VIEW']);
    expect(await prisma.searchQuery.count({ where: { userId: renterId } })).toBe(1);
    // thiết bị khác không bị ảnh hưởng
    expect(await prisma.listingInteraction.count({ where: { visitorId: otherVisitor, userId: null } })).toBe(1);
  });

  it('stores a search with its filters and drops an identical one right after', async () => {
    const amenity = await prisma.amenity.create({ data: { name: 'Máy lạnh' } as any });
    const search = {
      searchType: 'FILTER' as const,
      rawQuery: 'gần IUH',
      criteria: {
        maxPrice: 3_000_000,
        district: 'Gò Vấp',
        province: 'Hồ Chí Minh',
        amenityIds: [amenity.id, randomUUID()], // id lạ bị bỏ qua thay vì làm hỏng cả lượt ghi
      },
    };
    const t0 = new Date('2026-11-25T08:00:00Z');

    expect((await tracking.recordSearch({ userId: renterId }, search, t0)).recorded).toBe(true);
    expect((await tracking.recordSearch({ userId: renterId }, search, new Date(t0.getTime() + MINUTE))).recorded).toBe(false);
    expect(
      (await tracking.recordSearch({ userId: renterId }, { ...search, criteria: { ...search.criteria, maxPrice: 2_500_000 } }, new Date(t0.getTime() + 2 * MINUTE))).recorded,
    ).toBe(true);

    const stored = await prisma.searchQuery.findFirstOrThrow({
      orderBy: { createdAt: 'asc' },
      include: { criteria: { include: { amenities: true } } },
    });
    expect(stored.criteria).toMatchObject({ district: 'Gò Vấp', province: 'Hồ Chí Minh' });
    expect(Number(stored.criteria?.maxPrice)).toBe(3_000_000);
    expect(stored.criteria?.amenities.map((a) => a.id)).toEqual([amenity.id]);
  });
});
