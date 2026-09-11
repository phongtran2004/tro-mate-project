/**
 * Vietnamese Text Normalizer
 *
 * Xử lý normalize text trước khi đưa vào parser:
 * - Lowercase
 * - Trim + collapse multiple spaces
 * - Remove Vietnamese diacritics (unaccent)
 * - Xử lý viết tắt phổ biến
 * - Remove punctuation không cần thiết
 */

// ── Vietnamese diacritics mapping ──
// Map từng ký tự có dấu → không dấu
const DIACRITICS_MAP: Record<string, string> = {
  // a
  à: 'a', á: 'a', ả: 'a', ã: 'a', ạ: 'a',
  ă: 'a', ằ: 'a', ắ: 'a', ẳ: 'a', ẵ: 'a', ặ: 'a',
  â: 'a', ầ: 'a', ấ: 'a', ẩ: 'a', ẫ: 'a', ậ: 'a',
  // e
  è: 'e', é: 'e', ẻ: 'e', ẽ: 'e', ẹ: 'e',
  ê: 'e', ề: 'e', ế: 'e', ể: 'e', ễ: 'e', ệ: 'e',
  // i
  ì: 'i', í: 'i', ỉ: 'i', ĩ: 'i', ị: 'i',
  // o
  ò: 'o', ó: 'o', ỏ: 'o', õ: 'o', ọ: 'o',
  ô: 'o', ồ: 'o', ố: 'o', ổ: 'o', ỗ: 'o', ộ: 'o',
  ơ: 'o', ờ: 'o', ớ: 'o', ở: 'o', ỡ: 'o', ợ: 'o',
  // u
  ù: 'u', ú: 'u', ủ: 'u', ũ: 'u', ụ: 'u',
  ư: 'u', ừ: 'u', ứ: 'u', ử: 'u', ữ: 'u', ự: 'u',
  // y
  ỳ: 'y', ý: 'y', ỷ: 'y', ỹ: 'y', ỵ: 'y',
  // d
  đ: 'd',
};

/**
 * Remove Vietnamese diacritics from text.
 * "Phòng trọ Quận 3" → "Phong tro Quan 3"
 */
export function removeVietnameseDiacritics(text: string): string {
  return text
    .split('')
    .map((char) => DIACRITICS_MAP[char] || DIACRITICS_MAP[char.toLowerCase()]?.toUpperCase() || char)
    .join('');
}

/**
 * Full normalize: lowercase + unaccent + trim + collapse spaces + remove unwanted punctuation.
 *
 * Input:  "  Studio  Quận 3  dưới 5 triệu  có MÁY LẠNH!  "
 * Output: "studio quan 3 duoi 5 trieu co may lanh"
 */
export function normalizeQuery(text: string): string {
  let result = text.toLowerCase().trim();

  // Remove Vietnamese diacritics
  result = removeVietnameseDiacritics(result);

  // Remove punctuation except digits, letters, spaces, hyphens, dots (for prices), and special chars needed
  // Keep: a-z 0-9 space . , - / (needed for price patterns like 4.5, 4,5, 3-5, 20m²)
  result = result.replace(/[^\w\s.,\-/²]/g, ' ');

  // Collapse multiple spaces
  result = result.replace(/\s+/g, ' ').trim();

  // ── Common Vietnamese misspelling corrections ──
  // These are phonetically similar pairs that users often confuse
  const SPELL_CORRECTIONS: Array<[RegExp, string]> = [
    [/\bkhep kinh\b/g, 'khep kin'],       // kín / kính
    [/\bnong lang\b/g, 'nong lanh'],       // lạnh / lảng
    [/\bthoang mat\b/g, 'thoang mat'],     // already correct but common
    [/\bkhoa van tey\b/g, 'khoa van tay'], // tay / tey
  ];
  for (const [pattern, replacement] of SPELL_CORRECTIONS) {
    result = result.replace(pattern, replacement);
  }

  return result;
}
