import { haversineKm, toWords } from './text';
import { Landmark, LANDMARKS } from './landmarks';

/**
 * Từ điển khu vực dựng từ chính dữ liệu tin đăng: trợ lý chỉ "biết" những tỉnh, quận thật sự có tin,
 * và luôn so khớp theo tên đầy đủ nên "Quận 1" không bao giờ lẫn với "Quận 10".
 */

export interface PlaceRow {
  province: string;
  district: string;
  count: number;
}

export interface ResolvedPlace {
  /** Tên tỉnh/thành đúng như trong dữ liệu. */
  province?: string;
  /** Tên quận/huyện đúng như trong dữ liệu. */
  district?: string;
}

const ADMIN_PREFIXES = ['thanh pho', 'tinh', 'tp', 'quan', 'huyen', 'thi xa', 'thi tran', 'tx', 'q', 'h'];

/** Bí danh quen dùng của tỉnh/thành, ánh xạ về khóa chuẩn. */
const PROVINCE_ALIASES: Record<string, string[]> = {
  'ho chi minh': ['thanh pho ho chi minh', 'tp ho chi minh', 'ho chi minh', 'tp hcm', 'tphcm', 'hcm', 'sai gon', 'saigon', 'sg'],
  'ha noi': ['ha noi', 'hanoi', 'hn', 'thu do'],
  'da nang': ['da nang', 'danang'],
  'ba ria vung tau': ['ba ria vung tau', 'vung tau', 'ba ria', 'brvt'],
  'thua thien hue': ['thua thien hue', 'o hue', 'tai hue', 'tp hue', 'thanh pho hue', 'khu vuc hue', 've hue'],
  'can tho': ['can tho'],
  'hai phong': ['hai phong'],
};

/** Khóa so khớp của một tên hành chính: bỏ dấu và bỏ tiền tố cấp hành chính. */
/**
 * Cách người thuê hay viết tắt / gõ thiếu dấu tên quận ("gv", "bthanh", "tân bìn"). Chỉ gồm các cách viết đủ
 * phân biệt, không trùng với từ thông dụng, để không nhận nhầm khu vực.
 */
const DISTRICT_SHORTHANDS: Record<string, string[]> = {
  'go vap': ['gv', 'go vap', 'gvap'],
  'binh thanh': ['bthanh', 'b thanh', 'binh than'],
  'tan binh': ['tbinh', 't binh', 'tan bin'],
  'phu nhuan': ['pnhuan', 'phu nhuang'],
  'binh tan': ['btan', 'b tan'],
  'tan phu': ['tphu', 't phu'],
  'thu duc': ['tduc', 'thuduc'],
  'cau giay': ['cgiay'],
  'dong da': ['ddong'],
  'hai ba trung': ['hbt'],
  'thanh xuan': ['txuan'],
};

export function placeKey(name: string | null | undefined): string {
  let words = toWords(name ?? '');
  for (const prefix of ADMIN_PREFIXES) {
    if (words.startsWith(`${prefix} `)) {
      const rest = words.slice(prefix.length + 1);
      // "Quận 7": giữ tiền tố để phân biệt với con số trần
      words = /^\d+$/.test(rest) ? `quan ${rest}` : rest;
      break;
    }
  }
  return words.replace(/\s+/g, ' ').trim();
}

interface DistrictEntry {
  key: string;
  provinceKey: string;
  province: string;
  district: string;
  count: number;
  aliases: string[];
}

interface ProvinceEntry {
  key: string;
  province: string;
  count: number;
  aliases: string[];
}

function findPhrase(words: string, phrase: string): boolean {
  return ` ${words} `.includes(` ${phrase} `);
}

/** Khoảng cách sửa chuỗi (thêm, bớt, thay, đảo hai ký tự liền kề). */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Số lỗi gõ chấp nhận cho một tên: tên ngắn chỉ 1 lỗi, tên dài 2 lỗi. */
function typoBudget(alias: string): number {
  return alias.length >= 9 ? 2 : 1;
}

/**
 * Tìm tên gần nhất với một cụm gõ sai nhẹ ("bac nin" -> "bac ninh"). Chỉ nhận khi đúng một tên đạt
 * khoảng cách nhỏ nhất, chữ cái đầu khớp và không chứa số (tránh "quận 1" thành "quận 7").
 */
export function closestName(phrase: string, names: Iterable<string>): string | undefined {
  const tokens = placeKey(phrase).split(' ').filter(Boolean);
  const windows = new Set<string>();
  for (let size = Math.min(tokens.length, 5); size >= 1; size--) {
    for (let start = 0; start + size <= tokens.length; start++) {
      const window = tokens.slice(start, start + size).join(' ');
      if (window.length >= 4 && !/\d/.test(window)) windows.add(window);
    }
  }
  let best: string | undefined;
  let bestDistance = Infinity;
  let tied = false;
  for (const name of new Set(names)) {
    if (name.length < 5 || /\d/.test(name)) continue;
    const budget = typoBudget(name);
    for (const window of windows) {
      if (window[0] !== name[0] || Math.abs(window.length - name.length) > budget) continue;
      const distance = editDistance(window, name);
      if (distance === 0 || distance > budget) continue;
      if (distance < bestDistance) {
        best = name;
        bestDistance = distance;
        tied = false;
      } else if (distance === bestDistance && name !== best) {
        tied = true;
      }
    }
  }
  return tied ? undefined : best;
}

export class Gazetteer {
  private readonly provinces: ProvinceEntry[] = [];
  private readonly districts: DistrictEntry[] = [];

  constructor(rows: PlaceRow[]) {
    const provinceMap = new Map<string, ProvinceEntry>();
    const districtMap = new Map<string, DistrictEntry>();
    for (const row of rows) {
      const provinceKey = placeKey(row.province);
      if (!provinceKey) continue;
      const province = provinceMap.get(provinceKey) ?? {
        key: provinceKey,
        province: row.province,
        count: 0,
        aliases: [...new Set([provinceKey, ...(PROVINCE_ALIASES[provinceKey] ?? [])])],
      };
      province.count += row.count;
      provinceMap.set(provinceKey, province);

      const districtKey = placeKey(row.district);
      if (!districtKey || districtKey === provinceKey) continue;
      const id = `${provinceKey}|${districtKey}`;
      const district = districtMap.get(id) ?? {
        key: districtKey,
        provinceKey,
        province: row.province,
        district: row.district,
        count: 0,
        aliases: this.districtAliases(districtKey),
      };
      district.count += row.count;
      districtMap.set(id, district);
    }
    this.provinces.push(...provinceMap.values());
    this.districts.push(...districtMap.values());
  }

  private districtAliases(key: string): string[] {
    const numbered = key.match(/^quan (\d+)$/);
    if (numbered) return [`quan ${numbered[1]}`, `q ${numbered[1]}`, `q${numbered[1]}`];
    const base = [key, key.replace(/ /g, '')].filter((alias, i, all) => all.indexOf(alias) === i && alias.length >= 4);
    return [...base, ...(DISTRICT_SHORTHANDS[key] ?? [])];
  }

  get isEmpty(): boolean {
    return this.provinces.length === 0;
  }

  /** Tìm tỉnh và quận được nhắc trong một đoạn văn bản. Chỉ trả về tên có thật trong dữ liệu. */
  resolve(text: string): ResolvedPlace {
    const words = toWords(text);
    if (!words) return {};

    let province: ProvinceEntry | undefined;
    let provinceAliasLength = 0;
    for (const entry of this.provinces) {
      for (const alias of entry.aliases) {
        if (alias.length > provinceAliasLength && findPhrase(words, alias)) {
          province = entry;
          provinceAliasLength = alias.length;
        }
      }
    }

    let district: DistrictEntry | undefined;
    let districtAliasLength = 0;
    for (const entry of this.districts) {
      for (const alias of entry.aliases) {
        if (!findPhrase(words, alias)) continue;
        const better =
          alias.length > districtAliasLength ||
          (alias.length === districtAliasLength &&
            district !== undefined &&
            this.districtRank(entry, province) > this.districtRank(district, province));
        if (better) {
          district = entry;
          districtAliasLength = alias.length;
        }
      }
    }

    if (district && province && district.provinceKey !== province.key) {
      // Tên quận trùng với một phần tên tỉnh khác ("Hà Đông" trong "Hà Nội"...): tin vào tỉnh được nêu rõ
      const sameName = this.districts.find(
        (entry) => entry.key === district!.key && entry.provinceKey === province!.key,
      );
      district = sameName;
    }
    if (district) return { province: district.province, district: district.district };
    if (province) return { province: province.province };
    return {};
  }

  /**
   * Sửa lỗi gõ nhẹ trong tên tỉnh, quận hoặc địa danh rồi trả về tên đúng (dạng không dấu) để phân giải lại.
   * Chỉ dùng khi so khớp chính xác không ra gì.
   */
  correctTypo(phrase: string): string | undefined {
    const names = [
      ...this.provinces.flatMap((entry) => entry.aliases),
      ...this.districts.flatMap((entry) => entry.aliases),
      ...LANDMARKS.flatMap((landmark) => landmark.aliases),
    ];
    return closestName(phrase, names);
  }

  private districtRank(entry: DistrictEntry, province?: ProvinceEntry): number {
    return (province && entry.provinceKey === province.key ? 1_000_000 : 0) + entry.count;
  }

  /** Các quận khác trong cùng tỉnh, nhiều tin nhất trước: dùng để gợi ý khi quận được hỏi không có phòng. */
  siblingDistricts(province: string, exceptDistrict?: string, limit = 3): string[] {
    const provinceKey = placeKey(province);
    const except = placeKey(exceptDistrict);
    return this.districts
      .filter((entry) => entry.provinceKey === provinceKey && entry.key !== except)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
      .map((entry) => entry.district);
  }
}

export interface LandmarkContext {
  /** Tỉnh người dùng nêu trong câu (tên bất kỳ dạng nào). */
  province?: string;
  latitude?: number;
  longitude?: number;
}

/** Tìm địa danh có toạ độ trong văn bản; bí danh dài nhất thắng, trùng tên thì xét theo ngữ cảnh. */
export function resolveLandmark(text: string, context: LandmarkContext = {}): Landmark | undefined {
  const words = toWords(text);
  let bestLength = 0;
  let candidates: Landmark[] = [];
  for (const landmark of LANDMARKS) {
    for (const alias of landmark.aliases) {
      if (!findPhrase(words, alias)) continue;
      if (alias.length > bestLength) {
        bestLength = alias.length;
        candidates = [landmark];
      } else if (alias.length === bestLength && !candidates.includes(landmark)) {
        candidates.push(landmark);
      }
    }
  }
  const provinceKey = placeKey(context.province);
  if (provinceKey) {
    // "đại học luật Hà Nội": không lấy trường cùng tên ở thành phố khác
    const inProvince = candidates.find((landmark) => landmark.province === provinceKey);
    return inProvince;
  }
  if (candidates.length <= 1) return candidates[0];
  if (context.latitude !== undefined && context.longitude !== undefined) {
    return [...candidates].sort(
      (a, b) =>
        haversineKm(context.latitude!, context.longitude!, a.latitude, a.longitude) -
        haversineKm(context.latitude!, context.longitude!, b.latitude, b.longitude),
    )[0];
  }
  return candidates[0];
}
