import { MarketValue } from '../../discovery/pricing/market-value';
import { SearchSlots } from './copilot.types';
import { InsightRoom } from './copilot-llm.service';
import { ListingCandidate, MatchedListing, MatchReport } from './listing-matcher';
import { findAccentedPhrase, formatKm, formatVnd, normalizeVi, tokenize } from './text';
import { AMENITY_GROUPS, ROOM_TYPE_LABEL, SORT_LABEL } from './vocabulary';

/**
 * Soạn câu trả lời từ dữ liệu đã truy xuất. Phần chính của câu trả lời là mẫu xác định, nên con số,
 * tên phòng và số lượng luôn đúng với các thẻ phòng hiển thị bên dưới. Phần do AI viết chỉ là một
 * đoạn nhận xét ngắn và phải vượt qua kiểm tra đối chiếu dữ liệu mới được hiển thị.
 */

export const MAX_SHOWN = 3;

export interface ShownSelection {
  shown: MatchedListing[];
  exactCount: number;
}

/** Chọn phòng hiển thị: ưu tiên phòng khớp đủ, thiếu thì bù bằng phòng gần đúng. */
export function selectShown(report: MatchReport): ShownSelection {
  const shown = report.exact.slice(0, MAX_SHOWN);
  if (shown.length < MAX_SHOWN) shown.push(...report.near.slice(0, MAX_SHOWN - shown.length));
  return { shown, exactCount: report.exact.length };
}

function shortTitle(title: string): string {
  const clean = title.replace(/\s+/g, ' ').trim();
  return clean.length > 64 ? `${clean.slice(0, 61).trimEnd()}...` : clean;
}

export function roomLine(index: number, item: MatchedListing): string {
  const l = item.listing;
  const parts = [`${formatVnd(l.rentalPrice)}/tháng`, `${l.area} m²`, l.district];
  if (item.distanceKm !== undefined) parts.push(`cách ${formatKm(item.distanceKm)}`);
  if (l.isVerified) parts.push('đã xác thực');
  const note = item.notes.length ? ` (${item.notes.join('; ')})` : '';
  return `${index}. **${shortTitle(l.title)}** - ${parts.join(' · ')}${note}`;
}

function conditions(report: MatchReport): string {
  return report.appliedLabels.length ? ` (${report.appliedLabels.join(' · ')})` : '';
}

export interface SearchAnswerInput {
  slots: SearchSlots;
  report: MatchReport;
  selection: ShownSelection;
  insight?: string | null;
  /** Người dùng chưa nêu điều kiện nào. */
  unconstrained: boolean;
  /** Địa danh người dùng nêu mà hệ thống không có dữ liệu. */
  unknownLocation?: string;
  /** Vài khu vực đang có nhiều phòng, để gợi ý khi không tìm thấy gì. */
  popularAreas: string[];
}

export function composeSearchAnswer(input: SearchAnswerInput): string {
  const { report, selection, slots } = input;
  const { shown, exactCount } = selection;
  const exactShown = shown.filter((item) => item.exact);
  const nearShown = shown.filter((item) => !item.exact);
  const lines: string[] = [];

  if (input.unconstrained) {
    lines.push('Bạn cho mình biết **khu vực** và **ngân sách** để mình lọc sát hơn nhé. Trong lúc đó, đây là vài phòng đang nổi bật:');
    exactShown.forEach((item, i) => lines.push(roomLine(i + 1, item)));
    return lines.join('\n');
  }

  if (exactCount > 0) {
    const sortNote = slots.sort !== 'RELEVANCE' || slots.anchor ? `, xếp theo ${slots.anchor && slots.sort === 'RELEVANCE' ? 'gần nhất' : SORT_LABEL[slots.sort]}` : '';
    lines.push(
      exactCount > exactShown.length
        ? `Mình tìm thấy **${exactCount} phòng** khớp đủ điều kiện${conditions(report)}. Đây là ${exactShown.length} phòng đầu${sortNote}:`
        : `Mình tìm thấy **${exactCount} phòng** khớp đủ điều kiện${conditions(report)}${sortNote}:`,
    );
    exactShown.forEach((item, i) => lines.push(roomLine(i + 1, item)));
    if (nearShown.length) {
      lines.push('', 'Gần đúng, mỗi phòng lệch một điều kiện:');
      nearShown.forEach((item, i) => lines.push(roomLine(exactShown.length + i + 1, item)));
    }
  } else if (nearShown.length) {
    lines.push(`Chưa có phòng nào khớp đủ điều kiện${conditions(report)}. Có ${nearShown.length} phòng gần đúng, mỗi phòng lệch một điều kiện:`);
    nearShown.forEach((item, i) => lines.push(roomLine(i + 1, item)));
  } else if (input.unknownLocation) {
    lines.push(`Mình chưa tìm thấy tin nào ở hoặc nhắc tới **${input.unknownLocation}**${report.appliedLabels.length > 1 ? ` với các điều kiện bạn nêu` : ''}.`);
    if (input.popularAreas.length) lines.push(`Trọ Mate hiện có nhiều phòng ở ${input.popularAreas.join(', ')}. Bạn thử một khu vực trong số này nhé.`);
  } else {
    lines.push(`Hiện chưa có phòng nào khớp điều kiện${conditions(report)}.`);
  }

  if (input.insight) lines.push('', `**Nhận xét:** ${input.insight}`);

  const hasLocation = Boolean(slots.anchor || slots.district || slots.province || slots.keyword);
  if (!hasLocation && exactCount > MAX_SHOWN) {
    lines.push('', 'Các phòng này nằm ở nhiều tỉnh thành. Bạn cho mình biết khu vực muốn ở để lọc sát hơn nhé.');
  }

  if (exactCount < MAX_SHOWN && report.suggestions.length) {
    const options = report.suggestions
      .slice(0, 3)
      .map((s) => `"${s.prompt}" (thêm ${s.count} phòng)`);
    lines.push('', `Để có thêm lựa chọn, bạn có thể nhắn: ${options.join(', ')}.`);
  }
  return lines.join('\n');
}

export function searchQuickReplies(report: MatchReport, selection: ShownSelection): string[] {
  const replies: string[] = [];
  if (selection.exactCount < MAX_SHOWN) replies.push(...report.suggestions.slice(0, 2).map((s) => s.prompt));
  if (selection.shown.length >= 2) replies.push('So sánh phòng 1 và 2');
  if (selection.shown.length >= 1) replies.push('Đặt lịch xem phòng 1');
  if (selection.exactCount > 1) replies.push('Có phòng nào rẻ hơn không?');
  return replies.slice(0, 4);
}

export function toInsightRooms(shown: MatchedListing[]): InsightRoom[] {
  return shown.map((item, i) => ({
    label: `Phòng ${i + 1}`,
    title: shortTitle(item.listing.title),
    priceVnd: item.listing.rentalPrice,
    areaM2: item.listing.area,
    district: item.listing.district,
    amenities: item.listing.amenityNames,
    verified: item.listing.isVerified,
    distanceKm: item.distanceKm === undefined ? undefined : Math.round(item.distanceKm * 10) / 10,
    note: item.notes[0],
  }));
}

/**
 * Kiểm tra đoạn nhận xét do AI viết có bám dữ liệu hay không. Trả về `false` nếu đoạn văn bị cắt
 * dở, nhắc tới phòng không tồn tại, nêu con số không có trong dữ liệu, hoặc gán cho phòng một tiện
 * ích mà không phòng nào trong danh sách có.
 */
export function isGroundedInsight(text: string, shown: MatchedListing[], slots?: SearchSlots): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 20 || trimmed.length > 420) return false;
  if (!/[.!?…]["”)]?$/.test(trimmed)) return false;
  if (/\[Trọ Mate AI\]|^#|\n\s*[-*\d]/.test(trimmed)) return false;

  for (const match of trimmed.matchAll(/[Pp]hòng\s+(\d+)/g)) {
    const index = Number(match[1]);
    if (index < 1 || index > shown.length) return false;
  }

  const norm = normalizeVi(trimmed);
  const close = (value: number, pool: number[], tolerance: number) => pool.some((p) => Math.abs(p - value) <= tolerance);
  const prices = shown.map((item) => item.listing.rentalPrice);
  const areas = shown.map((item) => item.listing.area);
  const distances = shown.map((item) => item.distanceKm).filter((d): d is number => d !== undefined);
  // Con số tiền hợp lệ: giá của một phòng đang hiển thị hoặc ngân sách người dùng nêu. Khoản chênh
  // lệch giữa chúng chỉ hợp lệ khi câu văn nói rõ đó là chênh lệch ("rẻ hơn 600 nghìn").
  const budget = [slots?.minPrice, slots?.maxPrice].filter((v): v is number => v !== undefined);
  const stated = [...prices, ...budget];
  const priceGaps: number[] = [];
  for (const a of stated) for (const b of stated) if (a > b) priceGaps.push(a - b);
  if (slots?.anchor) distances.push(slots.anchor.radiusKm);
  const isDifference = (index: number) => /(hon|chenh|lech|tiet kiem|cach biet|them|bot)\s*(khoang\s*|toi\s*|den\s*)?$/.test(norm.slice(Math.max(0, index - 24), index));
  const moneyOk = (value: number, index: number) =>
    close(value, stated, 60_000) || (isDifference(index) && close(value, priceGaps, 60_000));

  for (const match of norm.matchAll(/(\d+(?:[.,]\d+)*)\s*(trieu|tr|nghin|ngan|k|m2|km|m)(?![a-z0-9])/g)) {
    const raw = match[1];
    const unit = match[2];
    const value = Number(raw.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
    if (Number.isNaN(value)) return false;
    if (unit === 'trieu' || unit === 'tr') {
      if (!moneyOk(value * 1_000_000, match.index ?? 0)) return false;
    } else if (unit === 'nghin' || unit === 'ngan' || unit === 'k') {
      if (!moneyOk(value * 1000, match.index ?? 0)) return false;
    } else if (unit === 'm2') {
      if (!close(value, areas, 0.6)) return false;
    } else if (unit === 'km') {
      if (!close(value, distances, 0.15)) return false;
    } else if (unit === 'm') {
      if (!close(value / 1000, distances, 0.1)) return false;
    }
  }
  // Số tiền viết liền ("3.500.000") cũng phải có trong dữ liệu
  for (const match of norm.matchAll(/\d{1,3}(?:[.,]\d{3}){1,2}/g)) {
    if (!moneyOk(Number(match[0].replace(/[.,]/g, '')), match.index ?? 0)) return false;
  }

  const tokens = tokenize(trimmed);
  const present = new Set(shown.flatMap((item) => item.listing.amenityNames));
  for (const group of AMENITY_GROUPS) {
    const mentioned = group.phrases.some((phrase) => findAccentedPhrase(tokens, phrase) >= 0);
    if (mentioned && !group.dbNames.some((name) => present.has(name))) return false;
  }
  return true;
}

function listingFacts(l: ListingCandidate): string[] {
  // Dùng đúng tên tiện ích chủ trọ đã khai báo, để số lượng ở đây khớp với phần kết luận bên dưới
  const amenityLabels = l.amenityNames;
  return [
    `- Giá thuê: ${formatVnd(l.rentalPrice)}/tháng`,
    `- Diện tích: ${l.area} m², ở tối đa ${l.maxOccupants} người`,
    `- Loại: ${ROOM_TYPE_LABEL[l.roomType]}${l.rentalType === 'SHARED' ? ' (ở ghép)' : ''}`,
    `- Khu vực: ${l.district}, ${l.province}`,
    `- Tiện ích (${amenityLabels.length}): ${amenityLabels.length ? amenityLabels.join(', ') : 'tin không liệt kê'}`,
    `- ${l.isVerified ? 'Tin đã xác thực' : 'Tin chưa xác thực'}`,
  ];
}

/** Một dòng giá/m² so với mặt bằng nhóm tham chiếu, ví dụ "128 nghìn/m² (mặt bằng studio ở Quận Gò Vấp: 145 nghìn/m², rẻ hơn 12%)". */
function marketFact(market: MarketValue): string {
  const position =
    market.verdict === 'FAIR'
      ? 'ngang mặt bằng'
      : `${market.verdict === 'CHEAP' ? 'rẻ hơn' : 'cao hơn'} ${Math.abs(market.deltaPct)}%`;
  return `- Giá/m²: ${formatVnd(market.pricePerM2)}/m² (mặt bằng ${market.groupLabel}: ${formatVnd(market.medianPricePerM2)}/m², ${position})`;
}

/** Bảng so sánh xác định giữa các phòng, kèm kết luận tính trực tiếp từ dữ liệu. */
export function composeComparison(items: Array<{ index: number; listing: ListingCandidate; market?: MarketValue }>): string {
  const lines: string[] = ['### So sánh các phòng'];
  for (const { index, listing, market } of items) {
    lines.push('', `**Phòng ${index} - ${shortTitle(listing.title)}**`, ...listingFacts(listing));
    if (market) lines.push(marketFact(market));
  }

  const by = <T>(score: (l: ListingCandidate) => T, better: (a: T, b: T) => boolean) => {
    let best = items[0];
    let tie = false;
    for (const item of items.slice(1)) {
      const a = score(item.listing);
      const b = score(best.listing);
      if (better(a, b)) {
        best = item;
        tie = false;
      } else if (a === b) {
        tie = true;
      }
    }
    return tie ? undefined : best;
  };
  const cheapest = by((l) => l.rentalPrice, (a, b) => a < b);
  const largest = by((l) => l.area, (a, b) => a > b);
  const richest = by((l) => l.amenityNames.length, (a, b) => a > b);
  const perM2 = by((l) => Math.round(l.rentalPrice / Math.max(l.area, 1)), (a, b) => a < b);

  const verdict: string[] = [];
  if (cheapest) verdict.push(`- Rẻ nhất: Phòng ${cheapest.index} (${formatVnd(cheapest.listing.rentalPrice)}/tháng)`);
  if (largest) verdict.push(`- Rộng nhất: Phòng ${largest.index} (${largest.listing.area} m²)`);
  if (perM2) verdict.push(`- Giá mỗi m² thấp nhất: Phòng ${perM2.index} (${formatVnd(Math.round(perM2.listing.rentalPrice / Math.max(perM2.listing.area, 1)))}/m²)`);
  if (richest) verdict.push(`- Nhiều tiện ích nhất: Phòng ${richest.index} (${richest.listing.amenityNames.length} tiện ích)`);
  const bestDeal = bestMarketDeal(items);
  if (bestDeal) {
    const { deltaPct, verdict: position, groupLabel } = bestDeal.market;
    if (position === 'PRICEY') {
      // Không gọi là "hời" khi mọi phòng đều đắt hơn mặt bằng
      verdict.push(`- Các phòng đều cao hơn mặt bằng; gần mặt bằng nhất: Phòng ${bestDeal.index} (cao hơn ${deltaPct}% so với mặt bằng ${groupLabel})`);
    } else {
      const relation = position === 'CHEAP' ? `rẻ hơn ${Math.abs(deltaPct)}% so với` : 'ngang';
      verdict.push(`- Hời nhất so với mặt bằng khu vực: Phòng ${bestDeal.index} (${relation} mặt bằng ${groupLabel})`);
    }
  }
  if (verdict.length) lines.push('', '**Kết luận từ dữ liệu:**', ...verdict);
  lines.push('', 'Tiện ích lấy theo thông tin chủ trọ khai báo; bạn nên xem phòng trực tiếp trước khi quyết định.');
  return lines.join('\n');
}

/**
 * Phòng có giá thấp nhất so với mặt bằng của chính nó (mỗi phòng so với nhóm tham chiếu riêng, nên
 * phòng rẻ nhất về tổng giá chưa chắc là phòng hời nhất). Chỉ kết luận khi ít nhất hai phòng có nhận
 * định giá và không có hai phòng bằng điểm.
 */
function bestMarketDeal<T extends { market?: MarketValue }>(items: T[]): (T & { market: MarketValue }) | undefined {
  const priced = items
    .filter((item): item is T & { market: MarketValue } => Boolean(item.market))
    .sort((a, b) => a.market.deltaPct - b.market.deltaPct);
  if (priced.length < 2 || priced[0].market.deltaPct === priced[1].market.deltaPct) return undefined;
  return priced[0];
}
