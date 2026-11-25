import { RentalType, RoomType } from '@prisma/client';
import { placeKey } from '../../ai/copilot/gazetteer';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { haversineKm } from '../../ai/copilot/text';

/**
 * Bộ máy gợi ý ngầm theo hành vi: người dùng không khai báo gì, hệ thống tự học từ những gì họ xem,
 * lưu, tìm và liên hệ.
 *
 *   điểm = độ phù hợp x hệ số chất lượng x hệ số thương mại x hệ số mệt mỏi
 *
 * - Độ phù hợp (0..1) đến từ hành vi: khu vực, tầm giá, loại phòng, tiện ích, vị trí hiện tại.
 * - Hệ số thương mại là phép nhân có trần (tối đa +30%): tin VIP, tin xác thực, tin đang đẩy được ưu
 *   tiên khi độ phù hợp tương đương, nhưng không thể vượt một tin phù hợp hơn hẳn.
 * - Khi chưa có hành vi nào, độ phù hợp của mọi tin như nhau, nên tin VIP và tin xác thực tự lên đầu.
 *
 * Tất cả là mã thuần, xác định và kiểm thử được; không dùng mô hình học máy vì dữ liệu hành vi của
 * một hệ thống mới quá mỏng để huấn luyện.
 */

export const ALGORITHM_VERSION = 'implicit-content-v1';

/** Trọng số của từng loại hành vi: hành vi càng tốn công sức thì càng thể hiện mong muốn thật. */
export const SIGNAL_WEIGHTS = {
  APPOINTMENT: 5,
  CONTACT: 5,
  SAVE: 4,
  SEARCH: 3,
  LONG_VIEW: 2,
  MAP_VIEW: 2,
  SHARE: 2,
  RECOMMENDATION_CLICK: 2,
  VIEW: 1,
} as const;

export type SignalKind = keyof typeof SIGNAL_WEIGHTS;

/** Sau mỗi 14 ngày, một hành vi chỉ còn một nửa sức nặng: sở thích gần đây quan trọng hơn. */
export const HALF_LIFE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Trần của hệ số thương mại. */
export const MAX_COMMERCIAL_BOOST = 1.3;
// Các hệ số tăng dần theo đúng thứ bậc thương mại (xem commercialRank): xác thực < đang đẩy < Bạc < Vàng <
// Kim Cương. Trước đây xác thực (miễn phí) được cộng nhiều hơn gói Bạc (trả tiền), ngược với thứ bậc đó.
export const VERIFIED_BOOST = 0.04;
export const SPOTLIGHT_BOOST = 0.06;
export const VIP_BOOST: Record<string, number> = { VIP_SILVER: 0.08, VIP_GOLD: 0.12, VIP_DIAMOND: 0.16 };

/**
 * Hai tin có điểm chênh nhau dưới mức này (tính theo tin điểm cao nhất) được coi là CÙNG CẤP.
 * Trong cùng một cấp, tin trả tiền và tin xác thực luôn đứng trên; giữa hai cấp khác nhau, điểm quyết định.
 * Nới rộng con số này thì tin trả tiền lợi hơn nhưng gợi ý kém sát hơn. 7% được chọn bằng phép đo
 * (scripts/ai-eval/recommendation-eval.ts): ở 10% tỉ lệ đoán trúng tin người dùng thật sự chọn giảm rõ hơn.
 */
export const FIT_BAND = 0.07;
const VIP_LEVEL: Record<string, number> = { VIP_SILVER: 1, VIP_GOLD: 2, VIP_DIAMOND: 3 };

const COMPONENT_WEIGHTS = { location: 0.35, price: 0.3, amenities: 0.13, roomType: 0.12, rentalType: 0.05, freshness: 0.05 };
const NEUTRAL = 0.5;

export interface ListingSignal {
  kind: Exclude<SignalKind, 'SEARCH'>;
  listingId: string;
  at: Date;
}

export interface SearchSignal {
  at: Date;
  minPrice?: number;
  maxPrice?: number;
  province?: string;
  district?: string;
  latitude?: number;
  longitude?: number;
  roomType?: RoomType;
  amenityNames?: string[];
}

export interface PreferenceProfile {
  /** Tổng sức nặng của các hành vi đã dùng; 0 nghĩa là chưa biết gì về người này. */
  evidence: number;
  price?: { center: number; spread: number };
  /** Khu vực quan tâm theo quận: khóa "tỉnh|quận" -> tỉ trọng (0..1, lớn nhất = 1). */
  districts: Map<string, number>;
  provinces: Map<string, number>;
  /** Các điểm đã quan tâm trên bản đồ kèm sức nặng, dùng để đo độ gần. */
  points: Array<{ latitude: number; longitude: number; weight: number }>;
  roomTypes: Map<RoomType, number>;
  rentalTypes: Map<RentalType, number>;
  amenities: Map<string, number>;
}

export function decay(at: Date, now: Date): number {
  const ageDays = Math.max(0, now.getTime() - at.getTime()) / DAY_MS;
  return 0.5 ** (ageDays / HALF_LIFE_DAYS);
}

function bump<K>(map: Map<K, number>, key: K, amount: number): void {
  map.set(key, (map.get(key) ?? 0) + amount);
}

function normalise<K>(map: Map<K, number>): Map<K, number> {
  const max = Math.max(0, ...map.values());
  if (max <= 0) return map;
  for (const [key, value] of map) map.set(key, value / max);
  return map;
}

/** Dựng hồ sơ sở thích từ hành vi. Tin không còn hiển thị thì bị bỏ qua vì không còn thuộc tính để học. */
export function buildProfile(
  signals: ListingSignal[],
  searches: SearchSignal[],
  listings: Map<string, ListingCandidate>,
  now: Date,
): PreferenceProfile {
  const profile: PreferenceProfile = {
    evidence: 0,
    districts: new Map(),
    provinces: new Map(),
    points: [],
    roomTypes: new Map(),
    rentalTypes: new Map(),
    amenities: new Map(),
  };
  const prices: Array<{ value: number; weight: number }> = [];

  for (const signal of signals) {
    const listing = listings.get(signal.listingId);
    if (!listing) continue;
    const weight = SIGNAL_WEIGHTS[signal.kind] * decay(signal.at, now);
    profile.evidence += weight;
    prices.push({ value: listing.rentalPrice, weight });
    bump(profile.districts, `${placeKey(listing.province)}|${placeKey(listing.district)}`, weight);
    bump(profile.provinces, placeKey(listing.province), weight);
    profile.points.push({ latitude: listing.latitude, longitude: listing.longitude, weight });
    bump(profile.roomTypes, listing.roomType, weight);
    bump(profile.rentalTypes, listing.rentalType, weight);
    for (const amenity of listing.amenityNames) bump(profile.amenities, amenity, weight);
  }

  for (const search of searches) {
    const weight = SIGNAL_WEIGHTS.SEARCH * decay(search.at, now);
    profile.evidence += weight;
    const target =
      search.minPrice !== undefined && search.maxPrice !== undefined
        ? (search.minPrice + search.maxPrice) / 2
        : search.maxPrice !== undefined
          ? search.maxPrice * 0.9 // "dưới 3 triệu": người tìm thường chọn gần sát trần
          : search.minPrice !== undefined
            ? search.minPrice * 1.15
            : undefined;
    if (target !== undefined) prices.push({ value: target, weight });
    if (search.province) bump(profile.provinces, placeKey(search.province), weight);
    if (search.province && search.district) {
      bump(profile.districts, `${placeKey(search.province)}|${placeKey(search.district)}`, weight);
    }
    if (search.latitude !== undefined && search.longitude !== undefined) {
      profile.points.push({ latitude: search.latitude, longitude: search.longitude, weight });
    }
    if (search.roomType) bump(profile.roomTypes, search.roomType, weight);
    for (const amenity of search.amenityNames ?? []) bump(profile.amenities, amenity, weight);
  }

  const totalPriceWeight = prices.reduce((sum, p) => sum + p.weight, 0);
  if (totalPriceWeight > 0) {
    const center = prices.reduce((sum, p) => sum + p.value * p.weight, 0) / totalPriceWeight;
    const variance = prices.reduce((sum, p) => sum + p.weight * (p.value - center) ** 2, 0) / totalPriceWeight;
    // Độ rộng tối thiểu 20% để một hai lượt xem không khóa cứng người dùng vào một mức giá
    profile.price = { center, spread: Math.max(Math.sqrt(variance), center * 0.2) };
  }
  normalise(profile.districts);
  normalise(profile.provinces);
  normalise(profile.roomTypes);
  normalise(profile.rentalTypes);
  normalise(profile.amenities);
  return profile;
}

export interface ScoringContext {
  profile: PreferenceProfile;
  now: Date;
  /** Vị trí hiện tại của người dùng, nếu họ đã cho phép. */
  latitude?: number;
  longitude?: number;
  /** Số lần mỗi tin đã hiện trong mục gợi ý mà chưa được bấm. */
  ignoredImpressions?: Map<string, number>;
  /**
   * Mật độ tin theo tỉnh (khóa tỉnh -> 0..1). Khi chưa biết gì về người dùng, nơi có nhiều phòng hơn
   * là phỏng đoán hợp lý hơn về nơi họ cần tìm.
   */
  provinceDensity?: Map<string, number>;
}

export type ReasonCode = 'LOCATION' | 'PRICE' | 'ROOM_TYPE' | 'AMENITY' | 'NEAR_YOU' | 'VIP' | 'VERIFIED' | 'NEW';

export interface ScoredListing {
  listing: ListingCandidate;
  /** Điểm tổng hợp (độ phù hợp nhân hệ số thương mại), dùng để hiển thị và so ngưỡng. */
  score: number;
  relevance: number;
  commercial: number;
  /** Độ phù hợp với người dùng sau khi tính chất lượng tin và độ "nhàm", CHƯA tính yếu tố thương mại. */
  fit: number;
  /** Thứ bậc thương mại: hạng VIP, rồi tin đang đẩy, rồi tin xác thực (cùng thứ tự với danh sách trang chủ). */
  commercialRank: number;
  reason: { code: ReasonCode; text: string };
}

const gaussian = (distance: number, scale: number) => Math.exp(-((distance / scale) ** 2));

export function locationAffinity(listing: ListingCandidate, profile: PreferenceProfile): number | undefined {
  if (profile.points.length === 0 && profile.districts.size === 0 && profile.provinces.size === 0) return undefined;
  const district = profile.districts.get(`${placeKey(listing.province)}|${placeKey(listing.district)}`) ?? 0;
  const province = profile.provinces.get(placeKey(listing.province)) ?? 0;
  let proximity = 0;
  const totalWeight = profile.points.reduce((sum, p) => sum + p.weight, 0);
  if (totalWeight > 0) {
    // Mỗi điểm đã quan tâm "tỏa" ảnh hưởng ra khoảng 3 km xung quanh
    proximity =
      profile.points.reduce(
        (sum, p) => sum + p.weight * gaussian(haversineKm(p.latitude, p.longitude, listing.latitude, listing.longitude), 3),
        0,
      ) / totalWeight;
  }
  return Math.max(district, Math.min(1, proximity * 1.5), province * 0.35);
}

export function priceAffinity(listing: ListingCandidate, profile: PreferenceProfile): number | undefined {
  if (!profile.price) return undefined;
  const { center, spread } = profile.price;
  const gap = listing.rentalPrice - center;
  // Rẻ hơn mức quan tâm thì ít bị trừ điểm hơn là đắt hơn
  return gaussian(gap, gap < 0 ? spread * 2 : spread * 1.3);
}

function amenityAffinity(listing: ListingCandidate, profile: PreferenceProfile): number | undefined {
  if (profile.amenities.size === 0) return undefined;
  let wanted = 0;
  let matched = 0;
  for (const [name, weight] of profile.amenities) {
    if (weight < 0.35) continue; // tiện ích chỉ gặp lướt qua không phải là nhu cầu
    wanted += weight;
    if (listing.amenityNames.includes(name)) matched += weight;
  }
  return wanted > 0 ? matched / wanted : undefined;
}

export function commercialBoost(listing: ListingCandidate, now: Date): number {
  let boost = 1;
  if (listing.isVerified) boost += VERIFIED_BOOST;
  boost += VIP_BOOST[listing.vipTier] ?? 0;
  if (listing.spotlightExpiresAt && listing.spotlightExpiresAt.getTime() > now.getTime()) boost += SPOTLIGHT_BOOST;
  return Math.min(MAX_COMMERCIAL_BOOST, boost);
}

/**
 * Thứ bậc thương mại của một tin. Hạng VIP nặng nhất, kế đến tin đang đẩy, rồi tin xác thực: tin trả
 * tiền hạng thấp nhất vẫn đứng trên tin chỉ được xác thực (miễn phí).
 */
export function commercialRank(listing: ListingCandidate, now: Date): number {
  const spotlight = listing.spotlightExpiresAt && listing.spotlightExpiresAt.getTime() > now.getTime() ? 1 : 0;
  return (VIP_LEVEL[listing.vipTier] ?? 0) * 4 + spotlight * 2 + (listing.isVerified ? 1 : 0);
}

/**
 * Xếp hạng theo bậc. Tin trả tiền và tin xác thực được ưu tiên ở hai chỗ:
 *   1. Điểm của tin đã được nhân hệ số thương mại (tối đa MAX_COMMERCIAL_BOOST), nên tin trả tiền được
 *      nâng lên cấp cao hơn so với một tin thường có cùng độ phù hợp.
 *   2. Trong cùng một cấp (điểm chênh nhau dưới FIT_BAND so với tin đứng đầu), thứ tự là thứ bậc thương
 *      mại rồi mới tới điểm. Một tin thường chỉ nhỉnh hơn vài phần trăm, thường do mới hơn vài ngày, không
 *      vượt được tin trả tiền cùng cấp.
 * Giới hạn của ưu tiên: hệ số thương mại có trần, nên tin VIP ở sai khu vực hoặc sai tầm giá vẫn nằm ở
 * cấp thấp hơn và không chen lên trước tin đúng nhu cầu.
 *
 * Đã đo trên dữ liệu mẫu ngày 25/11/2026, so với cách cộng điểm đơn thuần trước đó:
 *   - 5 ô gợi ý của 39 người dùng: ô dành cho tin trả tiền 47% -> 49%; số cặp "tin thường đứng trên tin
 *     trả tiền có độ phù hợp gần bằng" 21 -> 4; độ phù hợp trung bình của 5 ô 0,805 -> 0,801.
 *   - Đoán trúng tin bị giấu (20 người dùng): Hit@5 giữ 12/20, Hit@10 13/20 -> 12/20, MRR 0,389 -> 0,328.
 * Tức là ưu tiên thương mại rõ ràng và nhất quán hơn, đổi lấy một mức giảm nhỏ về độ sát của gợi ý.
 */
export function rankScored<T extends Pick<ScoredListing, 'score' | 'commercialRank' | 'listing'>>(items: T[]): T[] {
  if (items.length === 0) return [];
  const top = Math.max(...items.map((item) => item.score));
  const width = Math.max(top * FIT_BAND, 1e-9);
  const bandOf = (item: T) => Math.floor((top - item.score) / width + 1e-9);
  return [...items].sort(
    (a, b) =>
      bandOf(a) - bandOf(b) ||
      b.commercialRank - a.commercialRank ||
      b.score - a.score ||
      a.listing.id.localeCompare(b.listing.id),
  );
}

function freshness(listing: ListingCandidate, now: Date): number {
  if (!listing.publishedAt) return 0;
  const ageDays = Math.max(0, now.getTime() - listing.publishedAt.getTime()) / DAY_MS;
  return 0.5 ** (ageDays / 30);
}

export function scoreListing(listing: ListingCandidate, context: ScoringContext): ScoredListing {
  const { profile, now } = context;
  const parts: Array<{ key: keyof typeof COMPONENT_WEIGHTS; value: number | undefined }> = [
    { key: 'location', value: locationAffinity(listing, profile) },
    { key: 'price', value: priceAffinity(listing, profile) },
    { key: 'amenities', value: amenityAffinity(listing, profile) },
    { key: 'roomType', value: profile.roomTypes.size ? profile.roomTypes.get(listing.roomType) ?? 0 : undefined },
    { key: 'rentalType', value: profile.rentalTypes.size ? profile.rentalTypes.get(listing.rentalType) ?? 0 : undefined },
    { key: 'freshness', value: freshness(listing, now) },
  ];

  let gpsAffinity: number | undefined;
  if (context.latitude !== undefined && context.longitude !== undefined) {
    gpsAffinity = gaussian(haversineKm(context.latitude, context.longitude, listing.latitude, listing.longitude), 5);
    const location = parts[0];
    // Người đang ở Gò Vấp nhưng chỉ xem phòng Quận 7 vẫn được gợi ý Quận 7: hành vi nặng hơn vị trí
    location.value = location.value === undefined ? gpsAffinity : 0.75 * location.value + 0.25 * gpsAffinity;
  } else if (parts[0].value === undefined && context.provinceDensity) {
    parts[0].value = context.provinceDensity.get(placeKey(listing.province)) ?? 0;
  }

  let weighted = 0;
  let total = 0;
  for (const part of parts) {
    // Thành phần chưa có dữ liệu được coi là trung tính, để tin không bị phạt vì điều ta chưa biết
    weighted += COMPONENT_WEIGHTS[part.key] * (part.value ?? NEUTRAL);
    total += COMPONENT_WEIGHTS[part.key];
  }
  const relevance = weighted / total;
  const quality = 0.85 + 0.15 * Math.min(1, Math.max(0, (listing.aiTrustScore ?? 70) / 100));
  const commercial = commercialBoost(listing, now);
  const ignored = context.ignoredImpressions?.get(listing.id) ?? 0;
  // Tin đã hiện nhiều lần mà không được bấm thì nhường chỗ dần, nhưng không biến mất hẳn
  const fatigue = Math.max(0.6, 1 - 0.08 * Math.max(0, ignored - 2));

  return {
    listing,
    relevance,
    commercial,
    fit: relevance * quality * fatigue,
    commercialRank: commercialRank(listing, now),
    score: relevance * quality * commercial * fatigue,
    reason: pickReason(listing, parts, gpsAffinity, profile, now),
  };
}

function pickReason(
  listing: ListingCandidate,
  parts: Array<{ key: string; value: number | undefined }>,
  gpsAffinity: number | undefined,
  profile: PreferenceProfile,
  now: Date,
): ScoredListing['reason'] {
  const value = (key: string) => parts.find((part) => part.key === key)?.value;
  if (profile.evidence > 0) {
    const hasBehaviourLocation = profile.points.length > 0 || profile.districts.size > 0;
    if (hasBehaviourLocation && (value('location') ?? 0) >= 0.55) return { code: 'LOCATION', text: 'Gần khu vực bạn hay xem' };
    if ((value('price') ?? 0) >= 0.75) return { code: 'PRICE', text: 'Trong tầm giá bạn quan tâm' };
    if ((value('amenities') ?? 0) >= 0.7) return { code: 'AMENITY', text: 'Có tiện ích bạn hay tìm' };
    if ((value('roomType') ?? 0) >= 0.8) return { code: 'ROOM_TYPE', text: 'Cùng loại phòng bạn hay xem' };
  }
  if ((gpsAffinity ?? 0) >= 0.5) return { code: 'NEAR_YOU', text: 'Gần vị trí của bạn' };
  if (VIP_BOOST[listing.vipTier]) return { code: 'VIP', text: 'Tin nổi bật' };
  if (listing.isVerified) return { code: 'VERIFIED', text: 'Tin đã xác thực' };
  if (freshness(listing, now) >= 0.8) return { code: 'NEW', text: 'Mới đăng' };
  return { code: 'VERIFIED', text: 'Được nhiều người quan tâm' };
}

export interface SelectionOptions {
  limit: number;
  /** Tin không bao giờ được gợi ý: tin của chính người dùng, tin đã lưu, tin đã liên hệ. */
  exclude?: ReadonlySet<string>;
  /** Người đăng mà tin không được gợi ý cho chính họ. */
  excludePosterId?: string;
  maxPerPoster?: number;
}

/**
 * Chọn danh sách gợi ý cuối cùng. Xếp theo điểm, nhưng giữ cho danh sách đa dạng: không quá hai tin
 * của cùng một chủ trọ, và dành ô cuối cho một tin mới đăng để người dùng không thấy mãi một kiểu.
 */
export function selectRecommendations(
  candidates: ListingCandidate[],
  context: ScoringContext,
  options: SelectionOptions,
): ScoredListing[] {
  const maxPerPoster = options.maxPerPoster ?? 2;
  const scored = rankScored(
    candidates
      .filter((listing) => !options.exclude?.has(listing.id) && listing.posterId !== options.excludePosterId)
      .map((listing) => scoreListing(listing, context)),
  );

  const picked: ScoredListing[] = [];
  const perPoster = new Map<string, number>();
  const tryPick = (item: ScoredListing): boolean => {
    const count = perPoster.get(item.listing.posterId) ?? 0;
    if (count >= maxPerPoster || picked.includes(item)) return false;
    perPoster.set(item.listing.posterId, count + 1);
    picked.push(item);
    return true;
  };

  const mainSlots = options.limit >= 4 ? options.limit - 1 : options.limit;
  for (const item of scored) {
    if (picked.length >= mainSlots) break;
    tryPick(item);
  }
  if (picked.length < options.limit && picked.length > 0) {
    // Ô khám phá: tin đăng trong 7 ngày, vẫn đủ phù hợp (ít nhất 70% độ phù hợp của tin hợp nhất đã chọn)
    const floor = Math.max(...picked.map((item) => item.fit)) * 0.7;
    const fresh = scored.find(
      (item) =>
        !picked.includes(item) &&
        item.fit >= floor &&
        item.listing.publishedAt !== null &&
        context.now.getTime() - item.listing.publishedAt.getTime() <= 7 * DAY_MS,
    );
    if (fresh && tryPick(fresh)) fresh.reason = { code: 'NEW', text: 'Mới đăng, hợp với bạn' };
  }
  for (const item of scored) {
    if (picked.length >= options.limit) break;
    tryPick(item);
  }
  return picked;
}

/** Hồ sơ của "người thích đúng tin này": dùng cho mục tin tương tự ở trang chi tiết. */
export function profileFromListing(listing: ListingCandidate, now: Date): PreferenceProfile {
  return buildProfile(
    [{ kind: 'SAVE', listingId: listing.id, at: now }],
    [],
    new Map([[listing.id, listing]]),
    now,
  );
}
