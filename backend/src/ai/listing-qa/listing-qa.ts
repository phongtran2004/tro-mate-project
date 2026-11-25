import { RentalType, RoomType } from '@prisma/client';
import { suggestFromText } from '../amenity/amenity-suggester';
import { findAccentedPhrase, formatVnd, hasAnyPhrase, tokenize, toWords } from '../copilot/text';
import { AMENITY_GROUPS, POLICIES, ROOM_TYPE_LABEL } from '../copilot/vocabulary';
import { detectExtraTopic } from './question-topics';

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

interface Topic {
  key: string;
  phrases: string[];
  answer: (facts: ListingFacts, now: Date) => { text: string; known: boolean };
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
      if (!hasValue(facts.deposit)) return { text: 'Tin đăng không ghi mức tiền cọc.', known: false };
      const months = facts.rentalPrice > 0 ? facts.deposit / facts.rentalPrice : 0;
      const ratio = months > 0 && Number.isInteger(months) ? ` (bằng ${months} tháng tiền thuê)` : '';
      return { text: `Tiền cọc ghi trong tin là ${money(facts.deposit)}${ratio}.`, known: true };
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
    phrases: ['gia thue', 'gia phong', 'gia bao nhieu', 'bao nhieu tien', 'bao nhieu mot thang', 'bao nhieu 1 thang', 'tien thue', 'tien phong', 'gia'],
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
    phrases: ['khi nao', 'bao gio', 'ngay nao', 'don vao', 'vao o', 'chuyen vao', 'con phong', 'con trong', 'co san'],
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
    phrases: ['dia chi', 'o dau', 'cho nao', 'duong nao', 'khu nao', 'vi tri'],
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

/** Hỏi xin tài khoản hoặc chuyển tiền trước: không trả lời nội dung, chỉ cảnh báo. */
const UNSAFE_PHRASES = ['so tai khoan', 'stk', 'chuyen khoan truoc', 'chuyen coc', 'coc truoc', 'chuyen tien truoc', 'giu cho', 'dat coc online'];

const SAFETY_ANSWER =
  'Trọ Mate không cung cấp số tài khoản và không nhận tiền cọc thay chủ trọ. Bạn nên đi xem phòng trực tiếp, kiểm tra giấy tờ của người cho thuê và chỉ đặt cọc khi có hợp đồng hoặc biên nhận. Nếu bị yêu cầu chuyển tiền trước khi xem phòng, hãy dùng nút báo cáo tin đăng.';

/** Từ quá chung, không dùng để tìm câu liên quan trong mô tả. */
const STOP_WORDS = new Set([
  'co', 'khong', 'ko', 'k', 'la', 'va', 'o', 'cho', 'minh', 'toi', 'em', 'anh', 'chi', 'ban', 'phong', 'nay', 'do', 'duoc', 'bao',
  'nhieu', 'may', 'gi', 'nao', 'the', 'a', 'ha', 'nhi', 'vay', 'thi', 'ma', 'hay', 'voi', 'cua', 'trong', 'ngoai', 'can', 'muon',
  'hoi', 'xin', 'biet', 've', 'tro', 'nha', 'chu', 'thue', 'di', 'den', 'tu', 'mot', 'cac', 'nhung', 'roi', 'chua', 'day', 'kia',
]);

function amenityAnswers(question: string, facts: ListingFacts): { text: string; known: boolean; key: string }[] {
  const tokens = tokenize(question);
  const used = new Set<number>();
  const answers: { text: string; known: boolean; key: string }[] = [];
  for (const group of AMENITY_GROUPS) {
    const phrase = [...group.phrases].sort((a, b) => b.length - a.length).find((item) => {
      const at = findAccentedPhrase(tokens, item, used);
      if (at < 0) return false;
      for (let i = at; i < at + tokenize(item).length; i += 1) used.add(i);
      return true;
    });
    if (!phrase) continue;
    const ticked = group.dbNames.filter((name) => facts.amenityNames.includes(name));
    if (ticked.length > 0) {
      answers.push({ key: `AMENITY:${group.key}`, known: true, text: `Có: tin đăng liệt kê "${ticked.join('", "')}" trong phần tiện ích.` });
      continue;
    }
    const mentioned = suggestFromText(facts.description, group.dbNames).length > 0;
    answers.push(
      mentioned
        ? { key: `AMENITY:${group.key}`, known: true, text: `Phần tiện ích của tin không đánh dấu ${group.label}, nhưng mô tả có nhắc tới. Bạn nên hỏi lại chủ trọ cho chắc.` }
        : { key: `AMENITY:${group.key}`, known: false, text: `Tin đăng không liệt kê ${group.label} trong phần tiện ích và mô tả cũng không nhắc tới.` },
    );
  }
  return answers;
}

function policyAnswers(question: string, facts: ListingFacts): { text: string; known: boolean; key: string }[] {
  const tokens = tokenize(question);
  const text = toWords(`${facts.title} ${facts.description}`);
  const answers: { text: string; known: boolean; key: string }[] = [];
  for (const policy of POLICIES) {
    if (!policy.queryPhrases.some((phrase) => findAccentedPhrase(tokens, phrase) >= 0)) continue;
    const key = `POLICY:${policy.key}`;
    if (hasAnyPhrase(text, policy.negative)) answers.push({ key, known: true, text: `Theo mô tả của tin thì phòng không đáp ứng điều kiện "${policy.label}".` });
    else if (hasAnyPhrase(text, policy.positive)) answers.push({ key, known: true, text: `Có: mô tả của tin có ghi "${policy.label}".` });
    else answers.push({ key, known: false, text: `Tin đăng không ghi rõ về việc "${policy.label}".` });
  }
  return answers;
}

/** Câu trong mô tả có chung nhiều từ khóa nhất với câu hỏi (ít nhất hai từ, hoặc một từ dài). */
function quoteFromDescription(question: string, description: string): string | undefined {
  const keywords = new Set(toWords(question).split(' ').filter((word) => word.length > 1 && !STOP_WORDS.has(word)));
  if (keywords.size === 0) return undefined;
  let best: { sentence: string; score: number } | undefined;
  for (const raw of description.split(/[\n.!?;•]+|\s[-–]\s/)) {
    const sentence = raw.replace(/^[\s\-–*+•✓✔️]+/, '').trim();
    if (sentence.length < 8) continue;
    const words = new Set(toWords(sentence).split(' '));
    let score = 0;
    for (const keyword of keywords) if (words.has(keyword)) score += 1;
    if (score > (best?.score ?? 0)) best = { sentence, score };
  }
  const needed = keywords.size === 1 ? 1 : 2;
  if (!best || best.score < needed) return undefined;
  return best.sentence.length > 240 ? `${best.sentence.slice(0, 237)}...` : best.sentence;
}

const CONTACT_HINT = 'Bạn có thể bấm "Liên hệ chủ trọ" để hỏi trực tiếp.';

export function answerListingQuestion(question: string, facts: ListingFacts, now: Date = new Date()): ListingAnswer {
  const words = toWords(question);

  if (hasAnyPhrase(words, UNSAFE_PHRASES)) {
    return { answer: SAFETY_ANSWER, basis: 'SAFETY', topics: ['SAFETY'], unknownTopics: [], parts: [], suggestContact: false };
  }

  const parts: { key: string; text: string; known: boolean }[] = [...amenityAnswers(question, facts), ...policyAnswers(question, facts)];

  // Từ đã thuộc về một tiện ích ("bình NƯỚC nóng", "INTERNET") thì không kích hoạt chủ đề chung nữa
  const amenityWords = new Set(
    parts.length ? AMENITY_GROUPS.flatMap((group) => group.phrases).filter((phrase) => hasAnyPhrase(words, [toWords(phrase)])).flatMap((phrase) => toWords(phrase).split(' ')) : [],
  );
  for (const topic of TOPICS) {
    const hit = topic.phrases.find((phrase) => hasAnyPhrase(words, [phrase]));
    if (!hit) continue;
    if (hit.split(' ').every((word) => amenityWords.has(word))) continue;
    // "giá" chung chung không được lấn chủ đề cụ thể hơn đã khớp (giá điện, tiền cọc)
    if (topic.key === 'PRICE' && hit === 'gia' && parts.some((part) => part.key === 'UTILITIES' || part.key === 'DEPOSIT')) continue;
    parts.push({ key: topic.key, ...topic.answer(facts, now) });
  }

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
