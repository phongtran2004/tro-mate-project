import { describe, expect, it } from 'vitest';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { categoryOf, rankHomeFeed } from './home-feed';
import { buildProfile, ListingSignal } from './recommendation-engine';

const M = 1_000_000;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-25T08:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

const GO_VAP = { province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', latitude: 10.8222, longitude: 106.6868 };
const QUAN_7 = { province: 'TP. Hồ Chí Minh', district: 'Quận 7', latitude: 10.7327, longitude: 106.6997 };
const HA_NOI = { province: 'Hà Nội', district: 'Quận Cầu Giấy', latitude: 21.0375, longitude: 105.7822 };

const listing = (id: string, data: Partial<ListingCandidate> = {}): ListingCandidate => ({
  id,
  title: id,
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
  publishedAt: daysAgo(10),
  imageUrl: null,
  posterId: `owner-${id}`,
  ...GO_VAP,
  ...data,
});

const profileOf = (pool: ListingCandidate[], signals: ListingSignal[]) =>
  buildProfile(signals, [], new Map(pool.map((item) => [item.id, item])), NOW);
const ids = (items: ListingCandidate[]) => items.map((item) => item.id);

describe('home feed', () => {
  const pool = [
    listing('gv-normal-old', { publishedAt: daysAgo(30) }),
    listing('gv-normal-new', { publishedAt: daysAgo(1) }),
    listing('gv-verified', { isVerified: true }),
    listing('gv-vip', { vipTier: 'VIP_SILVER' }),
    listing('q7-diamond', { ...QUAN_7, vipTier: 'VIP_DIAMOND' }),
    listing('q7-normal', QUAN_7),
    listing('hn-diamond', { ...HA_NOI, vipTier: 'VIP_DIAMOND', isVerified: true }),
    listing('hn-normal', HA_NOI),
  ];

  it('without any signal keeps the paid order: tier, then verified, then newest', () => {
    const feed = rankHomeFeed(pool, { profile: profileOf(pool, []), now: NOW });
    expect(feed.basis).toBe('POPULAR');
    expect(ids(feed.ordered).slice(0, 3)).toEqual(['hn-diamond', 'q7-diamond', 'gv-vip']);
    expect(ids(feed.ordered).slice(3, 5)).toEqual(['gv-verified', 'gv-normal-new']);
  });

  it('puts the area the person looks at first, then the same city, then the rest', () => {
    const profile = profileOf(pool, [
      { kind: 'SAVE', listingId: 'gv-normal-old', at: NOW },
      { kind: 'VIEW', listingId: 'gv-verified', at: NOW },
    ]);
    const feed = rankHomeFeed(pool, { profile, now: NOW });

    expect(feed.basis).toBe('BEHAVIOR');
    expect(feed.areaLabel).toBe('Quận Gò Vấp');
    expect(feed.inAreaCount).toBe(4);
    expect(ids(feed.ordered)).toEqual([
      // khu vực quan tâm: VIP trên tin thường, xác thực trên chưa xác thực, mới trên cũ
      'gv-vip', 'gv-verified', 'gv-normal-new', 'gv-normal-old',
      // cùng thành phố
      'q7-diamond', 'q7-normal',
      // nơi khác: tin VIP Kim Cương ở Hà Nội không chen lên trước tin thường ở Gò Vấp
      'hn-diamond', 'hn-normal',
    ]);
  });

  it('uses the current position when there is no behaviour yet', () => {
    const feed = rankHomeFeed(pool, { profile: profileOf(pool, []), now: NOW, latitude: 21.03, longitude: 105.78 });
    expect(feed.basis).toBe('LOCATION');
    expect(ids(feed.ordered).slice(0, 2)).toEqual(['hn-diamond', 'hn-normal']);
  });

  it('lets behaviour decide the area even when the person is somewhere else right now', () => {
    const profile = profileOf(pool, [{ kind: 'SAVE', listingId: 'q7-normal', at: NOW }]);
    const feed = rankHomeFeed(pool, { profile, now: NOW, latitude: GO_VAP.latitude, longitude: GO_VAP.longitude });
    expect(ids(feed.ordered).slice(0, 2)).toEqual(['q7-diamond', 'q7-normal']);
  });

  it('puts a listing being boosted above its tier peers', () => {
    const boosted = [listing('plain'), listing('boosted', { spotlightExpiresAt: new Date(NOW.getTime() + DAY) }), listing('expired-boost', { spotlightExpiresAt: daysAgo(1), publishedAt: daysAgo(20) })];
    expect(ids(rankHomeFeed(boosted, { profile: profileOf(boosted, []), now: NOW }).ordered)).toEqual(['boosted', 'plain', 'expired-boost']);
  });

  it('filters by the home tab and leaves out listings already shown above', () => {
    const mixed = [
      listing('room'),
      listing('studio', { roomType: 'STUDIO' }),
      listing('dorm', { roomType: 'DORMITORY' }),
      listing('shared', { rentalType: 'SHARED' }),
    ];
    const context = { profile: profileOf(mixed, []), now: NOW };
    expect(ids(rankHomeFeed(mixed, context, { category: 'KTX_SLEEPBOX' }).ordered)).toEqual(['dorm']);
    expect(ids(rankHomeFeed(mixed, context, { category: 'O_GHEP' }).ordered)).toEqual(['shared']);
    expect(ids(rankHomeFeed(mixed, context, { exclude: new Set(['room', 'studio']) }).ordered).sort()).toEqual(['dorm', 'shared']);
    expect(categoryOf('APARTMENT', 'PRIVATE')).toBe('CAN_HO_MINI');
  });

  it('falls back to the general order when the area of interest has no listing in that tab', () => {
    const profile = profileOf(pool, [{ kind: 'SAVE', listingId: 'gv-normal-old', at: NOW }]);
    const feed = rankHomeFeed(pool, { profile, now: NOW }, { category: 'KTX_SLEEPBOX' });
    expect(feed.ordered).toEqual([]);
    expect(feed.basis).toBe('POPULAR');
    expect(feed.areaLabel).toBeUndefined();
  });
});
