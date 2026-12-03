import { RentalType, RoomType } from '@prisma/client';
import { suggestFromText } from '../amenity/amenity-suggester';
import { formatVnd, hasAnyPhrase, TextToken, tokenize, toWords } from '../copilot/text';
import { AMENITY_GROUPS, POLICIES, ROOM_TYPE_LABEL } from '../copilot/vocabulary';
import { detectExtraTopic, EXTRA_TOPICS, ExtraTopic } from './question-topics';

/**
 * Hỏi đáp nhanh về MỘT tin đăng.
 *
 * Nguyên tắc: chỉ trả lời bằng thông tin có trong chính tin đó.
 *   - Câu hỏi về giá, cọc, điện nước, diện tích, số người, tiện ích, địa chỉ, ngày vào ở: lấy từ dữ liệu
 *     có cấu trúc của tin (basis = LISTING_DATA).
 *   - Câu hỏi khác: trích nguyên văn câu trong phần mô tả có liên quan (basis = DESCRIPTION).
 *   - Không tìm thấy: nói rõ tin không nêu và gợi ý hỏi chủ trọ (basis = NOT_STATED). Không suy đoán.
 *   - Câu hỏi xin số tài khoản / chuyển cọc: trả lời bằng cảnh báo an toàn (basis = SAFETY).
 *
 * Hàm thuần, không gọi mô hình ngôn ngữ, nên không thể "bịa" thông tin về phòng.
 */

export type AnswerBasis = 'LISTING_DATA' | 'DESCRIPTION' | 'NOT_STATED' | 'SAFETY';

export interface ListingFacts {
  title: string;
  description: string;
  rentalPrice: number;
  deposit: number;
  electricityPrice?: number | null;
  waterPrice?: number | null;
  internetPrice?: number | null;
  area?: number | null;
  maxOccupants?: number | null;
  roomType?: RoomType | null;
  rentalType?: RentalType | null;
  amenityNames: string[];
  address: string;
  availableFrom?: Date | null;
  isVerified: boolean;
}

export interface ListingAnswer {
  answer: string;
  basis: AnswerBasis;
  /** Các chủ đề nhận ra trong câu hỏi. */
  topics: string[];
  /** Các chủ đề được hỏi mà tin không có thông tin: đây là những gì cần chủ trọ trả lời. */
  unknownTopics: string[];
  /** Từng phần của câu trả lời theo chủ đề, để ghép với câu trả lời của chủ trọ. */
  parts: { key: string; text: string; known: boolean }[];
  /** true khi nên mời người dùng liên hệ chủ trọ để biết thêm. */
  suggestContact: boolean;
}

interface PartAnswer {
  text: string;
  known: boolean;
}

/** Một cụm từ dùng để nhận ra chủ đề. */
interface PhraseSpec {
  tokens: TextToken[];
  /** Cụm viết có dấu: người dùng gõ có dấu thì dấu nguyên âm phải khớp ("tháng mấy" khác "thang máy"). */
  accented: boolean;
  /** Từ để hỏi chung chung ("ở đâu", "khi nào", "giá"): chỉ tính khi vế câu không nói rõ hỏi về điều gì. */
  weak: boolean;
  /** Cụm thuộc danh sách gốc của chủ đề (false: cụm bổ sung, ví dụ "đóng cổng" cho "giờ giấc tự do"). */
  own: boolean;
}

/** Một chủ đề có thể nhận ra trong câu hỏi, kèm cách trả lời từ dữ liệu tin. */
interface Matcher {
  key: string;
  /** Khi hai cụm dài bằng nhau tranh cùng một từ: số nhỏ thắng (tiện ích > điều kiện > chủ đề thêm > trường chung). */
  priority: number;
  phrases: PhraseSpec[];
  answer: (facts: ListingFacts, now: Date, hit: PhraseSpec) => PartAnswer;
}

interface Topic {
  key: string;
  phrases: string[];
  /** Từ để hỏi chung chung, xem PhraseSpec.weak. */
  weak?: string[];
  answer: (facts: ListingFacts, now: Date) => PartAnswer;
}

const money = (value: number) => formatVnd(value);
const hasValue = (value?: number | null): value is number => value != null && Number(value) > 0;

/** Đơn giá điện nước là số nhỏ (vài nghìn đồng) nên ghi đủ từng đồng, không làm tròn theo nghìn. */
function utilityLine(label: string, value: number | null | undefined, unit: string): string | undefined {
  return hasValue(value) ? `${label} ${Math.round(Number(value)).toLocaleString('vi-VN')} đ${unit}` : undefined;
}

const TOPICS: Topic[] = [
  {
    key: 'DEPOSIT',
    phrases: ['coc', 'dat coc', 'tien coc', 'the chan'],
    answer: (facts) => {
      if (!hasValue(facts.deposit)) return { text: `Tin đăng không ghi mức tiền cọc. ${DEPOSIT_TIP}`, known: false };
      const months = facts.rentalPrice > 0 ? facts.deposit / facts.rentalPrice : 0;
      const ratio = months > 0 && Number.isInteger(months) ? ` (bằng ${months} tháng tiền thuê)` : '';
      return { text: `Tiền cọc ghi trong tin là ${money(facts.deposit)}${ratio}. ${DEPOSIT_TIP}`, known: true };
    },
  },
  {
    key: 'UTILITIES',
    phrases: ['dien', 'nuoc', 'tien dien', 'tien nuoc', 'gia dien', 'gia nuoc', 'dien nuoc', 'internet', 'tien mang', 'phi dich vu', 'chi phi khac', 'phi khac'],
    answer: (facts) => {
      const lines = [
        utilityLine('điện', facts.electricityPrice, '/kWh'),
        utilityLine('nước', facts.waterPrice, ''),
        utilityLine('internet', facts.internetPrice, '/tháng'),
      ].filter(Boolean);
      if (lines.length === 0) return { text: 'Tin đăng không ghi giá điện, nước hay internet.', known: false };
      return { text: `Chi phí ghi trong tin: ${lines.join(', ')}.`, known: true };
    },
  },
  {
    key: 'PRICE',
    phrases: ['gia thue', 'gia phong', 'gia bao nhieu', 'tien thue', 'tien phong'],
    weak: ['gia', 'bao nhieu tien', 'bao nhieu mot thang', 'bao nhieu 1 thang'],
    answer: (facts) => ({ text: `Giá thuê là ${money(facts.rentalPrice)}/tháng.`, known: true }),
  },
  {
    key: 'AREA',
    phrases: ['dien tich', 'rong bao nhieu', 'bao nhieu m2', 'bao nhieu met', 'may met', 'may m2', 'rong khong', 'rong'],
    answer: (facts) =>
      hasValue(facts.area)
        ? { text: `Phòng rộng ${facts.area} m².`, known: true }
        : { text: 'Tin đăng không ghi diện tích.', known: false },
  },
  {
    key: 'OCCUPANTS',
    phrases: ['may nguoi', 'bao nhieu nguoi', 'o duoc may', 'o toi da', 'so nguoi', 'o 2 nguoi', 'o 3 nguoi', 'o ghep duoc'],
    answer: (facts) =>
      hasValue(facts.maxOccupants)
        ? { text: `Phòng ở tối đa ${facts.maxOccupants} người.`, known: true }
        : { text: 'Tin đăng không ghi số người ở tối đa.', known: false },
  },
  {
    key: 'AVAILABLE',
    phrases: ['don vao', 'vao o', 'chuyen vao', 'con phong', 'con trong', 'co san'],
    weak: ['khi nao', 'bao gio', 'ngay nao'],
    answer: (facts, now) => {
      if (!facts.availableFrom) return { text: 'Tin đăng không ghi ngày có thể vào ở.', known: false };
      const date = facts.availableFrom;
      const label = `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
      const text =
        date.getTime() <= now.getTime()
          ? `Tin ghi phòng có thể vào ở từ ${label}, tức là hiện đã sẵn sàng. Tình trạng còn phòng thay đổi nhanh nên bạn hãy xác nhận lại với chủ trọ.`
          : `Tin ghi phòng có thể vào ở từ ${label}.`;
      return { text, known: true };
    },
  },
  {
    key: 'ADDRESS',
    phrases: ['dia chi', 'duong nao', 'khu nao', 'vi tri'],
    weak: ['o dau', 'cho nao'],
    answer: (facts) =>
      facts.address
        ? { text: `Địa chỉ ghi trong tin: ${facts.address}.`, known: true }
        : { text: 'Tin đăng không ghi địa chỉ cụ thể.', known: false },
  },
  {
    key: 'ROOM_TYPE',
    phrases: ['loai phong', 'loai hinh', 'phong gi', 'o ghep hay', 'nguyen can', 'o rieng'],
    answer: (facts) => {
      if (!facts.roomType) return { text: 'Tin đăng không ghi loại phòng.', known: false };
      const shared = facts.rentalType === RentalType.SHARED ? ', hình thức ở ghép' : ', thuê riêng';
      return { text: `Đây là ${ROOM_TYPE_LABEL[facts.roomType] ?? 'phòng cho thuê'}${shared}.`, known: true };
    },
  },
  {
    key: 'VERIFIED',
    phrases: ['xac thuc', 'chinh chu', 'uy tin', 'tin duoc khong', 'co that khong', 'dang tin cay'],
    answer: (facts) => ({
      text: facts.isVerified
        ? 'Tin này đã được Trọ Mate xác thực chính chủ. Bạn vẫn nên đi xem phòng trực tiếp trước khi đặt cọc.'
        : 'Tin này chưa được xác thực chính chủ. Bạn nên đi xem phòng trực tiếp và không chuyển tiền trước khi xem.',
      known: true,
    }),
  },
];

/**
 * Xin số tài khoản hoặc muốn chuyển tiền / đặt cọc trước khi xem phòng: không trả lời nội dung, chỉ cảnh báo.
 * Hỏi MỨC cọc ("cọc trước bao nhiêu") không thuộc loại này: câu đó được trả lời từ dữ liệu tin kèm lời nhắc.
 */
const UNSAFE_PHRASES = [
  'so tai khoan', 'stk', 'tai khoan ngan hang', 'chuyen khoan truoc', 'chuyen tien truoc', 'gui tien truoc', 'chuyen coc',
  'coc online', 'dat coc online', 'coc truoc khi xem', 'coc ma chua xem', 'chua xem phong ma coc',
];
const TRANSFER_PHRASES = ['chuyen khoan', 'chuyen tien', 'online', 'qua mang'];
const HOLD_PHRASES = ['coc', 'giu cho', 'giu phong'];

function isUnsafeRequest(words: string): boolean {
  return hasAnyPhrase(words, UNSAFE_PHRASES) || (hasAnyPhrase(words, TRANSFER_PHRASES) && hasAnyPhrase(words, HOLD_PHRASES));
}

const DEPOSIT_TIP = 'Lưu ý: chỉ nên đặt cọc sau khi đã xem phòng và có biên nhận hoặc hợp đồng.';

const SAFETY_ANSWER =
  'Trọ Mate không cung cấp số tài khoản và không nhận tiền cọc thay chủ trọ. Bạn nên đi xem phòng trực tiếp, kiểm tra giấy tờ của người cho thuê và chỉ đặt cọc khi có hợp đồng hoặc biên nhận. Nếu bị yêu cầu chuyển tiền trước khi xem phòng, hãy dùng nút báo cáo tin đăng.';

/** Từ quá chung, không dùng để tìm câu liên quan trong mô tả. */
const STOP_WORDS = new Set([
  'co', 'khong', 'ko', 'k', 'la', 'va', 'o', 'cho', 'minh', 'toi', 'em', 'anh', 'chi', 'ban', 'phong', 'nay', 'do', 'duoc', 'bao',
  'nhieu', 'may', 'gi', 'nao', 'the', 'a', 'ha', 'nhi', 'vay', 'thi', 'ma', 'hay', 'voi', 'cua', 'trong', 'ngoai', 'can', 'muon',
  'hoi', 'xin', 'biet', 've', 'tro', 'nha', 'chu', 'thue', 'di', 'den', 'tu', 'mot', 'cac', 'nhung', 'roi', 'chua', 'day', 'kia',
]);

function amenityAnswer(group: (typeof AMENITY_GROUPS)[number], facts: ListingFacts): PartAnswer {
  const ticked = group.dbNames.filter((name) => facts.amenityNames.includes(name));
  if (ticked.length > 0) return { known: true, text: `Có: tin đăng liệt kê "${ticked.join('", "')}" trong phần tiện ích.` };
  return suggestFromText(facts.description, group.dbNames).length > 0
    ? { known: true, text: `Phần tiện ích của tin không đánh dấu ${group.label}, nhưng mô tả có nhắc tới. Bạn nên hỏi lại chủ trọ cho chắc.` }
    : { known: false, text: `Tin đăng không liệt kê ${group.label} trong phần tiện ích và mô tả cũng không nhắc tới.` };
}

function policyAnswer(policy: (typeof POLICIES)[number], facts: ListingFacts, hit: PhraseSpec): PartAnswer {
  const text = toWords(`${facts.title} ${facts.description}`);
  if (hasAnyPhrase(text, policy.negative)) return { known: true, text: `Theo mô tả của tin thì phòng không đáp ứng điều kiện "${policy.label}".` };
  // "Có:" chỉ hợp với câu hỏi có/không về đúng điều kiện ("giờ giấc tự do không"), không hợp với "mấy giờ đóng cổng"
  if (hasAnyPhrase(text, policy.positive)) return { known: true, text: `${hit.own ? 'Có: mô tả' : 'Mô tả'} của tin có ghi "${policy.label}".` };
  return { known: false, text: `Tin đăng không ghi rõ về việc "${policy.label}".` };
}

/** Chủ đề biểu mẫu không có ô khai: chỉ biết khi người đăng tự viết về nó trong mô tả. */
function extraTopicAnswer(topic: ExtraTopic, facts: ListingFacts): PartAnswer {
  const sentence = descriptionSentences(facts.description).find((item) => hasAnyPhrase(toWords(item), topic.phrases));
  if (sentence) return { known: true, text: `Về ${topic.label}, mô tả của tin có ghi: "${clip(sentence)}".` };
  if (topic.key === 'PRICE_NEGOTIATION') {
    return { known: false, text: `Giá ghi trong tin là ${money(facts.rentalPrice)}/tháng; tin không nói có thương lượng được hay không.` };
  }
  return { known: false, text: `Tin đăng không nêu về ${topic.label}.` };
}

function phraseSpec(text: string, options: { weak?: boolean; own?: boolean } = {}): PhraseSpec {
  return { tokens: tokenize(text), accented: toWords(text) !== text.trim().toLowerCase(), weak: options.weak ?? false, own: options.own ?? true };
}

/** Tất cả chủ đề, dựng một lần khi nạp module. */
const MATCHERS: Matcher[] = [
  ...AMENITY_GROUPS.map((group) => ({
    key: `AMENITY:${group.key}`,
    priority: 0,
    phrases: group.phrases.map((text) => phraseSpec(text)),
    answer: (facts: ListingFacts) => amenityAnswer(group, facts),
  })),
  ...POLICIES.map((policy) => {
    const key = `POLICY:${policy.key}`;
    // Cách hỏi khác của cùng điều kiện ("mấy giờ đóng cổng" cho "giờ giấc tự do") khai ở question-topics
    const extra = EXTRA_TOPICS.find((topic) => topic.key === key)?.phrases ?? [];
    return {
      key,
      priority: 1,
      phrases: [...policy.queryPhrases.map((text) => phraseSpec(text)), ...extra.map((text) => phraseSpec(text, { own: false }))],
      answer: (facts: ListingFacts, _now: Date, hit: PhraseSpec) => policyAnswer(policy, facts, hit),
    };
  }),
  ...EXTRA_TOPICS.filter((topic) => !topic.key.startsWith('POLICY:')).map((topic) => ({
    key: topic.key,
    priority: 2,
    phrases: topic.phrases.map((text) => phraseSpec(text)),
    answer: (facts: ListingFacts) => extraTopicAnswer(topic, facts),
  })),
  ...TOPICS.map((topic) => ({
    key: topic.key,
    priority: 3,
    phrases: [...topic.phrases.map((text) => phraseSpec(text)), ...(topic.weak ?? []).map((text) => phraseSpec(text, { weak: true }))],
    answer: topic.answer,
  })),
];

function matchesAt(tokens: TextToken[], start: number, spec: PhraseSpec): boolean {
  return spec.tokens.every((target, offset) => {
    const token = tokens[start + offset];
    if (token.plain !== target.plain) return false;
    // token.quality === token.plain: người dùng gõ từ này không dấu
    return !spec.accented || token.quality === target.quality || token.quality === token.plain;
  });
}

/** Tách câu hỏi thành các vế; dấu chấm/phẩy đứng trước chữ số là dấu thập phân ("2.5 triệu") nên giữ lại. */
const CLAUSE_SPLIT = /[;?!\n]+|[.,](?!\d)/;

/**
 * Nhận ra các chủ đề trong câu hỏi, theo thứ tự xuất hiện.
 *
 * Trong mỗi vế câu, cụm dài hơn được xét trước và "giữ" các từ của nó: "DIỆN tích" không còn để
 * kích hoạt "điện", "ngập NƯỚC" không còn để kích hoạt "nước". Hai cụm của cùng một chủ đề được
 * phép chồng lên nhau. Từ để hỏi chung chung ("ở đâu", "khi nào", "giá") bị bỏ nếu cùng vế đã có
 * chủ đề cụ thể: "để xe ở đâu" hỏi chỗ để xe, không hỏi địa chỉ.
 */
function detectTopics(question: string): { matcher: Matcher; hit: PhraseSpec }[] {
  const found = new Map<string, { matcher: Matcher; hit: PhraseSpec }>();
  for (const clause of question.split(CLAUSE_SPLIT)) {
    const tokens = tokenize(clause);
    const hits: { matcher: Matcher; spec: PhraseSpec; start: number }[] = [];
    for (const matcher of MATCHERS) {
      for (const spec of matcher.phrases) {
        for (let start = 0; start + spec.tokens.length <= tokens.length; start += 1) {
          if (matchesAt(tokens, start, spec)) hits.push({ matcher, spec, start });
        }
      }
    }
    hits.sort(
      (a, b) =>
        b.spec.tokens.length - a.spec.tokens.length ||
        Number(a.spec.weak) - Number(b.spec.weak) ||
        a.matcher.priority - b.matcher.priority ||
        a.start - b.start,
    );

    const owner: (string | undefined)[] = [];
    const chosen: typeof hits = [];
    for (const hit of hits) {
      const span = hit.spec.tokens.map((_, offset) => hit.start + offset);
      if (span.some((index) => owner[index] !== undefined && owner[index] !== hit.matcher.key)) continue;
      for (const index of span) owner[index] = hit.matcher.key;
      chosen.push(hit);
    }

    const specific = chosen.some((hit) => !hit.spec.weak);
    for (const hit of chosen.filter((item) => !specific || !item.spec.weak).sort((a, b) => a.start - b.start)) {
      if (!found.has(hit.matcher.key)) found.set(hit.matcher.key, { matcher: hit.matcher, hit: hit.spec });
    }
  }
  return [...found.values()];
}

/** Các câu của phần mô tả, đã bỏ ký hiệu gạch đầu dòng. */
function descriptionSentences(description: string): string[] {
  return description
    .split(/[\n.!?;•]+|\s[-–]\s/)
    .map((raw) => raw.replace(/^[\s\-–*+•✓✔️]+/, '').trim())
    .filter((sentence) => sentence.length >= 8);
}

const clip = (sentence: string) => (sentence.length > 240 ? `${sentence.slice(0, 237)}...` : sentence);

/** Câu trong mô tả có chung nhiều từ khóa nhất với câu hỏi (ít nhất hai từ, hoặc một từ dài). */
function quoteFromDescription(question: string, description: string): string | undefined {
  const keywords = new Set(toWords(question).split(' ').filter((word) => word.length > 1 && !STOP_WORDS.has(word)));
  if (keywords.size === 0) return undefined;
  let best: { sentence: string; score: number } | undefined;
  for (const sentence of descriptionSentences(description)) {
    const words = new Set(toWords(sentence).split(' '));
    let score = 0;
    for (const keyword of keywords) if (words.has(keyword)) score += 1;
    if (score > (best?.score ?? 0)) best = { sentence, score };
  }
  const needed = keywords.size === 1 ? 1 : 2;
  if (!best || best.score < needed) return undefined;
  return clip(best.sentence);
}

const CONTACT_HINT = 'Bạn có thể bấm "Liên hệ chủ trọ" để hỏi trực tiếp.';

export function answerListingQuestion(question: string, facts: ListingFacts, now: Date = new Date()): ListingAnswer {
  if (isUnsafeRequest(toWords(question))) {
    return { answer: SAFETY_ANSWER, basis: 'SAFETY', topics: ['SAFETY'], unknownTopics: [], parts: [], suggestContact: false };
  }

  const parts = detectTopics(question).map(({ matcher, hit }) => ({ key: matcher.key, ...matcher.answer(facts, now, hit) }));

  if (parts.length > 0) {
    const allUnknown = parts.every((part) => !part.known);
    const anyUnknown = parts.some((part) => !part.known);
    const answer = parts.map((part) => part.text).join(' ');
    return {
      answer: anyUnknown ? `${answer} ${CONTACT_HINT}` : answer,
      basis: allUnknown ? 'NOT_STATED' : 'LISTING_DATA',
      topics: parts.map((part) => part.key),
      unknownTopics: parts.filter((part) => !part.known).map((part) => part.key),
      parts,
      suggestContact: anyUnknown,
    };
  }

  const quote = quoteFromDescription(question, facts.description);
  if (quote) {
    return {
      answer: `Mô tả của tin có ghi: "${quote}". Đây là nguyên văn lời của người đăng; nếu cần rõ hơn bạn hãy hỏi chủ trọ.`,
      basis: 'DESCRIPTION',
      topics: ['DESCRIPTION'],
      unknownTopics: [],
      parts: [],
      suggestContact: true,
    };
  }

  return {
    answer: `Tin đăng không có thông tin về điều bạn hỏi. ${CONTACT_HINT}`,
    basis: 'NOT_STATED',
    topics: [],
    unknownTopics: [detectExtraTopic(question)],
    parts: [],
    suggestContact: true,
  };
}
