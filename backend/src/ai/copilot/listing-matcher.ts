import { RentalType, RoomType } from '@prisma/client';
import { SearchSlots, SlotName, SortOrder } from './copilot.types';
import { placeKey } from './gazetteer';
import { formatKm, formatVnd, hasAnyPhrase, haversineKm, toWords } from './text';
import { AMENITY_BY_KEY, POLICY_BY_KEY, ROOM_TYPE_LABEL } from './vocabulary';

/**
 * So khớp tin đăng với điều kiện tìm phòng, hoàn toàn xác định (không dùng AI).
 *
 * Mỗi điều kiện cho ra một trong ba kết quả: đạt, gần đạt (kèm ghi chú nói rõ lệch ở đâu) hoặc không
 * đạt. Nhờ đó trợ lý luôn nói được phòng nào khớp đủ, phòng nào chỉ gần đúng và vì sao, thay vì âm
 * thầm nới điều kiện.
 */

export interface ListingCandidate {
  id: string;
  title: string;
  description: string;
  rentalPrice: number;
  area: number;
  maxOccupants: number;
  roomType: RoomType;
  rentalType: RentalType;
  amenityNames: string[];
  province: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  vipTier: string;
  priorityLevel: number;
  isVerified: boolean;
  aiTrustScore: number | null;
  publishedAt: Date | null;
  imageUrl: string | null;
  posterId: string;
  /** Thời điểm hết hiệu lực đẩy tin, nếu tin đang được đẩy. */
  spotlightExpiresAt?: Date | null;
}

type Verdict = 'PASS' | 'NEAR' | 'FAIL';

interface ConstraintResult {
  verdict: Verdict;
  note?: string;
}

interface Constraint {
  slot: SlotName;
  /** Nhãn ngắn hiển thị cho người dùng, ví dụ "dưới 3 triệu". */
  label: string;
  test(listing: PreparedListing): ConstraintResult;
}

interface PreparedListing extends ListingCandidate {
  provinceKey: string;
  districtKey: string;
  text: string;
  distanceKm?: number;
}

export interface MatchedListing {
  listing: ListingCandidate;
  exact: boolean;
  /** Ghi chú độ lệch của phòng gần đúng (rỗng với phòng khớp đủ). */
  notes: string[];
  distanceKm?: number;
}

export interface RelaxationSuggestion {
  slot: SlotName;
  /** Câu người dùng có thể bấm để nới điều kiện; phải là câu mà bộ hiểu câu hỏi đọc lại được. */
  prompt: string;
  /** Số phòng khớp đủ nếu bỏ điều kiện này. */
  count: number;
}

export interface MatchReport {
  /** Phòng khớp đủ mọi điều kiện, đã sắp xếp. */
  exact: MatchedListing[];
  /** Phòng lệch đúng một điều kiện trong giới hạn cho phép, đã sắp xếp. */
  near: MatchedListing[];
  /** Nhãn các điều kiện đang áp dụng. */
  appliedLabels: string[];
  suggestions: RelaxationSuggestion[];
}

const PRICE_TOLERANCE = 0.15;
const AREA_TOLERANCE = 0.15;
const NEAR_RADIUS_FACTOR = 2;

function buildConstraints(slots: SearchSlots): Constraint[] {
  const constraints: Constraint[] = [];

  if (slots.anchor) {
    const anchor = slots.anchor;
    const isUser = anchor.kind === 'USER';
    constraints.push({
      slot: 'location',
      label: `trong ${formatKm(anchor.radiusKm)} quanh ${anchor.name}`,
      test: (l) => {
        const distance = l.distanceKm ?? Infinity;
        if (distance <= anchor.radiusKm) return { verdict: 'PASS' };
        if (distance <= anchor.radiusKm * NEAR_RADIUS_FACTOR) {
          return { verdict: 'NEAR', note: `cách ${isUser ? 'bạn' : anchor.name} ${formatKm(distance)}, xa hơn bán kính ${formatKm(anchor.radiusKm)}` };
        }
        return { verdict: 'FAIL' };
      },
    });
  } else if (slots.district) {
    const districtKey = placeKey(slots.district);
    const provinceKey = placeKey(slots.province);
    constraints.push({
      slot: 'location',
      label: `ở ${slots.district}`,
      test: (l) => {
        if (provinceKey && l.provinceKey !== provinceKey) return { verdict: 'FAIL' };
        if (l.districtKey === districtKey) return { verdict: 'PASS' };
        return { verdict: 'NEAR', note: `ở ${l.district}, không thuộc ${slots.district}` };
      },
    });
  } else if (slots.province) {
    const provinceKey = placeKey(slots.province);
    constraints.push({
      slot: 'location',
      label: `ở ${slots.province}`,
      test: (l) => ({ verdict: l.provinceKey === provinceKey ? 'PASS' : 'FAIL' }),
    });
  } else if (slots.keyword) {
    const keyword = toWords(slots.keyword);
    constraints.push({
      slot: 'location',
      label: `gần "${slots.keyword}"`,
      test: (l) => ({ verdict: hasAnyPhrase(l.text, [keyword]) ? 'PASS' : 'FAIL' }),
    });
  }

  if (slots.minPrice !== undefined || slots.maxPrice !== undefined) {
    const { minPrice, maxPrice } = slots;
    const label =
      minPrice !== undefined && maxPrice !== undefined
        ? `giá ${formatVnd(minPrice)} - ${formatVnd(maxPrice)}`
        : maxPrice !== undefined
          ? `giá dưới ${formatVnd(maxPrice)}`
          : `giá từ ${formatVnd(minPrice!)}`;
    constraints.push({
      slot: 'price',
      label,
      test: (l) => {
        if (maxPrice !== undefined && l.rentalPrice > maxPrice) {
          return l.rentalPrice <= maxPrice * (1 + PRICE_TOLERANCE)
            ? { verdict: 'NEAR', note: `giá ${formatVnd(l.rentalPrice)}, cao hơn ngân sách ${formatVnd(l.rentalPrice - maxPrice)}` }
            : { verdict: 'FAIL' };
        }
        if (minPrice !== undefined && l.rentalPrice < minPrice) {
          return l.rentalPrice >= minPrice * (1 - PRICE_TOLERANCE)
            ? { verdict: 'NEAR', note: `giá ${formatVnd(l.rentalPrice)}, thấp hơn mức bạn nêu` }
            : { verdict: 'FAIL' };
        }
        return { verdict: 'PASS' };
      },
    });
  }

  if (slots.minArea !== undefined || slots.maxArea !== undefined) {
    const { minArea, maxArea } = slots;
    const label =
      minArea !== undefined && maxArea !== undefined
        ? `diện tích ${minArea} - ${maxArea} m²`
        : minArea !== undefined
          ? `diện tích từ ${minArea} m²`
          : `diện tích dưới ${maxArea} m²`;
    constraints.push({
      slot: 'area',
      label,
      test: (l) => {
        if (minArea !== undefined && l.area < minArea) {
          return l.area >= minArea * (1 - AREA_TOLERANCE)
            ? { verdict: 'NEAR', note: `rộng ${l.area} m², nhỏ hơn yêu cầu` }
            : { verdict: 'FAIL' };
        }
        if (maxArea !== undefined && l.area > maxArea) {
          return l.area <= maxArea * (1 + AREA_TOLERANCE)
            ? { verdict: 'NEAR', note: `rộng ${l.area} m², lớn hơn yêu cầu` }
            : { verdict: 'FAIL' };
        }
        return { verdict: 'PASS' };
      },
    });
  }

  if (slots.roomTypes.length > 0) {
    constraints.push({
      slot: 'roomTypes',
      label: slots.roomTypes.map((type) => ROOM_TYPE_LABEL[type]).join(' hoặc '),
      test: (l) => ({ verdict: slots.roomTypes.includes(l.roomType) ? 'PASS' : 'FAIL' }),
    });
  }

  if (slots.rentalType) {
    constraints.push({
      slot: 'rentalType',
      label: slots.rentalType === RentalType.SHARED ? 'ở ghép' : 'ở riêng',
      test: (l) => ({ verdict: l.rentalType === slots.rentalType ? 'PASS' : 'FAIL' }),
    });
  }

  if (slots.occupants !== undefined) {
    const occupants = slots.occupants;
    constraints.push({
      slot: 'occupants',
      label: `ở được ${occupants} người`,
      test: (l) => ({ verdict: l.maxOccupants >= occupants ? 'PASS' : 'FAIL' }),
    });
  }

  for (const key of slots.amenities) {
    const group = AMENITY_BY_KEY.get(key);
    if (!group) continue;
    constraints.push({
      slot: `amenity:${key}`,
      label: `có ${group.label}`,
      test: (l) =>
        group.dbNames.some((name) => l.amenityNames.includes(name))
          ? { verdict: 'PASS' }
          : { verdict: 'NEAR', note: `tin không ghi có ${group.label}` },
    });
  }

  for (const key of slots.policies) {
    const policy = POLICY_BY_KEY.get(key);
    if (!policy) continue;
    constraints.push({
      slot: `policy:${key}`,
      label: policy.label,
      test: (l) => {
        if (hasAnyPhrase(l.text, policy.negative)) return { verdict: 'FAIL' };
        if (hasAnyPhrase(l.text, policy.positive)) return { verdict: 'PASS' };
        return { verdict: 'NEAR', note: `tin không ghi rõ ${policy.label}` };
      },
    });
  }

  return constraints;
}

function commercialScore(l: ListingCandidate): number {
  // Cùng thứ tự ưu tiên với trang tìm kiếm: hạng VIP, rồi tin xác thực, rồi độ tin cậy, rồi độ mới.
  const recency = l.publishedAt ? l.publishedAt.getTime() / 1e13 : 0;
  return l.priorityLevel * 100 + (l.isVerified ? 10 : 0) + (l.aiTrustScore ?? 0) / 100 + recency;
}

function comparator(sort: SortOrder, hasAnchor: boolean) {
  return (a: MatchedListing, b: MatchedListing): number => {
    const byRelevance = () =>
      hasAnchor
        ? (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
        : commercialScore(b.listing) - commercialScore(a.listing);
    switch (sort) {
      case 'PRICE_ASC':
        return a.listing.rentalPrice - b.listing.rentalPrice || byRelevance();
      case 'PRICE_DESC':
        return b.listing.rentalPrice - a.listing.rentalPrice || byRelevance();
      case 'AREA_DESC':
        return b.listing.area - a.listing.area || byRelevance();
      case 'NEWEST':
        return (b.listing.publishedAt?.getTime() ?? 0) - (a.listing.publishedAt?.getTime() ?? 0);
      case 'NEAREST':
        return (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || byRelevance();
      default:
        return byRelevance();
    }
  };
}

/**
 * Một cách nới điều kiện cụ thể: câu để người dùng bấm, và bộ điều kiện sau khi nới. Số phòng thêm
 * được đếm bằng chính bộ điều kiện này, nên con số hiển thị luôn đúng với thao tác được gợi ý.
 */
function relaxation(slot: SlotName, label: string, slots: SearchSlots): { prompt: string; relaxed: SearchSlots } {
  if (slot === 'price') {
    if (slots.maxPrice !== undefined) {
      const raised = Math.ceil((slots.maxPrice * 1.2) / 100_000) * 100_000;
      return { prompt: `Tăng ngân sách lên ${formatVnd(raised)}`, relaxed: { ...slots, maxPrice: raised } };
    }
    return { prompt: 'Bỏ điều kiện giá', relaxed: { ...slots, minPrice: undefined, maxPrice: undefined } };
  }
  if (slot === 'location') {
    if (slots.anchor) {
      const radiusKm = slots.anchor.radiusKm * 2;
      return { prompt: `Mở rộng bán kính lên ${formatKm(radiusKm)}`, relaxed: { ...slots, anchor: { ...slots.anchor, radiusKm } } };
    }
    if (slots.district && slots.province) {
      return { prompt: `Xem cả ${slots.province}`, relaxed: { ...slots, district: undefined } };
    }
    return {
      prompt: 'Bỏ điều kiện khu vực',
      relaxed: { ...slots, province: undefined, district: undefined, keyword: undefined },
    };
  }
  if (slot === 'area') return { prompt: 'Bỏ điều kiện diện tích', relaxed: { ...slots, minArea: undefined, maxArea: undefined } };
  if (slot === 'roomTypes') return { prompt: 'Bỏ điều kiện loại phòng', relaxed: { ...slots, roomTypes: [] } };
  if (slot === 'rentalType') return { prompt: 'Bỏ điều kiện ở ghép/ở riêng', relaxed: { ...slots, rentalType: undefined } };
  if (slot === 'occupants') return { prompt: 'Bỏ điều kiện số người ở', relaxed: { ...slots, occupants: undefined } };
  if (slot.startsWith('amenity:')) {
    return {
      prompt: `Không cần ${label.replace(/^có /, '')}`,
      relaxed: { ...slots, amenities: slots.amenities.filter((key) => key !== slot.slice(8)) },
    };
  }
  return {
    prompt: `Không cần ${label}`,
    relaxed: { ...slots, policies: slots.policies.filter((key) => key !== slot.slice(7)) },
  };
}

function prepare(candidates: ListingCandidate[], slots: SearchSlots): PreparedListing[] {
  const anchor = slots.anchor;
  return candidates.map((candidate) => ({
    ...candidate,
    provinceKey: placeKey(candidate.province),
    districtKey: placeKey(candidate.district),
    text: toWords(`${candidate.title} ${candidate.address} ${candidate.description}`),
    distanceKm: anchor
      ? haversineKm(anchor.latitude, anchor.longitude, candidate.latitude, candidate.longitude)
      : undefined,
  }));
}

function countExact(prepared: PreparedListing[], slots: SearchSlots): number {
  const constraints = buildConstraints(slots);
  return prepared.filter((listing) => constraints.every((c) => c.test(listing).verdict === 'PASS')).length;
}

/** So khớp toàn bộ ứng viên với điều kiện và trả về báo cáo có cấu trúc. */
export function matchListings(candidates: ListingCandidate[], slots: SearchSlots): MatchReport {
  const constraints = buildConstraints(slots);
  const anchor = slots.anchor;
  const prepared = prepare(candidates, slots);

  const exact: MatchedListing[] = [];
  const near: MatchedListing[] = [];
  /** Điều kiện là lý do DUY NHẤT khiến ít nhất một phòng bị loại: chỉ những điều kiện này mới đáng nới. */
  const blocking = new Set<SlotName>();
  const offLocation = new Set<string>();

  for (const listing of prepared) {
    const failing: Array<{ constraint: Constraint; result: ConstraintResult }> = [];
    for (const constraint of constraints) {
      const result = constraint.test(listing);
      if (result.verdict !== 'PASS') failing.push({ constraint, result });
    }
    const matched: MatchedListing = {
      listing,
      exact: failing.length === 0,
      notes: [],
      distanceKm: listing.distanceKm,
    };
    if (failing.length === 0) {
      exact.push(matched);
    } else if (failing.length === 1) {
      blocking.add(failing[0].constraint.slot);
      if (failing[0].result.verdict === 'NEAR') {
        matched.notes = [failing[0].result.note ?? ''];
        if (failing[0].constraint.slot === 'location') offLocation.add(listing.id);
        near.push(matched);
      }
    }
  }

  const compare = comparator(slots.sort, Boolean(anchor));
  exact.sort(compare);
  // Phòng gần đúng: phòng vẫn ở đúng khu vực người dùng chọn được xếp trước phòng ở khu vực khác
  near.sort((a, b) => Number(offLocation.has(a.listing.id)) - Number(offLocation.has(b.listing.id)) || compare(a, b));

  const suggestions: RelaxationSuggestion[] = constraints
    .filter((constraint) => blocking.has(constraint.slot))
    .map((constraint) => {
      const { prompt, relaxed } = relaxation(constraint.slot, constraint.label, slots);
      return { slot: constraint.slot, prompt, count: countExact(prepared, relaxed) - exact.length };
    })
    .filter((suggestion) => suggestion.count > 0)
    .sort((a, b) => b.count - a.count);

  return { exact, near, appliedLabels: constraints.map((c) => c.label), suggestions };
}
