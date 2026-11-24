import { RentalType, RoomType } from '@prisma/client';
import { placeKey } from '../../ai/copilot/gazetteer';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { haversineKm } from '../../ai/copilot/text';
import { PreferenceProfile } from './recommendation-engine';

/**
 * Danh sách khám phá ở trang chủ (phần nằm dưới 5 gợi ý).
 *
 * Vai trò khác với mục gợi ý: mục gợi ý chọn ít tin, khớp nhất; danh sách này cho xem TẤT CẢ tin,
 * xếp theo "khu vực trước, hạng tin sau":
 *
 *   1. Tin ở khu vực người dùng quan tâm (suy từ hành vi, hoặc từ vị trí hiện tại).
 *   2. Tin ở cùng tỉnh thành với khu vực đó.
 *   3. Các tin còn lại.
 *
 * Trong mỗi nhóm: hạng VIP, rồi tin đang đẩy, rồi tin xác thực, rồi tin mới nhất. Nhờ vậy tin VIP luôn
 * đứng trên tin thường cùng khu vực (đúng với thứ chủ trọ trả tiền), nhưng tin VIP ở tỉnh khác không
 * chen lên trước tin ở đúng nơi người dùng đang tìm.
 */

export type HomeCategory = 'PHONG_TRO' | 'CAN_HO_MINI' | 'KTX_SLEEPBOX' | 'O_GHEP';
export const HOME_CATEGORIES: HomeCategory[] = ['PHONG_TRO', 'CAN_HO_MINI', 'KTX_SLEEPBOX', 'O_GHEP'];

/** Bán kính quanh một điểm đã quan tâm (hoặc quanh vị trí hiện tại) được coi là "khu vực quan tâm". */
export const INTEREST_RADIUS_KM = 4;
export const NEAR_ME_RADIUS_KM = 6;
/** Chỉ những quận chiếm từ mức này trở lên trong hành vi mới được coi là khu vực quan tâm. */
const DISTRICT_SHARE_THRESHOLD = 0.4;
const POINT_WEIGHT_SHARE = 0.25;

const VIP_RANK: Record<string, number> = { VIP_DIAMOND: 3, VIP_GOLD: 2, VIP_SILVER: 1 };

/** Cùng cách phân loại với giao diện (tab "Phòng trọ", "Căn hộ mini", "KTX & Sleepbox", "Ở ghép"). */
export function categoryOf(roomType: RoomType, rentalType: RentalType): HomeCategory {
  if (roomType === RoomType.STUDIO || roomType === RoomType.APARTMENT) return 'CAN_HO_MINI';
  if (roomType === RoomType.SLEEPBOX || roomType === RoomType.DORMITORY) return 'KTX_SLEEPBOX';
  if (roomType === RoomType.HOUSE && rentalType === RentalType.SHARED) return 'O_GHEP';
  return 'PHONG_TRO';
}

export type FeedBasis = 'BEHAVIOR' | 'LOCATION' | 'POPULAR';

export interface FeedContext {
  profile: PreferenceProfile;
  now: Date;
  latitude?: number;
  longitude?: number;
}

export interface FeedOptions {
  category?: HomeCategory;
  exclude?: ReadonlySet<string>;
}

export interface RankedFeed {
  /** Toàn bộ tin theo thứ tự hiển thị. */
  ordered: ListingCandidate[];
  basis: FeedBasis;
  /** Tên khu vực dùng cho tiêu đề ("Quận Gò Vấp"), nếu xác định được từ hành vi. */
  areaLabel?: string;
  /** Số tin thuộc khu vực quan tâm (nhóm 1). */
  inAreaCount: number;
}

interface Interest {
  basis: FeedBasis;
  districtKeys: Set<string>;
  provinceKeys: Set<string>;
  points: Array<{ latitude: number; longitude: number; radiusKm: number }>;
}

function resolveInterest(context: FeedContext): Interest {
  const { profile } = context;
  const interest: Interest = { basis: 'POPULAR', districtKeys: new Set(), provinceKeys: new Set(), points: [] };

  const hasBehaviourLocation = profile.districts.size > 0 || profile.points.length > 0;
  if (hasBehaviourLocation) {
    interest.basis = 'BEHAVIOR';
    for (const [key, share] of profile.districts) {
      if (share >= DISTRICT_SHARE_THRESHOLD) {
        interest.districtKeys.add(key);
        interest.provinceKeys.add(key.split('|')[0]);
      }
    }
    for (const [key, share] of profile.provinces) {
      if (share >= DISTRICT_SHARE_THRESHOLD) interest.provinceKeys.add(key);
    }
    // Chỉ các điểm đủ nặng (không phải một lượt xem lướt lẻ loi) mới kéo theo vùng lân cận
    const maxWeight = Math.max(0, ...profile.points.map((point) => point.weight));
    for (const point of profile.points) {
      if (point.weight >= maxWeight * POINT_WEIGHT_SHARE) {
        interest.points.push({ latitude: point.latitude, longitude: point.longitude, radiusKm: INTEREST_RADIUS_KM });
      }
    }
    return interest;
  }

  if (context.latitude !== undefined && context.longitude !== undefined) {
    interest.basis = 'LOCATION';
    interest.points.push({ latitude: context.latitude, longitude: context.longitude, radiusKm: NEAR_ME_RADIUS_KM });
  }
  return interest;
}

function bandOf(listing: ListingCandidate, interest: Interest): number {
  const provinceKey = placeKey(listing.province);
  if (interest.districtKeys.has(`${provinceKey}|${placeKey(listing.district)}`)) return 2;
  for (const point of interest.points) {
    if (haversineKm(point.latitude, point.longitude, listing.latitude, listing.longitude) <= point.radiusKm) return 2;
  }
  return interest.provinceKeys.has(provinceKey) ? 1 : 0;
}

export function rankHomeFeed(candidates: ListingCandidate[], context: FeedContext, options: FeedOptions = {}): RankedFeed {
  const interest = resolveInterest(context);
  const nowMs = context.now.getTime();

  // Vị trí hiện tại không có trong dữ liệu tin, nên tỉnh của "gần bạn" được suy từ chính các tin gần đó
  if (interest.basis === 'LOCATION') {
    for (const candidate of candidates) {
      if (bandOf(candidate, interest) === 2) interest.provinceKeys.add(placeKey(candidate.province));
    }
  }

  const rows = candidates
    .filter((candidate) => !options.exclude?.has(candidate.id))
    .filter((candidate) => !options.category || categoryOf(candidate.roomType, candidate.rentalType) === options.category)
    .map((candidate) => ({
      candidate,
      band: bandOf(candidate, interest),
      vip: VIP_RANK[candidate.vipTier] ?? 0,
      spotlight: candidate.spotlightExpiresAt && candidate.spotlightExpiresAt.getTime() > nowMs ? 1 : 0,
      verified: candidate.isVerified ? 1 : 0,
      publishedAt: candidate.publishedAt?.getTime() ?? 0,
    }));

  rows.sort(
    (a, b) =>
      b.band - a.band ||
      b.vip - a.vip ||
      b.spotlight - a.spotlight ||
      b.verified - a.verified ||
      b.publishedAt - a.publishedAt ||
      a.candidate.id.localeCompare(b.candidate.id),
  );

  let areaLabel: string | undefined;
  if (interest.basis === 'BEHAVIOR' && interest.districtKeys.size > 0) {
    // Quận có tỉ trọng lớn nhất trong hành vi
    const top = [...context.profile.districts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const sample = candidates.find((c) => `${placeKey(c.province)}|${placeKey(c.district)}` === top);
    areaLabel = sample?.district;
  }

  return {
    ordered: rows.map((row) => row.candidate),
    basis: rows.some((row) => row.band === 2) ? interest.basis : 'POPULAR',
    areaLabel: rows.some((row) => row.band === 2) ? areaLabel : undefined,
    inAreaCount: rows.filter((row) => row.band === 2).length,
  };
}
