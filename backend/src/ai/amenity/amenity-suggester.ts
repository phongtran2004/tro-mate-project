import { AMENITY_GROUPS } from '../copilot/vocabulary';
import { findAccentedPhrase, TextToken, tokenize } from '../copilot/text';

/**
 * Gợi ý tiện ích còn thiếu khi chủ trọ đăng tin.
 *
 * Chủ trọ thường viết "có máy lạnh, tủ lạnh" trong mô tả hoặc đăng ảnh thấy rõ ban công nhưng quên
 * đánh dấu ở danh sách tiện ích, khiến tin không lọt bộ lọc tìm kiếm. Phần này chỉ ĐỀ XUẤT; chủ trọ
 * tự bấm chọn, hệ thống không tự thêm tiện ích vào tin.
 *
 * Tệp này là phần quy tắc (đọc mô tả), không gọi mô hình. Phần đọc ảnh nằm ở amenity-suggestion.service.
 */

export type SuggestionSource = 'DESCRIPTION' | 'PHOTO';

export interface AmenitySuggestion {
  /** Tên tiện ích đúng như trong danh mục. */
  name: string;
  sources: SuggestionSource[];
  /** Căn cứ để chủ trọ tự kiểm tra, ví dụ cụm từ trong mô tả. */
  evidence: string;
}

/**
 * Cụm từ đủ dùng khi người thuê tìm kiếm nhưng quá lỏng để kết luận phòng CÓ tiện ích đó:
 * "an ninh tốt" chưa chắc có camera, "được nấu ăn" chưa chắc có bếp riêng, "máy giặt" không rõ riêng hay chung.
 */
const TOO_LOOSE_FOR_SUGGESTION = new Set(['an ninh', 'an ninh tốt', 'nấu ăn', 'được nấu ăn', 'chỗ nấu ăn', 'máy giặt', 'khép kín']);

/** Từ phủ định đứng ngay trước tiện ích: "không có máy lạnh", "chưa có wifi". */
const NEGATIONS = new Set(['khong', 'ko', 'k', 'chua', 'chang', 'het', 'thieu']);
const NEGATION_FILLERS = new Set(['co', 'duoc', 'lap', 'trang', 'bi', 'kem', 'bao', 'gom']);

function isNegated(tokens: TextToken[], at: number): boolean {
  let index = at - 1;
  let fillers = 0;
  while (index >= 0 && NEGATION_FILLERS.has(tokens[index].plain) && fillers < 2) {
    index -= 1;
    fillers += 1;
  }
  return index >= 0 && NEGATIONS.has(tokens[index].plain);
}

interface PhraseRule {
  phrase: string;
  amenity: string;
}

/** Mỗi cụm từ dẫn tới đúng một tiện ích; cụm dài được xét trước để "máy giặt riêng" không bị đọc thành "máy giặt chung". */
const PHRASE_RULES: PhraseRule[] = AMENITY_GROUPS.flatMap((group) =>
  group.phrases
    .filter((phrase) => !TOO_LOOSE_FOR_SUGGESTION.has(phrase))
    .map((phrase) => ({
      phrase,
      amenity: group.dbNames.find((name) => name.toLowerCase().includes(phrase)) ?? group.dbNames[0],
    })),
)
  .concat([{ phrase: 'vệ sinh khép kín', amenity: 'Vệ sinh khép kín' }])
  .sort((a, b) => b.phrase.length - a.phrase.length);

/**
 * Tiện ích được nhắc tới trong tiêu đề và mô tả. Chỉ trả về tên có trong danh mục đang dùng và chưa
 * được chủ trọ chọn.
 */
export function suggestFromText(text: string, catalogue: readonly string[], selected: readonly string[] = []): AmenitySuggestion[] {
  const tokens = tokenize(text);
  const known = new Set(catalogue);
  const chosen = new Set(selected);
  const used = new Set<number>();
  const found = new Map<string, AmenitySuggestion>();

  for (const rule of PHRASE_RULES) {
    const at = findAccentedPhrase(tokens, rule.phrase, used);
    if (at < 0) continue;
    const length = tokenize(rule.phrase).length;
    for (let i = at; i < at + length; i += 1) used.add(i);
    if (isNegated(tokens, at)) continue;
    if (!known.has(rule.amenity) || chosen.has(rule.amenity) || found.has(rule.amenity)) continue;
    found.set(rule.amenity, { name: rule.amenity, sources: ['DESCRIPTION'], evidence: `Mô tả có nhắc "${rule.phrase}"` });
  }
  return [...found.values()];
}

/** Tiện ích nhìn thấy được trong ảnh. Những thứ như wifi, khóa vân tay, camera không suy ra từ ảnh phòng. */
export const PHOTO_DETECTABLE = [
  'Điều hòa / Máy lạnh',
  'Tủ lạnh',
  'Máy giặt riêng',
  'Ban công / Sân phơi',
  'Bếp riêng',
  'Gác lửng / Gác xép',
  'Bình nóng lạnh',
  'Giường + Nệm',
  'Tủ quần áo',
  'Bàn học / Bàn làm việc',
  'Tivi',
  'Vệ sinh khép kín',
  'Chỗ để xe máy',
] as const;

export const MIN_PHOTO_CONFIDENCE = 0.7;

export interface PhotoFinding {
  name: string;
  confidence: number;
  /** Mô tả ngắn điều mô hình thấy trong ảnh. */
  seen?: string;
}

/**
 * Lọc kết quả đọc ảnh của mô hình: chỉ giữ tên có trong danh sách cho phép và trong danh mục, đủ độ
 * tin cậy, chưa được chọn. Mô hình trả tên lạ hoặc tự bịa tiện ích thì bị bỏ.
 */
export function acceptPhotoFindings(
  findings: unknown,
  catalogue: readonly string[],
  selected: readonly string[] = [],
): AmenitySuggestion[] {
  if (!Array.isArray(findings)) return [];
  const allowed = new Set<string>(PHOTO_DETECTABLE.filter((name) => catalogue.includes(name)));
  const chosen = new Set(selected);
  const accepted = new Map<string, AmenitySuggestion>();
  for (const item of findings as PhotoFinding[]) {
    if (!item || typeof item.name !== 'string' || typeof item.confidence !== 'number') continue;
    if (!allowed.has(item.name) || chosen.has(item.name) || accepted.has(item.name)) continue;
    if (item.confidence < MIN_PHOTO_CONFIDENCE) continue;
    const seen = typeof item.seen === 'string' ? item.seen.trim().slice(0, 120) : '';
    accepted.set(item.name, { name: item.name, sources: ['PHOTO'], evidence: seen ? `Ảnh: ${seen}` : 'Nhìn thấy trong ảnh' });
  }
  return [...accepted.values()];
}

/** Gộp hai nguồn; tiện ích có ở cả mô tả lẫn ảnh được xếp trước vì chắc chắn hơn. */
export function mergeSuggestions(fromText: AmenitySuggestion[], fromPhotos: AmenitySuggestion[]): AmenitySuggestion[] {
  const merged = new Map<string, AmenitySuggestion>();
  for (const suggestion of fromText) merged.set(suggestion.name, { ...suggestion, sources: [...suggestion.sources] });
  for (const suggestion of fromPhotos) {
    const existing = merged.get(suggestion.name);
    if (existing) {
      existing.sources.push('PHOTO');
      existing.evidence = `${existing.evidence}; ${suggestion.evidence.toLowerCase()}`;
    } else {
      merged.set(suggestion.name, suggestion);
    }
  }
  return [...merged.values()].sort((a, b) => b.sources.length - a.sources.length);
}
