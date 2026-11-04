/**
 * @file moderationValidator.ts
 * @description Client-side fast moderation validator to detect profanity / inappropriate terms / scams in real-time.
 */

function removeVietnameseAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

/**
 * Danh sách các cụm từ nhạy cảm và vi phạm nghiêm trọng
 */
const CRITICAL_PHRASES = [
  // Tín dụng đen / Vay tiền / Lừa đảo tài chính
  'vay nong khong the chap',
  'vay nong',
  'khong the chap',
  'giai ngan trong ngay',
  'boc bat ho',
  'chi can cccd',
  'vay tien nhanh',
  'vay lai ngay',
  'ho tro no xau',
  'boc 10 trieu',
  'boc 20 trieu',
  'viec nhe luong cao',
  'keo tai xiu',
  'tai xiu',
  'ca do bong da',
  'lo de online',
  'danh bac',
  'no hu',

  // Gạ tình / Sugar baby / Mại dâm / Đồi trụy
  'tim ban tinh',
  'sugar baby',
  'sugar daddy',
  'bao nuoi kin dao',
  'bao nuoi',
  'ga tinh',
  'gai goi',
  'gai bao',
  'gai nganh',
  'ban hoa',
  'massage a-z',
  'massage kich duc',
  'matxa kich duc',
  'kich duc',
  'tinh mot dem',
  'one night stand',
  'ons',
  'fwb',
  'bup be tinh duc',
  'sex toy',
  'sextoy',
  'call video show',
  'lo clip nong',
  'clip sex',
  'phim sex',
  'chat sex',

  // Phân biệt vùng miền / Thù ghét / Xúc phạm
  'bac ky',
  'nam ky',
  'bon moi',
  'lu moi',
  'dan bac ky',
  'dan nam ky',
  'oc cho',
  'thang ngu',

  // Bẫy cọc / Lừa đảo MoMo
  'chuyen khoan coc truoc',
  'chuyen coc giu cho',
  'coc truoc giu cho',
  'dat coc truoc khi xem',
  'coc qua momo',
  'coc momo',
  'coc the cao',
  'chuyen khoan giu phong',
  'nhan coc giu phong',

  // Thô tục phổ biến
  'bucu',
  'bu cu',
  'mut cu',
  'liem cu',
  'bu cac',
  'bu buoi',
  'bu lon',
  'suc cu',
  'suc cac',
  'dit me',
  'du ma',
  'du me',
  'con di',
  'thang cho',
  'cai lon',
  'con lon',
  'cu lon',
  'mat lon',
  'ham lon',
  'vai lon',
  'nhu lon',
  'cai cac',
  'con cac',
  'cu cac',
  'nhu cac',
  'cai buoi',
  'con buoi',
  'nhu buoi',
  'cai loz',
  'con loz',
  'thang loz',
  'do loz',
  'mat loz',
  'ham loz',
  'vai loz',
  'nhu loz',
  'cai cak',
  'con cak',
  'nhu cak',
];

const BANNED_PATTERNS = [
  // Standalone slang & bad words
  /(?:^|[^\p{L}\p{N}])(loz|lồz|lòz|lõz|lọz|lởz|lỡz|l0z|l0n|lồn|cặc|cak|cặk|kặc|kac|cax|buồi|bu0i|chịch|xoạc|cave|đụ|địt|đm|đmm|đkm|đcm|đcmm|vcl|vcc|vkl|vcll|vloz|vcloz|clgt|đéo|đếch|đách|đjt|djt|đĩ|bj|hj|cia|bucu|bú\s*cu|bu\s*cu|bù\s*cu|mút\s*cu|mut\s*cu|liếm\s*cu|liem\s*cu|bú\s*cặc|bu\s*cac|bú\s*buồi|bu\s*buoi|bú\s*lồn|bu\s*lon|sục\s*cu|suc\s*cu)(?:[^\p{L}\p{N}]|$)/ui,
  // Obfuscated variations like lozzz, l o z, l.o.z, l0z, cakk, vloz
  /(?:^|[^a-z0-9])(?:l+[\s._-]*o+[\s._-]*z+|l+[\s._-]*0+[\s._-]*z+|l+[\s._-]*0+[\s._-]*n+|c+[\s._-]*a+[\s._-]*k+|v+[\s._-]*l+[\s._-]*o+[\s._-]*z+|v+[\s._-]*c+[\s._-]*l+[\s._-]*o+[\s._-]*z+)(?:[^a-z0-9]|$)/i,
  // Sensitive vulgar / innuendos / sexual slangs
  /(?:s[oó]c|x[oó]c|s[uụ]c)\s+(?:b[iì]nh\s+x[aă]ng(?:\s+con)?|l[oọ]|ch[eé]o)/i,
  /(?:th[oổ]i|ng[aậ]m|b[uú])\s+k[eè]n(?:\s+(?:d[aạ]o|t[aâ]y|69))?/i,
  /(?:v[eé]t)\s+(?:m[aá]ng|d[iĩ]a|s[oò])(?:\s+d[aạ]o)?/i,
  /(?:m[oó]c)\s+(?:l[oố]p|cua)/i,
  /(?:b[aắ]n|ph[uụ]t|xu[aấ]t)\s+(?:tinh|ph[aá]o\s+hoa|ph[aá]o\s+b[oô]ng|tung\s+to[eé])/i,
  /(?:ch[aă]n)\s+(?:rau|chu[oố]i)/i,
  /(?:rau)\s+(?:s[aạ]ch|0\s*([dđ]|dong|đồng))/i,
  /(?:ph[aá]|di|đi)\s+[dđ][oò]/i,
  /(?:[dđ][oó]ng\s+g[aạ]ch|x[eế]p\s+h[iì]nh|l[aà]m\s+nh[aá]y|l[aà]m\s+hi[eệ]p)/i,
  /(?:[dđ][aậ]p\s+[dđ][aá]|h[ií]t\s+ke|c[aắ]n\s+k[eẹ]o|bay\s+l[aắ]c)/i,
  // Sensitive vulgar / scam phrases
  /(?:cái|con|thằng|đồ|củ|mặt|hãm|xàm|ngu|rảnh|nứng|vãi|như|ăn|thèm)\s+(?:loz|lồn|cặc|cak|cặk|buồi|bu0i)/i,
];

/**
 * Loại trừ trường hợp hợp lệ không coi là vi phạm (vd: "chỗ để xe")
 */
function isFalsePositive(raw: string, normalized: string, phrase: string): boolean {
  if (phrase === 'cho de' || phrase === 'thang cho') {
    if (/ch[oõỗọ] d[eèẽẻẹ]/i.test(raw) || /cho de (?:xe|do|tu|giay|may|ban|ghe)/i.test(normalized)) {
      return true;
    }
  }
  return false;
}

/**
 * Kiểm tra chuỗi có chứa từ ngữ vi phạm không (trả về cụm từ vi phạm đầu tiên tìm thấy)
 */
export function detectBannedWords(text: string): string | null {
  if (!text) return null;
  const raw = text.toLowerCase();
  const normalized = removeVietnameseAccents(raw);

  // 1. Quét cụm từ nguy cơ cao (Vay nóng, không thế chấp, giải ngân trong ngày, sugar baby, tìm bạn tình, lừa cọc, cờ bạc...)
  for (const phrase of CRITICAL_PHRASES) {
    if (isFalsePositive(raw, normalized, phrase)) continue;

    // Khớp theo regex boundary
    const parts = phrase.split(' ').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const reg = new RegExp(`(^|[^a-z0-9])${parts.join('\\s+')}([^a-z0-9]|$)`, 'i');
    if (reg.test(normalized)) {
      // Tìm từ gốc hiển thị cho thân thiện
      return phrase;
    }
  }

  // 2. Quét các pattern regex mở rộng
  for (const pattern of BANNED_PATTERNS) {
    const match = raw.match(pattern) || normalized.match(pattern);
    if (match) {
      const detected = (match[1] || match[0]).trim();
      if (!isFalsePositive(raw, normalized, detected)) {
        return detected;
      }
    }
  }

  return null;
}
