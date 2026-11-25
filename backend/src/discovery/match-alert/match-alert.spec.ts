import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { buildProfile, ListingSignal, SearchSignal } from '../recommendation/recommendation-engine';
import { DAILY_ALERT_CAP, formatRent, LISTING_MATCH, matchListing, pickAlerts } from './match-alert';
import { MatchAlertService } from './match-alert.service';

const M = 1_000_000;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-26T08:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

const GO_VAP = { province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', latitude: 10.8222, longitude: 106.6868 };
const QUAN_7 = { province: 'TP. Hồ Chí Minh', district: 'Quận 7', latitude: 10.7327, longitude: 106.6997 };

const listing = (id: string, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id,
  title: `Phòng ${id}`,
  description: '',
  rentalPrice: 3 * M,
  area: 25,
  maxOccupants: 2,
  roomType: 'HOUSE',
  rentalType: 'PRIVATE',
  amenityNames: [],
  address: '',
  vipTier: 'NORMAL',
  priorityLevel: 0,
  isVerified: false,
  aiTrustScore: 85,
  publishedAt: daysAgo(0),
  imageUrl: null,
  posterId: `owner-${id}`,
  ...GO_VAP,
  ...data,
});

/** Người đã lưu và xem vài phòng khoảng 3 triệu ở Gò Vấp. */
const seen = [listing('seen-1'), listing('seen-2', { rentalPrice: 3.2 * M }), listing('seen-3', { rentalPrice: 2.8 * M })];
const signals: ListingSignal[] = [
  { kind: 'SAVE', listingId: 'seen-1', at: daysAgo(1) },
  { kind: 'VIEW', listingId: 'seen-2', at: daysAgo(1) },
  { kind: 'LONG_VIEW', listingId: 'seen-3', at: daysAgo(2) },
];
const profileOf = (items: ListingSignal[], searches: SearchSignal[] = []) =>
  buildProfile(items, searches, new Map(seen.map((item) => [item.id, item])), NOW);
const goVapSeeker = profileOf(signals);

describe('match alert rules', () => {
  it('matches a new listing in the area and price range the person has been looking at', () => {
    const match = matchListing(listing('new'), goVapSeeker);
    expect(match).not.toBeNull();
    expect(match!.reason).toContain('ở khu vực bạn hay xem');
    expect(match!.reason).toContain('trong tầm giá bạn quan tâm');
  });

  it('does not alert about a listing in another district', () => {
    expect(matchListing(listing('q7', QUAN_7), goVapSeeker)).toBeNull();
  });

  it('does not alert about a listing far above the price the person looks at', () => {
    expect(matchListing(listing('expensive', { rentalPrice: 9 * M }), goVapSeeker)).toBeNull();
  });

  it('does not alert someone we know almost nothing about', () => {
    const oneGlance = profileOf([{ kind: 'VIEW', listingId: 'seen-1', at: daysAgo(0) }]);
    expect(matchListing(listing('new'), oneGlance)).toBeNull();
    expect(matchListing(listing('new'), profileOf([]))).toBeNull();
  });

  it('forgets interest that is months old', () => {
    const stale = profileOf(signals.map((signal) => ({ ...signal, at: daysAgo(80) })));
    expect(matchListing(listing('new'), stale)).toBeNull();
  });

  it('writes rent the way renters say it', () => {
    expect(formatRent(3_500_000)).toBe('3,5 triệu');
    expect(formatRent(3_000_000)).toBe('3 triệu');
    expect(formatRent(800_000)).toBe('800 nghìn');
  });

  it('never alerts the poster about their own listing', () => {
    const notices = pickAlerts([listing('new', { posterId: 'u1' })], [{ userId: 'u1', profile: goVapSeeker, sentRecently: 0 }]);
    expect(notices).toEqual([]);
  });

  it('respects the daily cap and keeps the strongest matches', () => {
    const fresh = [
      listing('a', { rentalPrice: 3 * M }),
      listing('b', { rentalPrice: 4.4 * M }),
      listing('c', { rentalPrice: 3.1 * M }),
    ];
    const notices = pickAlerts(fresh, [{ userId: 'u1', profile: goVapSeeker, sentRecently: 0 }]);
    expect(notices).toHaveLength(DAILY_ALERT_CAP);
    expect(notices.map((n) => n.referenceId).sort()).toEqual(['a', 'c']);
    expect(pickAlerts(fresh, [{ userId: 'u1', profile: goVapSeeker, sentRecently: DAILY_ALERT_CAP }])).toEqual([]);
    expect(pickAlerts(fresh, [{ userId: 'u1', profile: goVapSeeker, sentRecently: 1 }])).toHaveLength(1);
  });

  it('links the notification to the listing', () => {
    const [notice] = pickAlerts([listing('new')], [{ userId: 'u1', profile: goVapSeeker, sentRecently: 0 }]);
    expect(notice).toMatchObject({ userId: 'u1', category: LISTING_MATCH, referenceId: 'new', actionUrl: '/phong-tro/new' });
    expect(notice.content).toContain('3 triệu/tháng');
    expect(notice.content).toContain('Quận Gò Vấp');
  });
});

describe('MatchAlertService', () => {
  let prisma: any;
  let snapshots: any;
  let recommendations: any;
  let service: MatchAlertService;

  beforeEach(() => {
    prisma = {
      listing: { findMany: vi.fn().mockResolvedValue([{ id: 'new' }]), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      listingInteraction: { findMany: vi.fn().mockResolvedValue([{ userId: 'u1' }, { userId: 'u2' }]) },
      searchQuery: { findMany: vi.fn().mockResolvedValue([{ userId: 'u1' }]) },
      notification: { groupBy: vi.fn().mockResolvedValue([]), createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };
    snapshots = { invalidate: vi.fn(), getSnapshot: vi.fn().mockResolvedValue({ candidates: [listing('new')] }) };
    recommendations = {
      profileOf: vi.fn().mockImplementation(({ userId }: any) => Promise.resolve(userId === 'u1' ? goVapSeeker : profileOf([]))),
    };
    service = new MatchAlertService(prisma, snapshots, recommendations);
  });

  it('marks the listing as handled and alerts only the matching person', async () => {
    const result = await service.run(NOW);

    expect(result).toEqual({ listings: 1, audience: 2, sent: 1 });
    expect(prisma.listing.updateMany).toHaveBeenCalledWith({ where: { id: 'new', matchAlertSentAt: null }, data: { matchAlertSentAt: NOW } });
    expect(snapshots.invalidate).toHaveBeenCalled();
    const stored = prisma.notification.createMany.mock.calls[0][0].data;
    expect(stored.map((n: any) => n.userId)).toEqual(['u1']);
  });

  it('does no audience work when there is no new listing', async () => {
    prisma.listing.findMany.mockResolvedValue([]);
    expect(await service.run(NOW)).toEqual({ listings: 0, audience: 0, sent: 0 });
    expect(prisma.listingInteraction.findMany).not.toHaveBeenCalled();
  });

  it('skips a listing another worker already handled', async () => {
    prisma.listing.updateMany.mockResolvedValue({ count: 0 });
    expect((await service.run(NOW)).sent).toBe(0);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it('does not build a profile for someone who already reached the daily cap', async () => {
    prisma.notification.groupBy.mockResolvedValue([{ userId: 'u1', _count: { _all: DAILY_ALERT_CAP } }]);
    const result = await service.run(NOW);
    expect(recommendations.profileOf).toHaveBeenCalledTimes(1);
    expect(result.sent).toBe(0);
  });

  it('only looks at listings published in the last 48 hours', async () => {
    await service.run(NOW);
    const where = prisma.listing.findMany.mock.calls[0][0].where;
    expect(where.publishedAt.gte.getTime()).toBe(NOW.getTime() - 48 * 3600000);
    expect(where.matchAlertSentAt).toBeNull();
  });
});
