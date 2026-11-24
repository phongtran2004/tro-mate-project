/**
 * Chuẩn hóa tiếng Việt cho việc so khớp: chữ thường, bỏ dấu, đ -> d.
 * Giữ lại dấu chấm và dấu phẩy vì chúng là dấu thập phân trong giá tiền ("2.5tr", "3,5 triệu").
 */
export function normalizeVi(input: string): string {
  return (input ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/m²/g, 'm2')
    .replace(/[–—]/g, '-')
    .replace(/[^a-z0-9.,<>~\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Dạng chỉ còn chữ và số, dùng để so khớp cụm từ theo ranh giới từ. */
export function toWords(input: string): string {
  return normalizeVi(input)
    .replace(/[.,<>~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cụm từ có xuất hiện nguyên vẹn (theo ranh giới từ) trong chuỗi đã qua `toWords` hay không. */
export function hasPhrase(words: string, phrase: string): boolean {
  return ` ${words} `.includes(` ${phrase} `);
}

export function hasAnyPhrase(words: string, phrases: readonly string[]): boolean {
  return phrases.some((phrase) => hasPhrase(words, phrase));
}

/** Vị trí bắt đầu của cụm từ trong chuỗi `words`, hoặc -1. */
export function phraseIndex(words: string, phrase: string): number {
  const index = ` ${words} `.indexOf(` ${phrase} `);
  return index;
}

/**
 * Bỏ dấu thanh nhưng giữ dấu của nguyên âm (â, ă, ê, ô, ơ, ư) và chữ đ.
 * Dùng để phân biệt các từ trùng nhau khi bỏ hết dấu: "thang máy" khác "tháng mấy", "tủ đồ" khác "tự do".
 */
export function foldTones(input: string): string {
  return (input ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '')
    .normalize('NFC');
}

export interface TextToken {
  /** Không dấu hoàn toàn. */
  plain: string;
  /** Đã bỏ dấu thanh, còn giữ dấu nguyên âm. */
  quality: string;
}

export function tokenize(input: string): TextToken[] {
  return (input ?? '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/m²/g, 'm2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((token) => ({ plain: toWords(token), quality: foldTones(token) }))
    .filter((token) => token.plain.length > 0);
}

/**
 * Tìm một cụm từ (viết CÓ DẤU) trong chuỗi token. Người dùng gõ không dấu vẫn khớp; nhưng nếu họ gõ
 * có dấu thì dấu nguyên âm phải đúng, nên "tháng mấy" không bị hiểu thành "thang máy".
 * Trả về vị trí bắt đầu, hoặc -1.
 */
export function findAccentedPhrase(tokens: TextToken[], phrase: string, skip?: ReadonlySet<number>): number {
  const wanted = tokenize(phrase);
  if (wanted.length === 0) return -1;
  for (let start = 0; start + wanted.length <= tokens.length; start++) {
    let ok = true;
    for (let offset = 0; offset < wanted.length; offset++) {
      const token = tokens[start + offset];
      const target = wanted[offset];
      if (skip?.has(start + offset) || token.plain !== target.plain) {
        ok = false;
        break;
      }
      // token.quality === token.plain: người dùng gõ từ này không dấu
      if (token.quality !== target.quality && token.quality !== token.plain) {
        ok = false;
        break;
      }
    }
    if (ok) return start;
  }
  return -1;
}

export function formatVnd(amount: number): string {
  if (amount >= 1_000_000) {
    const millions = Math.round((amount / 1_000_000) * 100) / 100;
    return `${millions.toLocaleString('vi-VN')} triệu`;
  }
  return `${Math.round(amount / 1000).toLocaleString('vi-VN')} nghìn`;
}

export function formatKm(distanceKm: number): string {
  if (distanceKm < 1) return `${Math.max(50, Math.round((distanceKm * 1000) / 50) * 50)} m`;
  return `${(Math.round(distanceKm * 10) / 10).toLocaleString('vi-VN')} km`;
}

/** Khoảng cách đường chim bay giữa hai toạ độ, tính bằng km (công thức Haversine). */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
