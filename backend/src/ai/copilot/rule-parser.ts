import { RentalType, RoomType } from '@prisma/client';
import { PolicyKey, RelativeChange, SlotName, SortOrder } from './copilot.types';
import { findAccentedPhrase, hasAnyPhrase, hasPhrase, normalizeVi, TextToken, tokenize, toWords } from './text';
import {
  AMENITY_GROUPS,
  POLICIES,
  RENTAL_TYPE_PHRASES,
  ROOM_TYPE_PHRASES,
  SORT_PHRASES,
} from './vocabulary';

/**
 * Bộ tách điều kiện bằng luật: xác định, chạy trong vài mili giây, không phụ thuộc mô hình AI.
 * Dùng làm đường dự phòng khi AI không sẵn sàng và làm bộ đối chiếu cho kết quả của AI.
 */

export interface NumberRange {
  min?: number;
  max?: number;
}

const MIN_RENT = 300_000;
const MAX_RENT = 200_000_000;

/** Đơn vị đếm đứng sau một con số cho biết con số đó KHÔNG phải tiền. */
const COUNTER_AFTER =
  /^\s*(nguoi|ng(?![a-z])|ban(?![a-z])|sv|sinh vien|m2|met|m(?![a-z0-9])|km|phong|thang|ngay|tang|lau|gio|h(?![a-z])|phut|nam|tuoi)/;
/** Từ đứng trước một con số cho biết đó là số quận, số phòng, số nhà. */
const LABEL_BEFORE =
  /(quan|q|phuong|p|so|tang|lau|phong|khu|kv|duong|hem|ngo|ngach|top|thu|co so|cs)\s*\.?\s*$/;
/** Khoản tiền không phải tiền thuê. */
const NON_RENT_BEFORE =
  /(coc|dien|nuoc|wifi|internet|mang|phi|nap|rut|gui xe|rac)\s+(la\s+|khoang\s+|chi\s+|tam\s+|gia\s+)?$/;

const MAX_BEFORE =
  /(duoi|toi da|khong qua|khong vuot qua|khong hon|<|max|len toi|len den|len|ngan sach|budget|(re|thap|nho|it) hon|den|toi)\s*(muc\s+|gia\s+|khoang\s+|tam\s+|la\s+)*$/;
const MAX_AFTER = /^\s*(tro xuong|do lai|do xuong|tro lai|quay dau|la cung|la toi da|la het)/;
const MIN_BEFORE =
  /(tren|tu|it nhat|toi thieu|>|min|(dat|cao|lon|nhieu) hon|hon)\s*(muc\s+|gia\s+|khoang\s+|tam\s+|la\s+)*$/;
const MIN_AFTER = /^\s*(tro len|do len|tro di)/;
const PRICE_CUE_BEFORE =
  /(duoi|tren|tu|khoang|tam|gia|toi da|khong qua|len|xuong|con|ngan sach|budget|max|min|<|>|~|den|toi|hon|co)\s*$/;
const RANGE_BETWEEN = /^\s*(den|toi|-|va)\s*$/;

interface MoneyToken {
  start: number;
  end: number;
  value: number;
  /** false: con số trần, chưa rõ đơn vị (chỉ được dùng khi ngữ cảnh chứng tỏ là tiền thuê). */
  explicit: boolean;
}

function parseDecimal(literal: string): number {
  return Number(literal.replace(',', '.'));
}

function scanMoney(norm: string): MoneyToken[] {
  const tokens: MoneyToken[] = [];
  const numberPattern = /\d+(?:[.,]\d+)*/g;
  let match: RegExpExecArray | null;
  let consumedUntil = 0;

  while ((match = numberPattern.exec(norm)) !== null) {
    const literal = match[0];
    const start = match.index;
    let end = start + literal.length;
    if (start < consumedUntil) continue;
    // số dính liền chữ cái phía trước ("p2", "q7", "iuh2") không phải tiền
    if (start > 0 && /[a-z]/.test(norm[start - 1])) continue;

    const rest = norm.slice(end);
    const before = norm.slice(Math.max(0, start - 28), start);
    const million = rest.match(/^\s*(trieu|tr|cu|chai)(?![a-z])/);
    const thousand = rest.match(/^\s*(k|nghin|ngan)(?![a-z])/);
    let value: number | undefined;
    let explicit = true;

    if (million) {
      value = parseDecimal(literal) * 1_000_000;
      end += million[0].length;
      const tail = norm.slice(end);
      const half = tail.match(/^\s*ruoi(?![a-z])/);
      const digits = tail.match(/^\s*(\d{1,2})(?![\d.,])/);
      if (half) {
        value += 500_000;
        end += half[0].length;
      } else if (digits && Number.isInteger(parseDecimal(literal))) {
        const afterDigits = tail.slice(digits[0].length);
        const isCounter =
          COUNTER_AFTER.test(afterDigits) || /^\s*(trieu|tr|cu|k|nghin|ngan)(?![a-z])/.test(afterDigits);
        if (!isCounter) {
          value += (Number(digits[1]) / 10 ** digits[1].length) * 1_000_000;
          end += digits[0].length;
        }
      }
    } else if (thousand) {
      value = Number(literal.replace(/[.,]/g, '')) * 1000;
      // "3.5k" là 3.500 đồng, không phải 35.000
      if (/^\d+[.,]\d{1,2}$/.test(literal)) value = parseDecimal(literal) * 1000;
      end += thousand[0].length;
    } else if (/^\d{1,3}(?:[.,]\d{3})+$/.test(literal)) {
      value = Number(literal.replace(/[.,]/g, ''));
    } else if (/^\d{6,9}$/.test(literal)) {
      value = Number(literal);
    } else if (/^\d+(?:[.,]\d)?$/.test(literal)) {
      if (COUNTER_AFTER.test(rest) || LABEL_BEFORE.test(before)) continue;
      value = parseDecimal(literal);
      explicit = false;
    }

    if (value === undefined || Number.isNaN(value)) continue;
    if (NON_RENT_BEFORE.test(before)) {
      consumedUntil = end;
      continue;
    }
    consumedUntil = end;
    tokens.push({ start, end, value, explicit });
  }

  // Con số trần chỉ được coi là "triệu" khi đi cùng một số có đơn vị trong khoảng giá
  // ("từ 2 đến 3 triệu") hoặc đứng ngay sau từ chỉ giá ("dưới 3").
  const resolved: MoneyToken[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.explicit) {
      resolved.push(token);
      continue;
    }
    if (token.value > 100) continue;
    const next = tokens[i + 1];
    const pairedWithUnit =
      next?.explicit && next.value >= 1_000_000 && RANGE_BETWEEN.test(norm.slice(token.end, next.start));
    const before = norm.slice(Math.max(0, token.start - 16), token.start);
    if (pairedWithUnit || PRICE_CUE_BEFORE.test(before)) {
      resolved.push({ ...token, value: token.value * 1_000_000, explicit: true });
    }
  }
  return resolved.filter((token) => token.value >= MIN_RENT && token.value <= MAX_RENT);
}

/** Khoảng giá thuê người dùng nêu trong câu. */
export function parsePriceRange(text: string): NumberRange {
  const norm = normalizeVi(text);
  const tokens = scanMoney(norm);
  if (tokens.length === 0) return {};

  for (let i = 0; i + 1 < tokens.length; i++) {
    if (RANGE_BETWEEN.test(norm.slice(tokens[i].end, tokens[i + 1].start))) {
      const low = Math.min(tokens[i].value, tokens[i + 1].value);
      const high = Math.max(tokens[i].value, tokens[i + 1].value);
      return { min: low, max: high };
    }
  }

  const range: NumberRange = {};
  let approx: number | undefined;
  for (const token of tokens) {
    const before = norm.slice(Math.max(0, token.start - 32), token.start);
    const after = norm.slice(token.end);
    if (MIN_AFTER.test(after)) range.min = token.value;
    else if (MAX_AFTER.test(after)) range.max = token.value;
    else if (MAX_BEFORE.test(before)) range.max = token.value;
    else if (MIN_BEFORE.test(before)) range.min = token.value;
    else if (approx === undefined) approx = token.value;
  }
  if (range.min === undefined && range.max === undefined && approx !== undefined) {
    // "khoảng 3 triệu": người thuê chấp nhận rẻ hơn nhiều hơn là đắt hơn
    return { min: Math.round(approx * 0.8), max: Math.round(approx * 1.1) };
  }
  if (range.min !== undefined && range.max !== undefined && range.min > range.max) {
    return { min: range.max, max: range.min };
  }
  return range;
}

/** Khoảng diện tích (m²) người dùng nêu trong câu. */
export function parseAreaRange(text: string): NumberRange {
  const norm = normalizeVi(text);
  const pattern = /(?:(\d+(?:[.,]\d+)?)\s*(?:den|toi|-)\s*)?(\d+(?:[.,]\d+)?)\s*(m2|met vuong|m vuong|mv)(?![a-z0-9])/g;
  const match = pattern.exec(norm);
  if (!match) return {};
  const value = parseDecimal(match[2]);
  if (value < 5 || value > 500) return {};
  if (match[1]) {
    const first = parseDecimal(match[1]);
    return { min: Math.min(first, value), max: Math.max(first, value) };
  }
  const before = norm.slice(Math.max(0, match.index - 24), match.index);
  const after = norm.slice(match.index + match[0].length);
  if (MIN_AFTER.test(after) || /(tren|tu|it nhat|toi thieu|>|rong hon|lon hon|hon)\s*$/.test(before)) {
    return { min: value };
  }
  if (MAX_AFTER.test(after) || /(duoi|toi da|khong qua|<|nho hon)\s*$/.test(before)) {
    return { max: value };
  }
  return { min: Math.round(value * 0.8), max: Math.round(value * 1.25) };
}

export function parseOccupants(text: string): number | undefined {
  const words = toWords(text);
  const match = words.match(/(?:^| )(\d{1,2}) (?:nguoi|ban|sv|sinh vien|ng)(?: |$)/);
  if (match) {
    const count = Number(match[1]);
    if (count >= 1 && count <= 12) return count;
  }
  if (hasAnyPhrase(words, ['mot minh', '1 minh', 'o mot minh', 'doc than'])) return 1;
  if (hasAnyPhrase(words, ['cap doi', 'vo chong', 'hai vo chong', '2 vo chong'])) return 2;
  return undefined;
}

export function detectRoomTypes(words: string): RoomType[] {
  const found: RoomType[] = [];
  for (const { type, phrases } of ROOM_TYPE_PHRASES) {
    if (hasAnyPhrase(words, phrases)) found.push(type);
  }
  return found;
}

export function detectRentalType(words: string): RentalType | undefined {
  for (const { type, phrases } of RENTAL_TYPE_PHRASES) {
    if (hasAnyPhrase(words, phrases)) return type;
  }
  return undefined;
}

export function detectSort(words: string): SortOrder | undefined {
  for (const { sort, phrases } of SORT_PHRASES) {
    if (hasAnyPhrase(words, phrases)) return sort;
  }
  return undefined;
}

export function detectRelative(words: string): RelativeChange | undefined {
  // "rẻ hơn 3 triệu" là một mức giá cụ thể, không phải so sánh tương đối
  const followedByNumber = (phrase: string) => new RegExp(` ${phrase} \\d`).test(` ${words} `);
  if (hasAnyPhrase(words, ['re hon', 'thap hon', 'mem hon']) && !followedByNumber('(re|thap|mem) hon')) return 'CHEAPER';
  if (hasAnyPhrase(words, ['dat hon', 'cao cap hon', 'xin hon', 'dep hon'])) return 'PRICIER';
  if (hasAnyPhrase(words, ['rong hon', 'lon hon', 'to hon']) && !followedByNumber('(rong|lon|to) hon')) return 'LARGER';
  if (hasPhrase(words, 'gan hon')) return 'CLOSER';
  return undefined;
}

/** Từ mở đầu một yêu cầu bỏ điều kiện, cụm dài xét trước. */
const REMOVE_CUES = ['bo dieu kien', 'bo loc', 'khong can co', 'khong can', 'ko can', 'k can', 'bo qua', 'bo'];

export interface FeatureDetection {
  amenities: string[];
  policies: PolicyKey[];
  remove: SlotName[];
}

function findPlainSequence(tokens: TextToken[], phrase: string, from = 0): number {
  const wanted = phrase.split(' ');
  for (let start = from; start + wanted.length <= tokens.length; start++) {
    if (wanted.every((word, offset) => tokens[start + offset].plain === word)) return start;
  }
  return -1;
}

/**
 * Tiện ích và điều kiện người dùng yêu cầu, cùng những thứ họ muốn bỏ ("không cần máy lạnh").
 * Cụm dài được xét trước cụm ngắn và mỗi từ chỉ được tính cho một nhóm.
 */
export function detectFeatures(text: string): FeatureDetection {
  const tokens = tokenize(text);
  const amenities: string[] = [];
  const policies: PolicyKey[] = [];
  const remove: SlotName[] = [];

  // Phần đứng sau từ "bỏ / không cần" là điều kiện bị loại, không phải điều kiện được yêu cầu
  let removalStart = tokens.length;
  for (const cue of REMOVE_CUES) {
    const at = findPlainSequence(tokens, cue);
    if (at >= 0 && at < removalStart) {
      // "không chung chủ", "không giới nghiêm" là tên điều kiện, không phải yêu cầu bỏ
      const next = tokens[at + cue.split(' ').length]?.plain;
      if (cue === 'bo' && next === undefined) continue;
      removalStart = at;
      const scope = tokens.slice(at + cue.split(' ').length).map((t) => t.plain).join(' ');
      if (/^(gia|muc gia|ngan sach|gioi han gia)/.test(scope)) remove.push('price');
      if (/^(khu vuc|vi tri|dia diem|quan|dia chi)/.test(scope)) remove.push('location');
      if (/^(dien tich)/.test(scope)) remove.push('area');
      if (/^(loai phong|loai hinh)/.test(scope)) remove.push('roomTypes');
      break;
    }
  }

  const used = new Set<number>();
  const take = (phrases: readonly string[]): 'WANTED' | 'REMOVED' | undefined => {
    for (const phrase of [...phrases].sort((a, b) => b.length - a.length)) {
      const at = findAccentedPhrase(tokens, phrase, used);
      if (at < 0) continue;
      const length = tokenize(phrase).length;
      for (let i = at; i < at + length; i++) used.add(i);
      return at >= removalStart ? 'REMOVED' : 'WANTED';
    }
    return undefined;
  };

  for (const policy of POLICIES) {
    const found = take(policy.queryPhrases);
    if (found === 'WANTED') policies.push(policy.key);
    else if (found === 'REMOVED') remove.push(`policy:${policy.key}`);
  }
  for (const group of AMENITY_GROUPS) {
    const found = take(group.phrases);
    if (found === 'WANTED') amenities.push(group.key);
    else if (found === 'REMOVED') remove.push(`amenity:${group.key}`);
  }
  return { amenities, policies, remove };
}

/** Số thứ tự các phòng đã gợi ý mà người dùng nhắc tới ("phòng 2", "phòng đầu tiên", "1 và 3"). */
export function detectRoomRefs(text: string, allowBareNumbers = false): number[] {
  const words = toWords(text);
  const refs = new Set<number>();
  const pattern = /(?:phong|can|cai|tin)(?: so| thu)? (\d)(?! ?(?:trieu|tr|cu|k|nguoi|m2|ngu|tang))(?= |$)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(words)) !== null) refs.add(Number(match[1]));
  const ordinals: Array<[string[], number]> = [
    [['phong dau tien', 'phong dau', 'can dau tien', 'cai dau tien', 'thu nhat'], 1],
    [['thu hai', 'phong giua'], 2],
    [['thu ba', 'phong cuoi', 'cai cuoi'], 3],
  ];
  for (const [phrases, index] of ordinals) if (hasAnyPhrase(words, phrases)) refs.add(index);
  if (allowBareNumbers) {
    const bare = / (\d)(?= (?:va|voi|,|$)| va | voi |$)/g;
    const padded = ` ${words}`;
    while ((match = bare.exec(padded)) !== null) refs.add(Number(match[1]));
    for (const digit of words.match(/(?:^| )(\d)(?= |$)/g) ?? []) refs.add(Number(digit.trim()));
  }
  return [...refs].filter((n) => n >= 1 && n <= 5).sort((a, b) => a - b);
}
