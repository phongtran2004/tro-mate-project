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
/**
 * Mức quan tâm gán cho vùng quanh vị trí hiện tại khi người dùng đã có hành vi ở nơi khác: đứng sau
 * khu vực họ tương tác nhiều nhất, nhưng trước những nơi họ chỉ xem lướt.
 */
const NEAR_ME_STRENGTH = 0.6;
/** Tiêu đề chỉ nêu tên khu vực khi khu vực đó có ít nhất chừng này tin, tức đủ lấp hàng đầu tiên. */
export const MIN_LISTINGS_TO_NAME_AREA = 4;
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
  /** Số tin thuộc khu vực quan tâm (nhóm 1), gồm cả tin quanh vị trí hiện tại. */
  inAreaCount: number;
  /** Trong đó, số tin được xếp trước nhờ gần vị trí hiện tại của người dùng. */
  nearYouCount: number;
}

interface Interest {
  basis: FeedBasis;
  /** Quận quan tâm -> mức quan tâm (0..1). */
  districts: Map<string, number>;
  provinceKeys: Set<string>;
  points: Array<{ latitude: number; longitude: number; radiusKm: number; strength: number; nearMe?: boolean }>;
}

function resolveInterest(context: FeedContext): Interest {
  const { profile } = context;
  const interest: Interest = { basis: 'POPULAR', districts: new Map(), provinceKeys: new Set(), points: [] };

  const hasBehaviourLocation = profile.districts.size > 0 || profile.points.length > 0;
  if (hasBehaviourLocation) {
    interest.basis = 'BEHAVIOR';
    for (const [key, share] of profile.districts) {
      if (share >= DISTRICT_SHARE_THRESHOLD) {
        interest.districts.set(key, share);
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
        interest.points.push({
          latitude: point.latitude,
          longitude: point.longitude,
          radiusKm: INTEREST_RADIUS_KM,
          strength: point.weight / maxWeight,
        });
      }
    }
  }

  // Vị trí hiện tại luôn là một khu vực đáng quan tâm, kể cả khi lịch sử của tài khoản nằm ở nơi khác
  // (ví dụ từng tìm phòng ở tỉnh khác, nay đang ở TP.HCM).
  if (context.latitude !== undefined && context.longitude !== undefined) {
    if (!hasBehaviourLocation) interest.basis = 'LOCATION';
    interest.points.push({
      latitude: context.latitude,
      longitude: context.longitude,
      radiusKm: NEAR_ME_RADIUS_KM,
      strength: hasBehaviourLocation ? NEAR_ME_STRENGTH : 1,
      nearMe: true,
    });
  }
  return interest;
}

/**
 * Nhóm của một tin: 2 = khu vực quan tâm, 1 = cùng tỉnh thành, 0 = nơi khác. Với nhóm 2, `strength`
 * cho biết người dùng quan tâm khu vực đó tới đâu, để khu vực được quan tâm nhất hiện lên trước và
 * khớp với tên khu vực nêu ở tiêu đề.
 */
function bandOf(
  listing: ListingCandidate,
  interest: Interest,
): { band: number; strength: number; nearMe: boolean } {
  const provinceKey = placeKey(listing.province);
  let strength = interest.districts.get(`${provinceKey}|${placeKey(listing.district)}`) ?? 0;
  let nearMe = false;
  for (const point of interest.points) {
    if (point.strength > strength && haversineKm(point.latitude, point.longitude, listing.latitude, listing.longitude) <= point.radiusKm) {
      strength = point.strength;
      nearMe = Boolean(point.nearMe);
    }
  }
  if (strength > 0) return { band: 2, strength: Math.round(strength * 10) / 10, nearMe };
  return { band: interest.provinceKeys.has(provinceKey) ? 1 : 0, strength: 0, nearMe: false };
}

export function rankHomeFeed(candidates: ListingCandidate[], context: FeedContext, options: FeedOptions = {}): RankedFeed {
  const interest = resolveInterest(context);
  const nowMs = context.now.getTime();

  // Vị trí hiện tại không có trong dữ liệu tin, nên tỉnh của "gần bạn" được suy từ chính các tin gần đó
  if (interest.points.some((point) => point.nearMe)) {
    for (const candidate of candidates) {
      if (bandOf(candidate, interest).nearMe) interest.provinceKeys.add(placeKey(candidate.province));
    }
  }

  const rows = candidates
    .filter((candidate) => !options.exclude?.has(candidate.id))
    .filter((candidate) => !options.category || categoryOf(candidate.roomType, candidate.rentalType) === options.category)
    .map((candidate) => ({
      candidate,
      ...bandOf(candidate, interest),
      vip: VIP_RANK[candidate.vipTier] ?? 0,
      spotlight: candidate.spotlightExpiresAt && candidate.spotlightExpiresAt.getTime() > nowMs ? 1 : 0,
      verified: candidate.isVerified ? 1 : 0,
      publishedAt: candidate.publishedAt?.getTime() ?? 0,
    }));

  rows.sort(
    (a, b) =>
      b.band - a.band ||
      b.strength - a.strength ||
      b.vip - a.vip ||
      b.spotlight - a.spotlight ||
      b.verified - a.verified ||
      b.publishedAt - a.publishedAt ||
      a.candidate.id.localeCompare(b.candidate.id),
  );

  // Tên khu vực ở tiêu đề lấy từ chính các tin đứng đầu danh sách, nên tiêu đề luôn khớp với nội dung.
  // Nêu tối đa hai khu vực; người quan tâm nhiều nơi hơn thế thì dùng tiêu đề chung.
  let areaLabel: string | undefined;
  if (interest.basis === 'BEHAVIOR') {
    const names: string[] = [];
    for (const row of rows) {
      if (row.band !== 2) break;
      const key = `${placeKey(row.candidate.province)}|${placeKey(row.candidate.district)}`;
      if (interest.districts.has(key) && !names.includes(row.candidate.district)) names.push(row.candidate.district);
    }
    // Chỉ nêu tên khi các khu vực đó đủ tin để lấp hàng đầu; nếu không, tiêu đề "Phòng quanh X" đứng
    // trên một danh sách hầu hết là tin nơi khác sẽ gây hiểu nhầm.
    // và chiếm ít nhất một nửa nhóm được xếp trước (phần còn lại có thể là tin quanh vị trí hiện tại).
    const named = rows.filter((row) => row.band === 2 && names.includes(row.candidate.district)).length;
    const prioritised = rows.filter((row) => row.band === 2).length;
    if ((names.length === 1 || names.length === 2) && named >= MIN_LISTINGS_TO_NAME_AREA && named * 2 >= prioritised) {
      areaLabel = names.join(' và ');
    }
  }
  const inArea = rows.filter((row) => row.band === 2);

  return {
    ordered: rows.map((row) => row.candidate),
    basis: inArea.length > 0 ? interest.basis : 'POPULAR',
    areaLabel,
    inAreaCount: inArea.length,
    nearYouCount: inArea.filter((row) => row.nearMe).length,
  };
}
