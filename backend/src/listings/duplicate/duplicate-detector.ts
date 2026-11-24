import { haversineKm, toWords } from '../../ai/copilot/text';

/**
 * Phát hiện tin trùng lặp. Hàm thuần, không gọi mô hình ngôn ngữ: kết quả lặp lại được và giải thích
 * được cho quản trị viên.
 *
 * Ba trường hợp được coi là nghi trùng:
 *   - SAME_ROOM       : cùng một phòng đã có tin đang hiển thị hoặc chờ duyệt.
 *   - REPOSTED_CONTENT: cùng người đăng, nội dung gần như y hệt, cùng giá, cùng địa điểm (đăng lại một
 *                       tin để chiếm chỗ hiển thị).
 *   - COPIED_CONTENT  : người đăng khác, nội dung mô tả giống phần lớn (sao chép tin của người khác).
 *
 * Trường hợp KHÔNG bị coi là trùng: một chủ trọ đăng nhiều phòng trong cùng dãy với mô tả tương tự
 * nhưng giá hoặc diện tích khác nhau. Đây là cách đăng bình thường.
 *
 * Tin nghi trùng không bị từ chối tự động mà chuyển cho quản trị viên xem, vì độ giống nội dung chỉ
 * là dấu hiệu, không phải bằng chứng.
 */

export type DuplicateKind = 'SAME_ROOM' | 'REPOSTED_CONTENT' | 'COPIED_CONTENT';

export interface DuplicateSubject {
  /** Bỏ qua chính tin này khi kiểm tra lúc chỉnh sửa. */
  id?: string;
  posterId: string;
  roomId?: string;
  title: string;
  description: string;
  rentalPrice: number;
  area?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  imageUrls?: string[];
}

export interface DuplicateCandidate extends DuplicateSubject {
  id: string;
}

export interface DuplicateMatch {
  listingId: string;
  title: string;
  kind: DuplicateKind;
  /** Độ giống nội dung, 0..1. */
  similarity: number;
  reasons: string[];
}

export const DUPLICATE_FLAG = 'DUPLICATE_SUSPECTED';

/** Mô tả ngắn hơn mức này thì không đủ căn cứ để kết luận sao chép (toàn cụm từ quen thuộc). */
const MIN_TOKENS_FOR_TEXT_EVIDENCE = 12;
const SHINGLE_SIZE = 3;
const REPOST_SIMILARITY = 0.85;
const COPY_SIMILARITY = 0.75;
/** Ngưỡng thấp hơn khi có thêm bằng chứng về vị trí và giá. */
const COPY_SIMILARITY_WITH_CONTEXT = 0.55;
const SAME_PLACE_KM = 0.1;
const SAME_PRICE_TOLERANCE = 0.05;

function tokens(text: string): string[] {
  return toWords(text).split(' ').filter(Boolean);
}

function shingles(words: string[]): Set<string> {
  const set = new Set<string>();
  if (words.length < SHINGLE_SIZE) {
    if (words.length) set.add(words.join(' '));
    return set;
  }
  for (let i = 0; i + SHINGLE_SIZE <= words.length; i += 1) set.add(words.slice(i, i + SHINGLE_SIZE).join(' '));
  return set;
}

/** Độ giống Jaccard trên các cụm 3 từ liên tiếp, không phân biệt dấu, hoa thường và dấu câu. */
export function textSimilarity(a: string, b: string): number {
  const left = shingles(tokens(a));
  const right = shingles(tokens(b));
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const item of left) if (right.has(item)) shared += 1;
  return shared / (left.size + right.size - shared);
}

function samePrice(a: number, b: number): boolean {
  if (a <= 0 || b <= 0) return false;
  return Math.abs(a - b) / Math.max(a, b) <= SAME_PRICE_TOLERANCE;
}

function sameArea(a?: number | null, b?: number | null): boolean {
  if (!a || !b) return true; // thiếu số liệu thì không dùng diện tích để loại trừ
  return Math.abs(a - b) / Math.max(a, b) <= 0.05;
}

function samePlace(a: DuplicateSubject, b: DuplicateSubject): boolean {
  if (a.latitude == null || a.longitude == null || b.latitude == null || b.longitude == null) return false;
  return haversineKm(a.latitude, a.longitude, b.latitude, b.longitude) <= SAME_PLACE_KM;
}

function sharedImages(a: DuplicateSubject, b: DuplicateSubject): number {
  if (!a.imageUrls?.length || !b.imageUrls?.length) return 0;
  const known = new Set(b.imageUrls);
  return a.imageUrls.filter((url) => known.has(url)).length;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

function compare(subject: DuplicateSubject, other: DuplicateCandidate): DuplicateMatch | undefined {
  const samePoster = subject.posterId === other.posterId;
  const base = { listingId: other.id, title: other.title };

  if (samePoster && subject.roomId && subject.roomId === other.roomId) {
    return { ...base, kind: 'SAME_ROOM', similarity: 1, reasons: ['Phòng này đã có một tin đang hiển thị hoặc chờ duyệt'] };
  }

  const subjectText = `${subject.title} ${subject.description}`;
  const otherText = `${other.title} ${other.description}`;
  const enoughText =
    tokens(subject.description).length >= MIN_TOKENS_FOR_TEXT_EVIDENCE &&
    tokens(other.description).length >= MIN_TOKENS_FOR_TEXT_EVIDENCE;
  const similarity = enoughText ? textSimilarity(subjectText, otherText) : 0;
  const images = sharedImages(subject, other);
  const place = samePlace(subject, other);
  const price = samePrice(subject.rentalPrice, other.rentalPrice);

  const reasons: string[] = [];
  if (similarity > 0) reasons.push(`Nội dung giống ${percent(similarity)}`);
  if (images > 0) reasons.push(`Dùng chung ${images} ảnh`);
  if (place) reasons.push('Cùng vị trí trên bản đồ');
  if (price) reasons.push('Cùng mức giá');

  if (samePoster) {
    // Cùng chủ: chỉ nghi khi mọi thứ đều trùng. Khác giá hoặc khác diện tích là phòng khác trong dãy.
    const identical = similarity >= REPOST_SIMILARITY && price && sameArea(subject.area, other.area);
    return identical ? { ...base, kind: 'REPOSTED_CONTENT', similarity, reasons } : undefined;
  }

  const copied =
    similarity >= COPY_SIMILARITY ||
    (similarity >= COPY_SIMILARITY_WITH_CONTEXT && place && price) ||
    // Ảnh dùng chung chỉ là bằng chứng khi cùng địa điểm: ảnh minh họa phổ biến có thể xuất hiện ở
    // nhiều tin không liên quan.
    (images > 0 && place);
  return copied ? { ...base, kind: 'COPIED_CONTENT', similarity, reasons } : undefined;
}

const KIND_ORDER: Record<DuplicateKind, number> = { SAME_ROOM: 0, COPIED_CONTENT: 1, REPOSTED_CONTENT: 2 };

export function findDuplicates(subject: DuplicateSubject, candidates: DuplicateCandidate[], limit = 3): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];
  for (const candidate of candidates) {
    if (subject.id && candidate.id === subject.id) continue;
    const match = compare(subject, candidate);
    if (match) matches.push(match);
  }
  return matches
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || b.similarity - a.similarity || a.listingId.localeCompare(b.listingId))
    .slice(0, limit);
}

const KIND_LABEL: Record<DuplicateKind, string> = {
  SAME_ROOM: 'phòng này đã có tin',
  REPOSTED_CONTENT: 'đăng lại nội dung của chính mình',
  COPIED_CONTENT: 'nội dung giống tin của người đăng khác',
};

/** Câu ghi chú cho quản trị viên. */
export function describeDuplicates(matches: DuplicateMatch[]): string {
  if (matches.length === 0) return '';
  const parts = matches.map(
    (match) => `"${match.title}" (${KIND_LABEL[match.kind]}; ${match.reasons.join(', ').toLowerCase()})`,
  );
  return `Nghi trùng với ${matches.length} tin: ${parts.join('; ')}. Cần quản trị viên xem lại trước khi hiển thị.`;
}
