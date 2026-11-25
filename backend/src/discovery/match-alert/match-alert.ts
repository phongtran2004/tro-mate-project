import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { locationAffinity, PreferenceProfile, priceAffinity } from '../recommendation/recommendation-engine';

/**
 * Thông báo "có phòng mới phù hợp" (quy tắc trên hồ sơ sở thích ngầm định, không hỏi người dùng điều gì).
 *
 * Một tin mới chỉ được báo cho người mà hành vi gần đây cho thấy rõ họ đang tìm ở đúng khu vực đó và
 * trong tầm giá đó. Ngưỡng đặt cao có chủ ý: thông báo sai làm người dùng tắt chú ý nhanh hơn nhiều so
 * với việc bỏ sót một tin (tin bỏ sót vẫn xuất hiện ở mục gợi ý trên trang chủ).
 */

export const LISTING_MATCH = 'LISTING_MATCH';

/** Tổng sức nặng hành vi tối thiểu: tương đương một lần tìm kiếm cộng một lần xem, hoặc một lần lưu tin. */
export const MIN_EVIDENCE = 4;
export const MIN_LOCATION_AFFINITY = 0.55;
export const MIN_PRICE_AFFINITY = 0.5;
/** Mỗi người nhận tối đa chừng này thông báo tin mới trong 24 giờ. */
export const DAILY_ALERT_CAP = 2;
/** Chỉ xét người có hoạt động tìm phòng trong khoảng này. */
export const AUDIENCE_WINDOW_DAYS = 30;
export const MAX_AUDIENCE = 300;
/** Tin xuất bản lâu hơn mức này thì không còn là "tin mới". */
export const FRESH_LISTING_HOURS = 48;
export const LISTING_BATCH = 20;

export interface MatchResult {
  /** 0..1, dùng để chọn tin phù hợp nhất khi một người khớp nhiều tin. */
  strength: number;
  reason: string;
}

export function matchListing(listing: ListingCandidate, profile: PreferenceProfile): MatchResult | null {
  if (profile.evidence < MIN_EVIDENCE) return null;
  // Phải biết khu vực người này quan tâm từ chính hành vi của họ; không suy đoán theo mật độ tin
  const location = locationAffinity(listing, profile);
  if (location === undefined || location < MIN_LOCATION_AFFINITY) return null;
  const price = priceAffinity(listing, profile);
  if (price !== undefined && price < MIN_PRICE_AFFINITY) return null;

  const wantsRoomType = profile.roomTypes.size > 0 ? profile.roomTypes.get(listing.roomType) ?? 0 : undefined;
  const reasons = ['ở khu vực bạn hay xem'];
  if (price !== undefined) reasons.push('trong tầm giá bạn quan tâm');
  if (wantsRoomType !== undefined && wantsRoomType >= 0.8) reasons.push('đúng loại phòng bạn hay tìm');

  return {
    strength: 0.55 * location + 0.35 * (price ?? 0.5) + 0.1 * (wantsRoomType ?? 0.5),
    reason: reasons.join(', '),
  };
}

export interface AudienceMember {
  userId: string;
  profile: PreferenceProfile;
  /** Số thông báo tin mới người này đã nhận trong 24 giờ qua. */
  sentRecently: number;
}

export interface MatchNotice {
  userId: string;
  category: string;
  title: string;
  content: string;
  referenceId: string;
  actionUrl: string;
}

/** "3,5 triệu", "800 nghìn": cách người thuê trọ nói về giá. */
export function formatRent(price: number): string {
  if (price >= 1_000_000) {
    const millions = Math.round(price / 100_000) / 10;
    return `${String(millions).replace('.', ',')} triệu`;
  }
  return `${Math.round(price / 1000)} nghìn`;
}

export function matchNotice(userId: string, listing: ListingCandidate, match: MatchResult): MatchNotice {
  const place = [listing.district, listing.province].filter(Boolean).join(', ');
  return {
    userId,
    category: LISTING_MATCH,
    title: 'Có phòng mới phù hợp với bạn',
    content: `"${listing.title}" · ${formatRent(listing.rentalPrice)}/tháng${place ? ` · ${place}` : ''}. Phòng này ${match.reason}.`,
    referenceId: listing.id,
    actionUrl: `/phong-tro/${listing.id}`,
  };
}

/**
 * Chọn thông báo cần gửi: mỗi người chỉ nhận các tin khớp nhất, không vượt hạn mức trong ngày, và không
 * ai được báo về tin của chính mình.
 */
export function pickAlerts(listings: ListingCandidate[], audience: AudienceMember[]): MatchNotice[] {
  const notices: MatchNotice[] = [];
  for (const member of audience) {
    const room = DAILY_ALERT_CAP - member.sentRecently;
    if (room <= 0) continue;
    const matches = listings
      .filter((listing) => listing.posterId !== member.userId)
      .map((listing) => ({ listing, match: matchListing(listing, member.profile) }))
      .filter((item): item is { listing: ListingCandidate; match: MatchResult } => item.match !== null)
      .sort((a, b) => b.match.strength - a.match.strength)
      .slice(0, room);
    for (const { listing, match } of matches) notices.push(matchNotice(member.userId, listing, match));
  }
  return notices;
}
