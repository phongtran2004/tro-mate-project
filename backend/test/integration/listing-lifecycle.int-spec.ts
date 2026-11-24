import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EntitlementService } from '../../src/accounts/billing/entitlement.service';
import { ListingsService, resolveRepostDurationDays } from '../../src/listings/listings.service';
import {
  createLandlord,
  createListing,
  createTestPrisma,
  hasTestDatabase,
  resetTestDatabase,
  runConcurrently,
  TestLandlord,
} from './test-database';

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

describe('resolveRepostDurationDays', () => {
  it('uses the original duration, bounded to 1..90 days, with 30 as the fallback', () => {
    const start = new Date('2026-11-01T00:00:00Z');
    expect(resolveRepostDurationDays(start, new Date(start.getTime() + 7 * DAY))).toBe(7);
    expect(resolveRepostDurationDays(start, new Date(start.getTime() + 400 * DAY))).toBe(90);
    expect(resolveRepostDurationDays(start, start)).toBe(30);
    expect(resolveRepostDurationDays(null, start)).toBe(30);
  });
});

describe.skipIf(!hasTestDatabase)('listing lifecycle over time (real PostgreSQL)', () => {
  let prisma: PrismaClient;
  let listings: ListingsService;
  let landlord: TestLandlord;

  const reload = (id: string) => prisma.listing.findUniqueOrThrow({ where: { id } });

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
    listings = new ListingsService(
      prisma as any,
      {} as any,
      new EntitlementService(prisma as any),
      undefined,
      undefined,
    );
  });

  it('expires a listing whose display period has ended', async () => {
    const listing = await createListing(prisma, landlord, { expiredAt: daysFromNow(-1) });

    const result = await listings.runListingLifecycle();

    expect(result.expired).toBe(1);
    expect((await reload(listing.id)).status).toBe('EXPIRED');
  });

  it('extends an expired listing with auto-repost on, by its original duration, instead of expiring it', async () => {
    const listing = await createListing(prisma, landlord, {
      autoRepostEnabled: true,
      publishedAt: daysFromNow(-8),
      expiredAt: daysFromNow(-1), // a 7-day listing that ended yesterday
    });

    const result = await listings.runListingLifecycle();

    const after = await reload(listing.id);
    expect(result.reposted).toBe(1);
    expect(result.expired).toBe(0);
    expect(after.status).toBe('PUBLISHED');
    const extendedDays = (after.expiredAt!.getTime() - Date.now()) / DAY;
    expect(extendedDays).toBeGreaterThan(6.9);
    expect(extendedDays).toBeLessThan(7.1);
    expect(after.lastRepostedAt).not.toBeNull();
  });

  it('extends a listing only once when the job runs 5 times at the same moment', async () => {
    const listing = await createListing(prisma, landlord, {
      autoRepostEnabled: true,
      publishedAt: daysFromNow(-8),
      expiredAt: daysFromNow(-1),
    });
    const now = new Date();

    const { fulfilled } = await runConcurrently(5, () => listings.runListingLifecycle(now));

    expect(fulfilled.reduce((sum, r) => sum + r.reposted, 0)).toBe(1);
    const after = await reload(listing.id);
    expect(Math.round((after.expiredAt!.getTime() - now.getTime()) / DAY)).toBe(7);
  });

  it('downgrades a listing whose VIP package lapsed but keeps it published while the listing is still valid', async () => {
    const listing = await createListing(prisma, landlord, {
      vipTier: 'VIP_GOLD',
      priorityLevel: 2,
      packageExpiredAt: daysFromNow(-1),
      expiredAt: daysFromNow(10),
    });
    const pkg = await prisma.listingPackage.create({
      data: {
        name: 'VIP Vàng (kiểm thử)',
        code: 'VIP_GOLD_TEST',
        description: 'gói thử',
        tier: 'VIP_GOLD',
        dailyPrice: 15000,
      } as any,
    });
    const purchase = await prisma.listingPackagePurchase.create({
      data: {
        listingId: listing.id,
        listingPackageId: pkg.id,
        daysCount: 7,
        pricePaid: 105000,
        startedAt: daysFromNow(-8),
        expiredAt: daysFromNow(-1),
        status: 'ACTIVE',
      },
    });

    const result = await listings.runListingLifecycle();

    const after = await reload(listing.id);
    expect(result.vipDowngraded).toBe(1);
    expect(after.status).toBe('PUBLISHED');
    expect(after.vipTier).toBe('NORMAL');
    expect(after.priorityLevel).toBe(0);
    expect(after.packageExpiredAt).toBeNull();
    const purchaseAfter = await prisma.listingPackagePurchase.findUniqueOrThrow({ where: { id: purchase.id } });
    expect(purchaseAfter.status).toBe('EXPIRED');
  });

  it('leaves valid, hidden and pending listings untouched and is safe to run again', async () => {
    const live = await createListing(prisma, landlord, { expiredAt: daysFromNow(5) });
    const hidden = await createListing(prisma, landlord, { status: 'HIDDEN', expiredAt: daysFromNow(-3) });
    const pending = await createListing(prisma, landlord, { status: 'PENDING', publishedAt: null, expiredAt: daysFromNow(-3) });

    await listings.runListingLifecycle();
    const second = await listings.runListingLifecycle();

    expect(second).toEqual({ vipDowngraded: 0, reposted: 0, expired: 0 });
    expect((await reload(live.id)).status).toBe('PUBLISHED');
    expect((await reload(hidden.id)).status).toBe('HIDDEN');
    expect((await reload(pending.id)).status).toBe('PENDING');
  });
});
