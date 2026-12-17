import { RentalType, RoomType } from '@prisma/client';
import {
  ConversationState,
  CopilotIntent,
  EMPTY_SLOTS,
  GeoAnchor,
  PolicyKey,
  RelativeChange,
  SearchSlots,
  SlotName,
  SortOrder,
  Understanding,
} from './copilot.types';
import { Gazetteer, resolveLandmark } from './gazetteer';
import { findKnowledge } from './knowledge-base';
import { DEFAULT_LANDMARK_RADIUS_KM, DEFAULT_USER_RADIUS_KM } from './landmarks';
import {
  detectFeatures,
  detectRelative,
  detectRentalType,
  detectRoomRefs,
  detectRoomTypes,
  detectSort,
  parseAreaRange,
  parseOccupants,
  parsePriceRange,
} from './rule-parser';
import { hasAnyPhrase, normalizeVi, toWords } from './text';
import {
  AMENITY_BY_KEY,
  BOOKING_PHRASES,
  CANCEL_BOOKING_PHRASES,
  COMPARE_PHRASES,
  FOLLOW_UP_PHRASES,
  GREETING_PHRASES,
  HOUSING_CUE_PHRASES,
  NEAR_USER_PHRASES,
  OFF_TOPIC_PHRASES,
  POLICY_BY_KEY,
  SEARCH_CUE_PHRASES,
  SECURITY_PHRASES,
} from './vocabulary';
import { parseViewingTime } from './viewing-time';

export interface UnderstandingContext {
  gazetteer: Gazetteer;
  /** Đã có một lượt tìm trước đó trong cuộc trò chuyện này. */
  hasPreviousSearch: boolean;
  latitude?: number;
  longitude?: number;
  /** Số phòng đang hiển thị ở lượt gợi ý gần nhất. */
  shownCount?: number;
  /** Đang soạn dở một yêu cầu đặt lịch (đã biết phòng, chờ ngày giờ). */
  hasPendingBooking?: boolean;
  now?: Date;
}

const WALLET_PHRASES = ['so du', 'vi cua toi', 'vi toi con', 'con bao nhieu tien', 'tien trong vi', 'so du vi'];
const APPOINTMENT_PHRASES = [
  'lich hen cua toi', 'lich cua toi', 'toi co lich', 'lich hen nao', 'bao nhieu lich hen', 'lich xem phong cua toi',
  'lich hen xem phong cua toi', 'lich hen cua minh', 'lich cua minh', 'lich xem phong cua minh',
];
/**
 * Câu xin lời khuyên ("nên ở KTX hay ở trọ", "ở ghép cần lưu ý gì"): có nhắc loại phòng nhưng không nêu khu vực hay
 * giá thì là hỏi tư vấn, không phải lượt tìm phòng.
 */
const ADVICE_CUES = ['nen o', 'nen thue', 'co nen', 'hay o tro', 'hay o', 'can luu y gi', 'luu y gi', 'nen chon', 'phan tram thu nhap', 'an toan cho nu'];
const HOW_TO_PHRASES = ['cach', 'lam sao', 'lam the nao', 'huong dan', 'the nao', 'nhu the nao', 'la gi', 'o dau', 'quy trinh', 'co mat phi', 'kinh nghiem', 'luu y', 'nen'];

/** Từ không thể là tên một địa danh, dùng khi đoán cụm đứng sau "ở", "gần". */
const NOT_A_PLACE = new Set([
  'day', 'do', 'toi', 'minh', 'em', 'truong', 'ghep', 'rieng', 'duoc', 'dau', 'nao', 'gan', 'khong', 'co',
  'mot', 'hai', 'ba', 'bon', 'nha', 'lai', 'lau', 'cung', 'chung', 'tro', 'ktx', 'ky', 'cho', 'duoi', 'tren',
  'ngay', 'luon', 'lien', 'thoai', 'sach', 'dep', 'yen', 'an', 'on', 'tot', 're', 'cong', 'noi', 'khu', 'phong',
]);

/** Lấy lại đúng cách viết (có dấu) của một cụm đã chuẩn hóa từ câu gốc của người dùng. */
export function originalPhrase(message: string, normalizedPhrase: string): string {
  const tokens = message.split(/\s+/).filter(Boolean);
  const normalized = tokens.map((token) => toWords(token));
  const target = normalizedPhrase.split(' ');
  for (let i = 0; i + target.length <= tokens.length; i++) {
    if (target.every((word, offset) => normalized[i + offset] === word)) {
      return tokens.slice(i, i + target.length).join(' ').replace(/[.,!?;:]+$/, '');
    }
  }
  return normalizedPhrase;
}

/** Cụm đứng sau "ở / tại / gần / khu vực" mà từ điển không nhận ra: có thể là một địa danh lạ. */
/** Cụm từ ngay sau "ở / tại / gần / quanh / khu vực". */
function phraseAfterPlaceWord(words: string): string | undefined {
  const match = ` ${words} `.match(
    / (?:o|tai|gan|quanh|khu vuc|khu) ((?:[a-z0-9]+ ){1,4}?)(?=(?:duoi|tren|tu|gia|co|khong|khoang|tam|thi|nhe|a|voi|cho|de|va|ma|nao|$) |$)/,
  );
  return match?.[1]?.trim() || undefined;
}

function guessUnknownPlace(words: string): string | undefined {
  const phrase = phraseAfterPlaceWord(words);
  if (!phrase) return undefined;
  const tokens = phrase.split(' ');
  if (tokens.every((token) => NOT_A_PLACE.has(token) || /^\d+$/.test(token))) return undefined;
  if (NOT_A_PLACE.has(tokens[0])) return undefined;
  return phrase;
}

function radiusFromText(words: string): number | undefined {
  const match = words.match(/(?:ban kinh|trong vong|trong pham vi|cach(?: khoang)?|duoi)(?: len| khoang| toi da)? (\d+(?: \d)?) ?km/);
  if (!match) return undefined;
  const km = Number(match[1].replace(' ', '.'));
  return km > 0 && km <= 50 ? km : undefined;
}

/**
 * Hiểu một câu của người dùng chỉ bằng luật. Xác định và kiểm thử được; là đường dự phòng khi AI
 * không sẵn sàng, đồng thời là nguồn đối chiếu cho kết quả của AI.
 */
/** Câu hỏi về chủ đề ngoài thuê trọ (học phí, thời tiết, bóng đá...) và không có dấu hiệu nào về thuê phòng. */
export function isOffTopic(words: string): boolean {
  return hasAnyPhrase(words, OFF_TOPIC_PHRASES) && !hasAnyPhrase(words, HOUSING_CUE_PHRASES);
}

export function understandByRules(message: string, context: UnderstandingContext): Understanding {
  const words = toWords(message);
  const wordCount = words ? words.split(' ').length : 0;

  const features = detectFeatures(message);
  const price = parsePriceRange(message);
  const area = parseAreaRange(message);
  const roomTypes = detectRoomTypes(words);
  const rentalType = detectRentalType(words);
  const occupants = parseOccupants(message);
  const sort = detectSort(words);
  const relative = detectRelative(words);
  const nearUser = hasAnyPhrase(words, NEAR_USER_PHRASES);
  const radiusKm = radiusFromText(words);

  let place = context.gazetteer.resolve(message);
  let landmark = resolveLandmark(message, {
    province: place.province,
    latitude: context.latitude,
    longitude: context.longitude,
  });
  if (!landmark && !place.district && !place.province && !nearUser) {
    // "ở bắc nin": thử sửa lỗi gõ nhẹ trước khi coi là nơi chưa biết
    // Không lọc từ thông dụng ở đây: "hải phòg", "nha tran" bắt đầu bằng "hai", "nha"; chỉ nhận khi rất gần một tên thật
    const typed = phraseAfterPlaceWord(words);
    const corrected = typed ? context.gazetteer.correctTypo(typed) : undefined;
    if (corrected) {
      place = context.gazetteer.resolve(corrected);
      landmark = resolveLandmark(corrected, {
        province: place.province,
        latitude: context.latitude,
        longitude: context.longitude,
      });
    }
  }

  const slots: Partial<SearchSlots> = {};
  let unknownLocation: string | undefined;
  if (landmark) {
    slots.anchor = {
      name: landmark.name,
      latitude: landmark.latitude,
      longitude: landmark.longitude,
      radiusKm: radiusKm ?? DEFAULT_LANDMARK_RADIUS_KM,
      kind: 'LANDMARK',
    };
  } else if (place.district || place.province) {
    slots.province = place.province;
    slots.district = place.district;
  } else if (!nearUser) {
    const guessed = guessUnknownPlace(words);
    if (guessed) {
      unknownLocation = originalPhrase(message, guessed);
      slots.keyword = unknownLocation;
    }
  }

  if (price.min !== undefined) slots.minPrice = price.min;
  if (price.max !== undefined) slots.maxPrice = price.max;
  if (area.min !== undefined) slots.minArea = area.min;
  if (area.max !== undefined) slots.maxArea = area.max;
  if (roomTypes.length) slots.roomTypes = roomTypes;
  if (rentalType) slots.rentalType = rentalType;
  if (occupants !== undefined) slots.occupants = occupants;
  if (features.amenities.length) slots.amenities = features.amenities;
  if (features.policies.length) slots.policies = features.policies;
  if (sort) slots.sort = sort;

  const hasLocation = Boolean(landmark || place.district || place.province || nearUser);
  const hasConstraint =
    hasLocation ||
    price.min !== undefined || price.max !== undefined ||
    area.min !== undefined || area.max !== undefined ||
    roomTypes.length > 0 || rentalType !== undefined || occupants !== undefined ||
    features.amenities.length > 0 || features.policies.length > 0;
  const hasRefinement = Boolean(relative) || features.remove.length > 0 || radiusKm !== undefined || Boolean(sort);
  const hasSearchCue = hasAnyPhrase(words, SEARCH_CUE_PHRASES);
  const isHowTo = hasAnyPhrase(words, HOW_TO_PHRASES);
  const knowledge = findKnowledge(message);
  const compareRefs = detectRoomRefs(message, true);
  const viewingTime = parseViewingTime(message, context.now ?? new Date());
  // "thứ hai", "thứ ba" vừa là thứ trong tuần vừa là số thứ tự phòng. Khi câu dùng chúng để chỉ ngày,
  // chỉ giữ số phòng nếu người dùng còn ghi rõ bằng chữ số ("phòng 2 thứ hai tuần sau").
  const digitRefs = new Set([...words.matchAll(/(?:phong|can|cai|tin)(?: so)? (\d)(?= |$)/g)].map((m) => Number(m[1])));
  const roomRefs = detectRoomRefs(message).filter((n) => !viewingTime.weekdayOrdinals.includes(n) || digitRefs.has(n));
  const hasWhen = Boolean(viewingTime.clock || viewingTime.day);
  const saysBooking = hasAnyPhrase(words, BOOKING_PHRASES);
  const canInferRoom = Boolean(context.hasPendingBooking) || context.shownCount === 1;

  let intent: CopilotIntent;
  let accountTopic: Understanding['accountTopic'];
  if (hasAnyPhrase(words, SECURITY_PHRASES)) {
    intent = 'OUT_OF_SCOPE';
  } else if (isOffTopic(words)) {
    // "Học phí IUH năm nay bao nhiêu?": có mốc IUH nhưng không hỏi phòng. Không tìm phòng, không để AI đoán số liệu.
    intent = 'OUT_OF_SCOPE';
  } else if (hasAnyPhrase(words, COMPARE_PHRASES) && context.hasPreviousSearch) {
    intent = 'COMPARE';
  } else if (hasAnyPhrase(words, CANCEL_BOOKING_PHRASES) && !isHowTo) {
    intent = 'CANCEL_VIEWING';
  } else if (saysBooking && roomRefs.length > 0 && context.hasPreviousSearch) {
    intent = 'BOOK_VIEWING';
  } else if (saysBooking && canInferRoom && !isHowTo && !hasConstraint) {
    // Chỉ có một phòng đang được nói tới thì "đặt lịch xem phòng" không cần nêu số thứ tự
    intent = 'BOOK_VIEWING';
  } else if (context.hasPendingBooking && hasWhen && !hasConstraint) {
    // Trả lời câu "bạn muốn xem lúc mấy giờ?": "5 giờ chiều mai"
    intent = 'BOOK_VIEWING';
  } else if (roomRefs.length > 0 && viewingTime.clock && context.hasPreviousSearch && !hasConstraint) {
    // "phòng 2 lúc 5 giờ chiều mai": có phòng và có giờ thì là đặt lịch dù không có chữ "đặt lịch"
    intent = 'BOOK_VIEWING';
  } else if (hasAnyPhrase(words, WALLET_PHRASES)) {
    intent = 'ACCOUNT';
    accountTopic = 'WALLET';
  } else if (hasAnyPhrase(words, APPOINTMENT_PHRASES)) {
    intent = 'ACCOUNT';
    accountTopic = 'APPOINTMENTS';
  } else if (knowledge && (isHowTo || !hasConstraint) && !(hasLocation && (price.max !== undefined || price.min !== undefined))) {
    // Câu hỏi hướng dẫn/kinh nghiệm. Một yêu cầu có cả khu vực lẫn giá luôn là tìm phòng.
    intent = 'FAQ';
  } else if (hasAnyPhrase(words, ADVICE_CUES) && !hasLocation && price.min === undefined && price.max === undefined) {
    intent = 'ADVICE';
  } else if (hasConstraint || unknownLocation) {
    intent = 'SEARCH';
  } else if (hasRefinement && context.hasPreviousSearch) {
    intent = 'SEARCH';
  } else if (wordCount <= 4 && hasAnyPhrase(words, GREETING_PHRASES)) {
    intent = 'GREETING';
  } else if (hasSearchCue && !isHowTo) {
    intent = 'SEARCH';
  } else if (knowledge) {
    intent = 'FAQ';
  } else {
    intent = 'ADVICE';
  }

  // Câu không nêu khu vực mới, hoặc có từ nối ("còn ở...", "rẻ hơn", "không cần..."), là bổ sung cho
  // lượt tìm trước. Câu tự nêu khu vực và không có từ nối là một lượt tìm mới.
  const isFollowUp =
    context.hasPreviousSearch &&
    (hasRefinement || hasAnyPhrase(words, FOLLOW_UP_PHRASES) || (!hasLocation && !unknownLocation));

  if (radiusKm !== undefined && !slots.anchor) {
    // "mở rộng bán kính lên 6 km": áp vào mốc đang dùng của lượt tìm trước
    (slots as { radiusKm?: number }).radiusKm = radiusKm;
  }

  return {
    intent,
    isFollowUp,
    slots,
    nearUser,
    unknownLocation,
    relative,
    remove: features.remove,
    roomRefs: intent === 'COMPARE' ? compareRefs : roomRefs,
    accountTopic,
    viewingTime: intent === 'BOOK_VIEWING' ? viewingTime : undefined,
    source: 'RULES',
  };
}

// ---------------------------------------------------------------------------
// Kết quả của mô hình AI
// ---------------------------------------------------------------------------

/** Cấu trúc JSON mô hình phải trả về. Mọi trường đều được kiểm tra lại trước khi dùng. */
export interface LlmExtraction {
  intent?: string;
  is_follow_up?: boolean;
  location?: string | null;
  landmark?: string | null;
  near_me?: boolean;
  radius_km?: number | null;
  min_price?: number | null;
  max_price?: number | null;
  min_area?: number | null;
  max_area?: number | null;
  room_types?: string[];
  rental_type?: string | null;
  occupants?: number | null;
  amenities?: string[];
  policies?: string[];
  sort?: string | null;
  relative?: string | null;
  remove?: string[];
  room_refs?: number[];
  account_topic?: string | null;
}

const INTENTS: CopilotIntent[] = ['SEARCH', 'COMPARE', 'BOOK_VIEWING', 'CANCEL_VIEWING', 'FAQ', 'ADVICE', 'ACCOUNT', 'GREETING', 'OUT_OF_SCOPE'];
const SORTS: SortOrder[] = ['RELEVANCE', 'PRICE_ASC', 'PRICE_DESC', 'NEWEST', 'NEAREST', 'AREA_DESC'];
const RELATIVES: RelativeChange[] = ['CHEAPER', 'PRICIER', 'LARGER', 'CLOSER'];

const positive = (value: unknown, min: number, max: number): number | undefined => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
};

/**
 * Chuyển kết quả của mô hình thành `Understanding`, đối chiếu với luật:
 * - địa danh phải có trong dữ liệu thật;
 * - tiện ích, loại phòng, cách sắp xếp phải thuộc danh mục;
 * - giá và diện tích ưu tiên con số bộ luật đọc được từ chính câu chữ (mô hình hay tính nhầm đơn vị);
 * - câu có dấu hiệu khai thác hệ thống luôn bị chặn, bất kể mô hình nói gì.
 */
export function reconcileWithRules(
  extraction: LlmExtraction,
  rules: Understanding,
  message: string,
  context: UnderstandingContext,
): Understanding {
  const words = toWords(message);
  if (rules.intent === 'OUT_OF_SCOPE' && hasAnyPhrase(words, SECURITY_PHRASES)) return rules;

  const slots: Partial<SearchSlots> = {};
  let unknownLocation: string | undefined;
  const radiusKm = positive(extraction.radius_km, 0.2, 50);

  // Địa điểm: tin vào luật khi luật đã nhận ra; nếu không thì thử lại bằng cụm mô hình tách được.
  const rulesHasLocation = Boolean(rules.slots.anchor || rules.slots.district || rules.slots.province);
  if (rulesHasLocation) {
    slots.anchor = rules.slots.anchor;
    slots.province = rules.slots.province;
    slots.district = rules.slots.district;
  } else {
    const locationText = [extraction.landmark, extraction.location].filter(Boolean).join(' ');
    if (locationText) {
      let place = context.gazetteer.resolve(locationText);
      let landmark = resolveLandmark(locationText, {
        province: place.province,
        latitude: context.latitude,
        longitude: context.longitude,
      });
      const corrected = landmark || place.district || place.province ? undefined : context.gazetteer.correctTypo(locationText);
      if (corrected) {
        place = context.gazetteer.resolve(corrected);
        landmark = resolveLandmark(corrected, {
          province: place.province,
          latitude: context.latitude,
          longitude: context.longitude,
        });
      }
      if (landmark) {
        slots.anchor = {
          name: landmark.name,
          latitude: landmark.latitude,
          longitude: landmark.longitude,
          radiusKm: radiusKm ?? DEFAULT_LANDMARK_RADIUS_KM,
          kind: 'LANDMARK',
        };
      } else if (place.district || place.province) {
        slots.province = place.province;
        slots.district = place.district;
      } else {
        unknownLocation = (extraction.landmark || extraction.location || '').trim().slice(0, 60) || undefined;
        if (unknownLocation) slots.keyword = unknownLocation;
      }
    }
  }
  if (slots.anchor && radiusKm !== undefined) slots.anchor = { ...slots.anchor, radiusKm };
  if (!slots.anchor && radiusKm !== undefined) (slots as { radiusKm?: number }).radiusKm = radiusKm;

  const rulesHasPrice = rules.slots.minPrice !== undefined || rules.slots.maxPrice !== undefined;
  slots.minPrice = rulesHasPrice ? rules.slots.minPrice : positive(extraction.min_price, 300_000, 200_000_000);
  slots.maxPrice = rulesHasPrice ? rules.slots.maxPrice : positive(extraction.max_price, 300_000, 200_000_000);
  const rulesHasArea = rules.slots.minArea !== undefined || rules.slots.maxArea !== undefined;
  slots.minArea = rulesHasArea ? rules.slots.minArea : positive(extraction.min_area, 5, 500);
  slots.maxArea = rulesHasArea ? rules.slots.maxArea : positive(extraction.max_area, 5, 500);
  if (slots.minPrice !== undefined && slots.maxPrice !== undefined && slots.minPrice > slots.maxPrice) {
    [slots.minPrice, slots.maxPrice] = [slots.maxPrice, slots.minPrice];
  }

  const roomTypes = new Set<RoomType>(rules.slots.roomTypes ?? []);
  for (const type of extraction.room_types ?? []) {
    if (type in RoomType && type !== RoomType.OTHER) roomTypes.add(type as RoomType);
  }
  if (roomTypes.size) slots.roomTypes = [...roomTypes];

  slots.rentalType =
    rules.slots.rentalType ??
    (extraction.rental_type && extraction.rental_type in RentalType ? (extraction.rental_type as RentalType) : undefined);
  slots.occupants = rules.slots.occupants ?? positive(extraction.occupants, 1, 12);

  const removedAmenities = new Set(rules.remove.filter((r) => r.startsWith('amenity:')).map((r) => r.slice(8)));
  const amenities = new Set<string>(rules.slots.amenities ?? []);
  for (const key of extraction.amenities ?? []) {
    if (AMENITY_BY_KEY.has(key) && !removedAmenities.has(key)) amenities.add(key);
  }
  // "máy giặt riêng" đã bao hàm "máy giặt"
  if (amenities.has('WASHER_PRIVATE')) amenities.delete('WASHER');
  if (amenities.size) slots.amenities = [...amenities];

  const removedPolicies = new Set(rules.remove.filter((r) => r.startsWith('policy:')).map((r) => r.slice(7)));
  const policies = new Set<PolicyKey>(rules.slots.policies ?? []);
  for (const key of extraction.policies ?? []) {
    if (POLICY_BY_KEY.has(key as PolicyKey) && !removedPolicies.has(key)) policies.add(key as PolicyKey);
  }
  if (policies.size) slots.policies = [...policies];

  const sort = rules.slots.sort ?? (SORTS.includes(extraction.sort as SortOrder) ? (extraction.sort as SortOrder) : undefined);
  if (sort && sort !== 'RELEVANCE') slots.sort = sort;

  const remove = new Set<SlotName>(rules.remove);
  for (const item of extraction.remove ?? []) {
    if (['location', 'price', 'area', 'roomTypes', 'rentalType', 'occupants'].includes(item)) remove.add(item as SlotName);
    else if (AMENITY_BY_KEY.has(item)) remove.add(`amenity:${item}`);
    else if (POLICY_BY_KEY.has(item as PolicyKey)) remove.add(`policy:${item as PolicyKey}`);
  }

  let intent = INTENTS.includes(extraction.intent as CopilotIntent) ? (extraction.intent as CopilotIntent) : rules.intent;
  const hasSearchSlots = Object.values(slots).some((value) => (Array.isArray(value) ? value.length > 0 : value !== undefined));
  // Mô hình không được biến một yêu cầu tìm phòng có điều kiện rõ ràng thành câu tư vấn chung
  // hay gạt một địa danh lạ thành "ngoài phạm vi": người dùng cần được biết là chưa có phòng ở đó
  if (
    rules.intent === 'SEARCH' &&
    (hasSearchSlots || rules.unknownLocation) &&
    ['FAQ', 'ADVICE', 'GREETING', 'OUT_OF_SCOPE'].includes(intent)
  ) {
    intent = 'SEARCH';
  }
  // So sánh, đặt lịch chỉ có nghĩa khi đã có phòng được gợi ý
  if ((intent === 'COMPARE' || intent === 'BOOK_VIEWING') && !context.hasPreviousSearch) intent = rules.intent;
  // Câu hỏi về tài khoản là thông tin riêng tư: chỉ khi luật cũng nhận ra
  if (intent === 'ACCOUNT' && rules.intent !== 'ACCOUNT') intent = rules.intent;

  const roomRefs = (extraction.room_refs ?? []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);

  return {
    intent,
    isFollowUp: context.hasPreviousSearch && (extraction.is_follow_up ?? rules.isFollowUp),
    slots,
    nearUser: rules.nearUser || extraction.near_me === true,
    unknownLocation: slots.anchor || slots.district || slots.province ? undefined : unknownLocation ?? rules.unknownLocation,
    relative: rules.relative ?? (RELATIVES.includes(extraction.relative as RelativeChange) ? (extraction.relative as RelativeChange) : undefined),
    remove: [...remove],
    roomRefs: rules.roomRefs.length ? rules.roomRefs : roomRefs,
    accountTopic: rules.accountTopic,
    source: 'LLM',
  };
}

// ---------------------------------------------------------------------------
// Ghép với ngữ cảnh hội thoại
// ---------------------------------------------------------------------------

export interface MergeContext {
  latitude?: number;
  longitude?: number;
}

/**
 * Tạo bộ điều kiện cuối cùng cho lượt tìm này từ ngữ cảnh trước đó và những gì vừa hiểu được.
 * Câu bổ sung chỉ ghi đè đúng những điều kiện nó nhắc tới; câu mới thì bắt đầu lại từ đầu.
 */
export function mergeSlots(
  previous: ConversationState | undefined,
  understanding: Understanding,
  context: MergeContext = {},
): SearchSlots {
  const base: SearchSlots =
    understanding.isFollowUp && previous
      ? { ...previous.slots, roomTypes: [...previous.slots.roomTypes], amenities: [...previous.slots.amenities], policies: [...previous.slots.policies] }
      : { ...EMPTY_SLOTS, roomTypes: [], amenities: [], policies: [] };
  const incoming = understanding.slots;

  for (const slot of understanding.remove) {
    if (slot === 'location') {
      base.province = base.district = base.anchor = base.keyword = undefined;
    } else if (slot === 'price') {
      base.minPrice = base.maxPrice = undefined;
    } else if (slot === 'area') {
      base.minArea = base.maxArea = undefined;
    } else if (slot === 'roomTypes') {
      base.roomTypes = [];
    } else if (slot === 'rentalType') {
      base.rentalType = undefined;
    } else if (slot === 'occupants') {
      base.occupants = undefined;
    } else if (slot.startsWith('amenity:')) {
      base.amenities = base.amenities.filter((key) => key !== slot.slice(8));
    } else if (slot.startsWith('policy:')) {
      base.policies = base.policies.filter((key) => key !== slot.slice(7));
    }
  }

  // Địa điểm mới thay thế toàn bộ địa điểm cũ
  if (incoming.anchor || incoming.district || incoming.province || incoming.keyword) {
    base.anchor = incoming.anchor;
    base.province = incoming.province;
    base.district = incoming.district;
    base.keyword = incoming.keyword;
  }
  if (understanding.nearUser && context.latitude !== undefined && context.longitude !== undefined) {
    const anchor: GeoAnchor = {
      name: 'vị trí của bạn',
      latitude: context.latitude,
      longitude: context.longitude,
      radiusKm: DEFAULT_USER_RADIUS_KM,
      kind: 'USER',
    };
    base.anchor = anchor;
    base.province = base.district = base.keyword = undefined;
  }
  const radiusKm = (incoming as { radiusKm?: number }).radiusKm;
  if (radiusKm !== undefined && base.anchor) base.anchor = { ...base.anchor, radiusKm };

  if (incoming.minPrice !== undefined || incoming.maxPrice !== undefined) {
    base.minPrice = incoming.minPrice;
    base.maxPrice = incoming.maxPrice;
  }
  if (incoming.minArea !== undefined || incoming.maxArea !== undefined) {
    base.minArea = incoming.minArea;
    base.maxArea = incoming.maxArea;
  }
  if (incoming.roomTypes?.length) base.roomTypes = incoming.roomTypes;
  if (incoming.rentalType) base.rentalType = incoming.rentalType;
  if (incoming.occupants !== undefined) base.occupants = incoming.occupants;
  if (incoming.amenities?.length) base.amenities = [...new Set([...base.amenities, ...incoming.amenities])];
  if (incoming.policies?.length) base.policies = [...new Set([...base.policies, ...incoming.policies])];
  if (base.amenities.includes('WASHER_PRIVATE')) base.amenities = base.amenities.filter((key) => key !== 'WASHER');
  if (incoming.sort) base.sort = incoming.sort;

  // So sánh tương đối dựa trên những phòng vừa gợi ý
  const shown = previous?.shown ?? [];
  if (understanding.relative === 'CHEAPER') {
    const reference = shown.length ? Math.min(...shown.map((s) => s.rentalPrice)) : base.maxPrice;
    if (reference !== undefined) {
      base.maxPrice = Math.max(300_000, Math.floor((reference - 1) / 50_000) * 50_000);
      if (base.minPrice !== undefined && base.minPrice > base.maxPrice) base.minPrice = undefined;
    }
    base.sort = 'PRICE_ASC';
  } else if (understanding.relative === 'PRICIER') {
    const reference = shown.length ? Math.max(...shown.map((s) => s.rentalPrice)) : base.minPrice ?? base.maxPrice;
    if (reference !== undefined) {
      base.minPrice = reference + 1;
      if (base.maxPrice !== undefined && base.maxPrice < base.minPrice) base.maxPrice = undefined;
    }
  } else if (understanding.relative === 'LARGER') {
    const reference = shown.length ? Math.max(...shown.map((s) => s.area)) : base.minArea;
    if (reference !== undefined) {
      base.minArea = Math.floor(reference) + 1;
      base.maxArea = undefined;
    }
    base.sort = 'AREA_DESC';
  } else if (understanding.relative === 'CLOSER' && base.anchor) {
    base.anchor = { ...base.anchor, radiusKm: Math.max(0.5, Math.round(base.anchor.radiusKm * 5) / 10) };
    base.sort = 'NEAREST';
  }

  return base;
}

export function hasAnyConstraint(slots: SearchSlots): boolean {
  return Boolean(
    slots.anchor || slots.district || slots.province || slots.keyword ||
    slots.minPrice !== undefined || slots.maxPrice !== undefined ||
    slots.minArea !== undefined || slots.maxArea !== undefined ||
    slots.roomTypes.length || slots.rentalType || slots.occupants !== undefined ||
    slots.amenities.length || slots.policies.length,
  );
}

/** Dấu hiệu mô hình có thể đã đọc sai: câu chứa con số tiền nhưng không trích được khoảng giá. */
export function mentionsMoney(message: string): boolean {
  return /\d\s*(trieu|tr|cu|k|nghin|ngan)(?![a-z])/.test(normalizeVi(message));
}
