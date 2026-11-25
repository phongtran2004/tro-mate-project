/**
 * Soạn tiêu đề và mô tả cho tin đăng MẪU từ đúng dữ liệu của phòng.
 *
 * Bộ soạn cũ ghép ngẫu nhiên các cụm quảng cáo ("khóa vân tay", "thang máy", "ban công") và giá điện nước
 * không liên quan tới dữ liệu của phòng, nên hàng trăm tin mẫu nói một đằng, dữ liệu một nẻo. Ở đây:
 *   - Mọi tiện ích nêu trong tiêu đề và mô tả đều có trong danh sách tiện ích của phòng.
 *   - Giá thuê, cọc, điện, nước, internet lấy đúng từ các trường của tin.
 *   - Không nêu khoảng cách hay nhận xét không kiểm chứng được ("view đẹp", "an ninh tuyệt đối").
 *   - Nội quy (giờ giấc, thú cưng, hợp đồng...) chỉ có ở một phần tin, để vẫn còn những điều tin chưa nêu,
 *     đúng như tin đăng ngoài đời.
 * Cùng một phòng luôn cho cùng một bài viết (hạt giống lấy từ mã định danh của phòng).
 */

export interface ListingCopyFacts {
  /** Chuỗi ổn định định danh phòng, dùng làm hạt giống. */
  seedKey: string;
  roomType: string;
  rentalType: string;
  area: number;
  floor: number;
  maxOccupants: number;
  rentalPrice: number;
  deposit: number;
  electricityPrice?: number | null;
  waterPrice?: number | null;
  internetPrice?: number | null;
  amenityNames: string[];
  /** Số nhà và tên đường. */
  address: string;
  ward: string;
  district: string;
  province: string;
  /** Một địa danh trong cùng khu vực, nếu biết. */
  landmark?: string;
}

function createRandom(key: string) {
  let state = 2166136261;
  for (let i = 0; i < key.length; i += 1) state = Math.imul(state ^ key.charCodeAt(i), 16777619) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    chance: (probability: number) => next() < probability,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    shuffle: <T>(items: readonly T[]): T[] => {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

const TYPE_LABEL: Record<string, string> = {
  HOUSE: 'Phòng trọ',
  STUDIO: 'Phòng studio',
  APARTMENT: 'Căn hộ mini',
  DORMITORY: 'Giường KTX',
  SLEEPBOX: 'Sleepbox',
  OTHER: 'Phòng cho thuê',
};

/** Cách gọi ngắn của từng tiện ích khi đưa lên tiêu đề. Tiện ích không có ở đây thì không lên tiêu đề. */
const HEADLINE: Record<string, string> = {
  'Điều hòa / Máy lạnh': 'có máy lạnh',
  'Gác lửng / Gác xép': 'có gác lửng',
  'Ban công / Sân phơi': 'có ban công',
  'Bếp riêng': 'bếp riêng',
  'Vệ sinh khép kín': 'WC khép kín',
  'Thang máy': 'có thang máy',
  'Khóa vân tay / Thẻ từ': 'khóa vân tay',
  'Máy giặt riêng': 'máy giặt riêng',
  'Tủ lạnh': 'có tủ lạnh',
  'Giường + Nệm': 'có giường nệm',
  'Camera an ninh 24/7': 'có camera an ninh',
};

/** Cách nói tự nhiên của từng tiện ích trong phần mô tả. */
const IN_SENTENCE: Record<string, string> = {
  'Điều hòa / Máy lạnh': 'máy lạnh',
  'Gác lửng / Gác xép': 'gác lửng',
  'Ban công / Sân phơi': 'ban công phơi đồ',
  'Bếp riêng': 'bếp riêng',
  'Vệ sinh khép kín': 'nhà vệ sinh khép kín',
  'Thang máy': 'thang máy',
  'Khóa vân tay / Thẻ từ': 'khóa vân tay',
  'Máy giặt riêng': 'máy giặt riêng',
  'Máy giặt chung': 'máy giặt dùng chung',
  'Tủ lạnh': 'tủ lạnh',
  'Giường + Nệm': 'giường nệm',
  'Camera an ninh 24/7': 'camera an ninh',
  'Wifi tốc độ cao': 'wifi',
  'Chỗ để xe máy': 'chỗ để xe máy',
  'Bình nóng lạnh': 'bình nóng lạnh',
  'Bàn học / Bàn làm việc': 'bàn học',
  'Tủ quần áo': 'tủ quần áo',
  Tivi: 'tivi',
};

const rent = (price: number) => `${(Math.round(price / 100_000) / 10).toString().replace('.', ',')} triệu`;
const short = (price: number) => `${(Math.round(price / 100_000) / 10).toString()}tr`;
const dong = (value: number) => `${Math.round(value).toLocaleString('vi-VN')}đ`;
const floorText = (floor: number) => (floor <= 0 ? 'tầng trệt' : `tầng ${floor}`);
const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} và ${items[items.length - 1]}`);
/** Nối các khoản chi phí thành một câu: chỉ khoản đầu viết hoa. */
const sentence = (items: string[]) => {
  if (items.length === 0) return '';
  const text = [items[0], ...items.slice(1).map((item) => item.charAt(0).toLowerCase() + item.slice(1))].join(', ');
  return text.endsWith('.') ? text : `${text}.`;
};
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const areaName = (district: string) => district.replace(/^(Quận|Huyện|Thị xã)\s+(?=\D)/, '');

export function composeTitle(facts: ListingCopyFacts): string {
  const random = createRandom(`title|${facts.seedKey}`);
  const type = TYPE_LABEL[facts.roomType] ?? TYPE_LABEL.OTHER;
  const features = random.shuffle(facts.amenityNames.filter((name) => HEADLINE[name])).slice(0, 2).map((name) => HEADLINE[name]);
  const feature = features.length ? features.join(', ') : `${facts.area}m²`;
  const place = areaName(facts.district);
  const near = facts.landmark ? ` gần ${facts.landmark}` : '';
  const price = short(facts.rentalPrice);
  const street = facts.address.replace(/^Số\s+\S+\s+/i, '');
  const templates = [
    `${type} ${facts.area}m² ${feature} ở ${place}, ${price}/tháng`,
    `Cho thuê ${type.toLowerCase()} ${feature}${near}, ${place}`,
    `${type} ${feature} ${street}, ${place} — ${price}`,
    `[${place}] ${type} ${facts.area}m² ${feature}${near}`,
    `${type} ${price}/tháng ${feature}, ${facts.area}m²${near}`,
  ];
  return random.pick(templates).replace(/\s+/g, ' ').trim().slice(0, 190);
}

/** Các khoản chi phí, lấy đúng từ dữ liệu của tin. Khoản nào tin không khai thì không nêu. */
function costLines(facts: ListingCopyFacts): string[] {
  const lines: string[] = [];
  const included = facts.electricityPrice == null && facts.waterPrice == null && facts.internetPrice == null;
  if (included && (facts.roomType === 'DORMITORY' || facts.roomType === 'SLEEPBOX')) {
    return ['Giá thuê đã gồm điện, nước và wifi.'];
  }
  if (facts.electricityPrice) lines.push(`Điện ${dong(facts.electricityPrice)}/kWh`);
  if (facts.waterPrice) lines.push(`Nước ${dong(facts.waterPrice)}${facts.waterPrice >= 50_000 ? '/người/tháng' : '/m³'}`);
  if (facts.internetPrice) lines.push(`Internet ${dong(facts.internetPrice)}/tháng`);
  return lines;
}

function depositText(facts: ListingCopyFacts): string {
  const months = facts.rentalPrice > 0 ? facts.deposit / facts.rentalPrice : 0;
  return Number.isInteger(months) && months > 0 ? `Cọc ${months} tháng tiền phòng` : `Cọc ${rent(facts.deposit)}`;
}

/**
 * Nội quy mà chủ trọ có thể ghi thêm. Mỗi mục chỉ xuất hiện ở một phần tin, nên phần hỏi đáp có cả trường
 * hợp "tin đã nêu" lẫn "tin chưa nêu, cần hỏi chủ trọ".
 */
function houseRules(facts: ListingCopyFacts, random: ReturnType<typeof createRandom>): string[] {
  const rules: string[] = [];
  const hours = random.next();
  if (hours < 0.35) rules.push(random.pick(['Giờ giấc tự do, không chung chủ.', 'Giờ giấc tự do, mỗi phòng có chìa khóa cổng riêng.']));
  else if (hours < 0.45) rules.push('Cổng đóng lúc 23 giờ, về trễ báo trước với chủ trọ.');
  const pets = random.next();
  if (pets < 0.12) rules.push('Cho nuôi thú cưng nhỏ, giữ vệ sinh chung.');
  else if (pets < 0.22) rules.push('Không nhận thú cưng.');
  if (random.chance(0.25)) rules.push(random.pick(['Hợp đồng tối thiểu 6 tháng.', 'Hợp đồng từ 3 tháng trở lên.', 'Hợp đồng 12 tháng, có thể ký 6 tháng.']));
  if (facts.amenityNames.includes('Bếp riêng') && random.chance(0.5)) rules.push('Nấu ăn thoải mái trong phòng.');
  if (random.chance(0.15)) rules.push('Bạn bè đến chơi được, ở lại qua đêm thì báo trước.');
  return rules;
}

export function composeDescription(facts: ListingCopyFacts): string {
  const random = createRandom(`description|${facts.seedKey}`);
  const type = (TYPE_LABEL[facts.roomType] ?? TYPE_LABEL.OTHER).toLowerCase();
  const amenities = facts.amenityNames.map((name) => IN_SENTENCE[name] ?? name.toLowerCase());
  const location = [facts.address, facts.ward, facts.district, facts.province].filter(Boolean).join(', ');
  const near = facts.landmark ? `, khu vực gần ${facts.landmark}` : '';
  const people = facts.rentalType === 'SHARED' ? 'Ở ghép, thuê theo giường.' : `Ở tối đa ${facts.maxOccupants} người.`;
  const costs = costLines(facts);
  const rules = houseRules(facts, random);
  const deposit = depositText(facts);
  const voice = random.next();

  // Kiểu tin nhắn ngắn, như chủ trọ vẫn đăng trên các hội nhóm
  if (voice < 0.25) {
    return [
      `Cho thuê ${type} ${facts.area}m² ${floorText(facts.floor)}, ${location}.`,
      amenities.length ? `Phòng có ${list(amenities)}.` : '',
      `Giá ${rent(facts.rentalPrice)}/tháng, ${deposit.toLowerCase()}. ${sentence(costs)}`.trim(),
      [people, ...rules].join(' '),
    ].filter(Boolean).join('\n');
  }

  // Kiểu gạch đầu dòng
  if (voice < 0.55) {
    return [
      `${upperFirst(type)} ${facts.area}m² tại ${location}${near}.`,
      '',
      'Thông tin phòng:',
      `- Diện tích ${facts.area}m², ${floorText(facts.floor)}`,
      `- ${people.replace(/\.$/, '')}`,
      ...(amenities.length ? [`- Trang bị: ${amenities.join(', ')}`] : []),
      '',
      'Chi phí:',
      `- Tiền phòng ${rent(facts.rentalPrice)}/tháng`,
      `- ${deposit}`,
      ...costs.map((line) => `- ${line.replace(/\.$/, '')}`),
      ...(rules.length ? ['', 'Nội quy:', ...rules.map((rule) => `- ${rule.replace(/\.$/, '')}`)] : []),
    ].join('\n');
  }

  // Kiểu kể, chủ trọ tự giới thiệu
  if (voice < 0.8) {
    const opening = random.pick([
      `Nhà mình còn trống một ${type} ${facts.area}m² ở ${floorText(facts.floor)}.`,
      `Mình cần cho thuê ${type} ${facts.area}m², ${floorText(facts.floor)}.`,
      `Dãy trọ nhà mình vừa có một ${type} ${facts.area}m² ở ${floorText(facts.floor)} trống.`,
    ]);
    return [
      `${opening} Địa chỉ ${location}${near}.`,
      amenities.length ? `Trong phòng đã có sẵn ${list(amenities)}. ${people}` : people,
      `Tiền phòng ${rent(facts.rentalPrice)} một tháng. ${deposit} khi ký hợp đồng. ${sentence(costs)}`.trim(),
      rules.join(' '),
      random.pick(['Bạn đặt lịch qua trang này để mình sắp xếp dẫn xem phòng.', 'Xem phòng các ngày trong tuần, bạn đặt lịch trước giúp mình.', '']),
    ].filter(Boolean).join('\n\n');
  }

  // Kiểu có đề mục
  return [
    `VỊ TRÍ\n${location}${near}.`,
    `PHÒNG\n${upperFirst(type)} ${facts.area}m², ${floorText(facts.floor)}. ${people}${amenities.length ? ` Có ${list(amenities)}.` : ''}`,
    `CHI PHÍ\nTiền phòng ${rent(facts.rentalPrice)}/tháng. ${deposit}. ${sentence(costs)}`.trim(),
    rules.length ? `NỘI QUY\n${rules.join(' ')}` : '',
  ].filter(Boolean).join('\n\n');
}
