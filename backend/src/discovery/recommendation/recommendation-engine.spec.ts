import { describe, expect, it } from 'vitest';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import {
  buildProfile,
  commercialBoost,
  decay,
  ListingSignal,
  MAX_COMMERCIAL_BOOST,
  profileFromListing,
  scoreListing,
  SearchSignal,
  selectRecommendations,
} from './recommendation-engine';

const M = 1_000_000;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-25T08:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

const GO_VAP = { province: 'TP. Hồ Chí Minh', district: 'Quận Gò Vấp', latitude: 10.8222, longitude: 106.6868 };
const QUAN_7 = { province: 'TP. Hồ Chí Minh', district: 'Quận 7', latitude: 10.7327, longitude: 106.6997 };
const HA_NOI = { province: 'Hà Nội', district: 'Quận Cầu Giấy', latitude: 21.0375, longitude: 105.7822 };

let seq = 0;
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
  publishedAt: daysAgo(40),
  imageUrl: null,
  posterId: `owner-${++seq}`,
  ...GO_VAP,
  ...data,
});

const index = (items: ListingCandidate[]) => new Map(items.map((item) => [item.id, item]));
const view = (listingId: string, days = 0, kind: ListingSignal['kind'] = 'VIEW'): ListingSignal => ({ kind, listingId, at: daysAgo(days) });
const ids = (items: Array<{ listing: ListingCandidate }>) => items.map((item) => item.listing.id);

describe('recommendation engine', () => {
  it('with no behaviour at all, puts paid and verified listings first', () => {
    const pool = [
      listing('plain'),
      listing('verified', { isVerified: true }),
      listing('diamond', { vipTier: 'VIP_DIAMOND' }),
      listing('gold-verified', { vipTier: 'VIP_GOLD', isVerified: true }),
    ];
    const profile = buildProfile([], [], index(pool), NOW);
    const picked = selectRecommendations(pool, { profile, now: NOW }, { limit: 4 });

    expect(profile.evidence).toBe(0);
    expect(ids(picked)).toEqual(['gold-verified', 'diamond', 'verified', 'plain']);
    expect(picked[0].reason.text).toBe('Tin nổi bật');
  });

  it('learns area and price from what the person looked at, without being told', () => {
    const seen = [listing('seen-1', { rentalPrice: 2.8 * M }), listing('seen-2', { rentalPrice: 3.2 * M })];
    const pool = [
      ...seen,
      listing('same-area-same-price', { rentalPrice: 3 * M }),
      listing('same-area-too-expensive', { rentalPrice: 9 * M }),
      listing('other-city-vip', { ...HA_NOI, rentalPrice: 3 * M, vipTier: 'VIP_DIAMOND', isVerified: true }),
    ];
    const profile = buildProfile([view('seen-1'), view('seen-2', 1, 'LONG_VIEW')], [], index(pool), NOW);
    const picked = selectRecommendations(pool, { profile, now: NOW }, { limit: 3, exclude: new Set(['seen-1', 'seen-2']) });

    expect(ids(picked)[0]).toBe('same-area-same-price');
    expect(picked[0].reason.text).toBe('Gần khu vực bạn hay xem');
    // tin VIP ở thành phố khác không thể chen lên trên tin đúng khu vực, đúng tầm giá
    expect(ids(picked).indexOf('other-city-vip')).toBeGreaterThan(0);
  });

  it('lets paid and verified listings win only among similarly relevant rooms', () => {
    const pool = [listing('seen'), listing('normal'), listing('vip', { vipTier: 'VIP_GOLD' }), listing('verified', { isVerified: true })];
    const profile = buildProfile([view('seen', 0, 'SAVE')], [], index(pool), NOW);
    const picked = selectRecommendations(pool, { profile, now: NOW }, { limit: 3, exclude: new Set(['seen']) });

    expect(ids(picked)).toEqual(['vip', 'verified', 'normal']);
    expect(commercialBoost(listing('x', { vipTier: 'VIP_DIAMOND', isVerified: true, spotlightExpiresAt: new Date(NOW.getTime() + DAY) }), NOW)).toBe(MAX_COMMERCIAL_BOOST);
    expect(commercialBoost(listing('y', { spotlightExpiresAt: daysAgo(1) }), NOW)).toBe(1);
  });

  it('weighs effortful and recent behaviour more than passive and old behaviour', () => {
    expect(decay(daysAgo(14), NOW)).toBeCloseTo(0.5, 5);
    const pool = [listing('gv', GO_VAP), listing('q7', QUAN_7), listing('candidate-gv', GO_VAP), listing('candidate-q7', QUAN_7)];

    // xem lướt Gò Vấp 3 lần nhưng đặt lịch xem một phòng Quận 7
    const byEffort = buildProfile([view('gv'), view('gv', 1), view('gv', 2), view('q7', 0, 'APPOINTMENT')], [], index(pool), NOW);
    expect(scoreListing(pool[3], { profile: byEffort, now: NOW }).score).toBeGreaterThan(scoreListing(pool[2], { profile: byEffort, now: NOW }).score);

    // lưu phòng Gò Vấp 2 tháng trước, hôm nay lưu phòng Quận 7
    const byRecency = buildProfile([view('gv', 60, 'SAVE'), view('q7', 0, 'SAVE')], [], index(pool), NOW);
    expect(scoreListing(pool[3], { profile: byRecency, now: NOW }).score).toBeGreaterThan(scoreListing(pool[2], { profile: byRecency, now: NOW }).score);
  });

  it('uses searches as a signal, including the price ceiling and the amenities filtered', () => {
    const AIR = 'Điều hòa / Máy lạnh';
    const pool = [
      listing('match', { rentalPrice: 2.7 * M, amenityNames: [AIR] }),
      listing('no-air', { rentalPrice: 2.7 * M }),
      listing('pricey', { rentalPrice: 6 * M, amenityNames: [AIR] }),
    ];
    const search: SearchSignal = { at: NOW, maxPrice: 3 * M, province: 'Hồ Chí Minh', district: 'Gò Vấp', amenityNames: [AIR] };
    const profile = buildProfile([], [search], index(pool), NOW);

    expect(profile.price?.center).toBeCloseTo(2.7 * M);
    expect(ids(selectRecommendations(pool, { profile, now: NOW }, { limit: 3 }))).toEqual(['match', 'no-air', 'pricey']);
  });

  it('follows behaviour over the current position when they disagree', () => {
    const pool = [listing('seen-q7', QUAN_7), listing('near-me', GO_VAP), listing('where-i-look', QUAN_7)];
    const profile = buildProfile([view('seen-q7', 0, 'SAVE')], [], index(pool), NOW);
    const context = { profile, now: NOW, latitude: GO_VAP.latitude, longitude: GO_VAP.longitude };

    expect(scoreListing(pool[2], context).score).toBeGreaterThan(scoreListing(pool[1], context).score);

    // chưa có hành vi: vị trí hiện tại quyết định
    const cold = { profile: buildProfile([], [], index(pool), NOW), now: NOW, latitude: GO_VAP.latitude, longitude: GO_VAP.longitude };
    const picked = selectRecommendations(pool, cold, { limit: 1 });
    expect(ids(picked)).toEqual(['near-me']);
    expect(picked[0].reason.text).toBe('Gần vị trí của bạn');
  });

  it('never recommends handled or own listings and keeps the list varied', () => {
    const pool = [
      listing('saved'),
      listing('mine', { posterId: 'me' }),
      listing('a1', { posterId: 'landlord-a', vipTier: 'VIP_DIAMOND' }),
      listing('a2', { posterId: 'landlord-a', vipTier: 'VIP_DIAMOND' }),
      listing('a3', { posterId: 'landlord-a', vipTier: 'VIP_DIAMOND' }),
      listing('b1', { posterId: 'landlord-b' }),
    ];
    const profile = buildProfile([], [], index(pool), NOW);
    const picked = ids(selectRecommendations(pool, { profile, now: NOW }, { limit: 5, exclude: new Set(['saved']), excludePosterId: 'me' }));

    expect(picked).not.toContain('saved');
    expect(picked).not.toContain('mine');
    expect(picked.filter((id) => id.startsWith('a'))).toHaveLength(2);
    expect(picked).toContain('b1');
  });

  it('reserves the last slot for a relevant listing published this week', () => {
    const old = ['o1', 'o2', 'o3', 'o4', 'o5'].map((id) => listing(id, { isVerified: true }));
    const fresh = listing('fresh', { publishedAt: daysAgo(1) });
    const picked = selectRecommendations([...old, fresh], { profile: buildProfile([], [], new Map(), NOW), now: NOW }, { limit: 5 });

    expect(ids(picked)).toContain('fresh');
    expect(picked.find((item) => item.listing.id === 'fresh')?.reason.text).toBe('Mới đăng, hợp với bạn');
  });

  it('lets a listing fade after being shown repeatedly without a click', () => {
    const pool = [listing('shown-often'), listing('untouched')];
    const profile = buildProfile([], [], index(pool), NOW);
    const context = { profile, now: NOW, ignoredImpressions: new Map([['shown-often', 6]]) };
    expect(scoreListing(pool[0], context).score).toBeLessThan(scoreListing(pool[1], context).score);
    expect(scoreListing(pool[0], { ...context, ignoredImpressions: new Map([['shown-often', 2]]) }).score).toBeCloseTo(scoreListing(pool[1], context).score, 6);
  });

  it('finds similar rooms for the detail page: same area, price range and type first', () => {
    const source = listing('source', { rentalPrice: 3 * M, roomType: 'STUDIO' });
    const pool = [
      source,
      listing('twin', { rentalPrice: 3.1 * M, roomType: 'STUDIO' }),
      listing('same-area-other-type', { rentalPrice: 3 * M, roomType: 'SLEEPBOX' }),
      listing('far-away', { ...HA_NOI, rentalPrice: 3 * M, roomType: 'STUDIO' }),
    ];
    const picked = selectRecommendations(pool, { profile: profileFromListing(source, NOW), now: NOW }, { limit: 3, exclude: new Set(['source']) });
    expect(ids(picked)).toEqual(['twin', 'same-area-other-type', 'far-away']);
  });
});
