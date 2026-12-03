import { hasAnyPhrase, toWords } from '../copilot/text';
import { AMENITY_GROUPS, POLICIES } from '../copilot/vocabulary';

/**
 * Chủ đề của một câu hỏi về tin đăng. Chủ đề là "khóa" để dùng lại câu trả lời của chủ trọ: hai người hỏi
 * "mấy giờ đóng cổng" và "có giới nghiêm không" cùng thuộc một chủ đề, nên chủ trọ chỉ phải trả lời một lần.
 *
 * Xếp chủ đề bằng luật có chủ ý: nếu xếp sai, người hỏi sẽ nhận câu trả lời của một câu hỏi khác, tệ hơn
 * nhiều so với việc không xếp được. Câu không khớp chủ đề nào thuộc OTHER và không bao giờ được dùng lại.
 */

export const OTHER_TOPIC = 'OTHER';

export interface ExtraTopic {
  key: string;
  label: string;
  phrases: string[];
}

/**
 * Những điều người thuê hay hỏi mà biểu mẫu đăng tin không có ô để khai. Cụm từ viết không dấu.
 * Tránh cụm quá ngắn dễ trùng câu hỏi khác (vd. "có con" trùng "có còn phòng").
 */
export const EXTRA_TOPICS: readonly ExtraTopic[] = [
  // Cùng chủ đề với điều kiện "giờ giấc tự do" của tin, để hai cách hỏi dùng chung một câu trả lời
  { key: 'POLICY:FREE_HOURS', label: 'giờ giấc ra vào', phrases: ['gio giac', 'dong cong', 'may gio dong cong', 'gio dong cong', 'gioi nghiem', 'mo cong', 've khuya', 've tre', 'khoa cong', 'may gio dong cua', 'gio dong cua'] },
  { key: 'GUESTS', label: 'bạn bè, người thân đến chơi hoặc ở lại', phrases: ['ban be', 'nguoi than', 'dan ban', 'khach den choi', 'ban den choi', 'o lai qua dem', 'ngu lai', 'nguoi yeu', 'ban trai', 'ban gai'] },
  { key: 'COOKING', label: 'nấu ăn trong phòng', phrases: ['nau an', 'nau nuong', 'dun nau', 'bep ga', 'bep tu', 'nau com'] },
  { key: 'CONTRACT_TERM', label: 'thời hạn hợp đồng', phrases: ['hop dong', 'thue ngan han', 'thue toi thieu', 'toi thieu may thang', 'thue may thang', 'thue 1 thang', 'thue 3 thang', 'thue 6 thang', 'ky bao lau'] },
  { key: 'PAYMENT', label: 'cách và ngày đóng tiền phòng', phrases: ['dong tien', 'dong tien phong', 'dong tien nha', 'ngay dong tien', 'han dong tien', 'tra tien', 'tra tien phong', 'dong tien ngay nao', 'thanh toan', 'chuyen khoan', 'chuyen khoan duoc khong', 'tien mat'] },
  { key: 'GENDER', label: 'đối tượng nhận thuê (nam, nữ)', phrases: ['nam hay nu', 'chi nhan nu', 'chi nhan nam', 'nam o duoc', 'nu o duoc', 'nam nu', 'nhan nam', 'nhan nu', 'cap doi', 'vo chong'] },
  { key: 'CHILDREN', label: 'gia đình có trẻ nhỏ', phrases: ['tre nho', 'tre em', 'con nho', 'em be', 'co con nho'] },
  { key: 'NOISE', label: 'mức độ yên tĩnh', phrases: ['yen tinh', 'on ao', 'on khong', 'co on', 'tieng on'] },
  { key: 'FLOOD', label: 'tình trạng ngập nước', phrases: ['ngap', 'ngap nuoc', 'ngap lut', 'ngap khong', 'mua co ngap', 'mua mua'] },
  { key: 'PRICE_NEGOTIATION', label: 'thương lượng giá', phrases: ['bot', 'bot gia', 'bot chut', 'giam gia', 'giam chut', 'thuong luong', 'fix gia', 'tra gia', 'mac ca', 'bot duoc khong', 'giam duoc khong'] },
];

const BUILT_IN_LABELS: Record<string, string> = {
  DEPOSIT: 'tiền cọc',
  UTILITIES: 'giá điện, nước, internet',
  AREA: 'diện tích',
  OCCUPANTS: 'số người ở tối đa',
  AVAILABLE: 'ngày có thể vào ở',
  ADDRESS: 'địa chỉ',
  ROOM_TYPE: 'loại phòng',
};

/** Chủ đề của câu hỏi tự do, khi không trường dữ liệu, tiện ích hay điều kiện nào của tin khớp. */
export function detectExtraTopic(question: string): string {
  const words = toWords(question);
  return EXTRA_TOPICS.find((topic) => hasAnyPhrase(words, topic.phrases))?.key ?? OTHER_TOPIC;
}

/** Tên chủ đề để hiển thị cho chủ trọ và người thuê. */
export function topicLabel(key: string): string {
  if (key.startsWith('AMENITY:')) return AMENITY_GROUPS.find((group) => group.key === key.slice(8))?.label ?? 'tiện ích';
  if (key.startsWith('POLICY:')) return POLICIES.find((policy) => policy.key === key.slice(7))?.label ?? 'điều kiện thuê';
  return BUILT_IN_LABELS[key] ?? EXTRA_TOPICS.find((topic) => topic.key === key)?.label ?? 'câu hỏi khác';
}

/** Chủ đề hợp lệ mà chủ trọ có thể trả lời (chặn giá trị tùy ý gửi lên từ trình duyệt). */
export function isKnownTopic(key: string): boolean {
  if (key === OTHER_TOPIC) return true;
  if (key.startsWith('AMENITY:')) return AMENITY_GROUPS.some((group) => group.key === key.slice(8));
  if (key.startsWith('POLICY:')) return POLICIES.some((policy) => policy.key === key.slice(7));
  return key in BUILT_IN_LABELS || EXTRA_TOPICS.some((topic) => topic.key === key);
}
