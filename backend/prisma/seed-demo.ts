/**
 * LỚP KỊCH BẢN DEMO — chạy sau `prisma db seed`, chạy lại bao nhiêu lần cũng được.
 *
 *   npm run seed:demo
 *
 * Bộ seed gốc tạo tài khoản, dãy trọ, phòng và tin đăng. Script này phủ lên đó dữ liệu cho các nghiệp vụ
 * có yếu tố thời gian và hành vi: hạn tin, gói VIP, kiểm duyệt, hành vi tìm phòng, khách liên hệ, lịch hẹn,
 * khiếu nại, hỏi còn phòng, hỏi đáp với chủ trọ, thông báo.
 *
 * Nguyên tắc:
 *   1. Mọi mốc thời gian tính TƯƠNG ĐỐI theo lúc chạy. Chạy lại sát ngày demo thì lịch hẹn vẫn ở "ngày mai",
 *      tin vẫn "mới đăng hôm qua".
 *   2. Chạy lại cho cùng một bức tranh: dùng bộ sinh số giả ngẫu nhiên có hạt giống cố định.
 *   3. Dữ liệu nhất quán với nhau: người có lịch hẹn thì đã xem tin đó; lượt xem của tin bằng đúng số dòng
 *      hành vi; người được báo "tin mới phù hợp" thật sự hay xem khu vực đó.
 *   4. Nội dung thông báo lấy từ chính các hàm của hệ thống, để dữ liệu mẫu không lệch với sản phẩm thật.
 *
 * Script XÓA rồi tạo lại các bảng giao dịch (khách liên hệ, lịch hẹn, hành vi, tìm kiếm, tin đã lưu, khiếu
 * nại, thông báo, hỏi đáp, lịch sử kiểm duyệt, lịch sử đẩy tin). Về tiền: chỉ xóa và tạo lại những dòng do
 * chính script này tạo (giao dịch có mã DEMO-, gói và hội viên có khóa chính bắt đầu bằng DEMO_ID_PREFIX);
 * giao dịch thật, số dư ví, dãy trọ và phòng giữ nguyên.
 */
import { randomUUID } from 'crypto';
import { ListingStatus, Prisma, PrismaClient } from '@prisma/client';
import { describeViewingTime, addDays, toInstant, vietnamDay } from '../src/ai/copilot/viewing-time';
import { topicLabel } from '../src/ai/listing-qa/question-topics';
import { formatRent } from '../src/discovery/match-alert/match-alert';
import { expiredNote, expiryNotices, reminderNotices } from '../src/engagement/leads/appointment-automation';
import { askNotice, availabilityConfig, hiddenNotice } from '../src/listings/availability/availability-check';
import { composeDescription, composeTitle } from './listing-copy';

const prisma = new PrismaClient();
const NOW = new Date();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const LANDLORD_PHONE = '0912345678';
const RENTER_PHONE = '0923456789';

// ---------------------------------------------------------------- tiện ích

/** Bộ sinh số giả ngẫu nhiên có hạt giống: mỗi lần chạy cho cùng một dãy số. */
function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = createRandom(20261223);
const between = (min: number, max: number) => min + random() * (max - min);
const intBetween = (min: number, max: number) => Math.floor(between(min, max + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
const chance = (probability: number) => random() < probability;
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const ahead = (ms: number) => new Date(NOW.getTime() + ms);
const shuffled = <T>(items: readonly T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** Khóa chính cố định cho gói, hội viên, voucher, giao dịch do script này tạo: lần chạy sau nhận ra và xóa đúng chúng. */
const DEMO_ID_PREFIX = 'de300000-0000-4000-8000-';
const DEMO_REF_PREFIX = 'DEMO-';
let demoSequence = 0;
const demoId = () => `${DEMO_ID_PREFIX}${(demoSequence += 1).toString(16).padStart(12, '0')}`;

/** Băm ổn định theo chuỗi, dùng để chọn tập con không đổi qua các lần chạy. */
function stableHash(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
  return hash;
}

/** Một thời điểm theo giờ Việt Nam: `dayOffset` ngày kể từ hôm nay, lúc `hour`:`minute`. */
function vnTime(dayOffset: number, hour: number, minute = 0): Date {
  return toInstant(addDays(vietnamDay(NOW), dayOffset), { hour, minute });
}

function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

async function inChunks<T>(items: T[], size: number, run: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += size) await run(items.slice(i, i + size));
}

function assertSafeTarget() {
  const url = process.env.DATABASE_URL ?? '';
  const local = /@(localhost|127\.0\.0\.1|host\.docker\.internal)[:/]/.test(url);
  if (process.env.NODE_ENV === 'production' || (!local && process.env.ALLOW_REMOTE_DEMO_SEED !== 'true')) {
    throw new Error('seed-demo xóa dữ liệu giao dịch và chỉ chạy trên cơ sở dữ liệu cục bộ. Đặt ALLOW_REMOTE_DEMO_SEED=true nếu thật sự muốn chạy ở nơi khác.');
  }
}

// ---------------------------------------------------------------- nội dung mẫu

const REJECTION_REASONS = [
  'Ảnh đăng kèm không phải ảnh của phòng cho thuê.',
  'Giá thuê thấp bất thường so với khu vực và mô tả không nêu lý do.',
  'Mô tả quá ngắn, không đủ thông tin về phòng (diện tích, tiện ích, chi phí).',
  'Nội dung có yêu cầu chuyển tiền cọc trước khi xem phòng.',
  'Tiêu đề chứa thông tin liên hệ và từ ngữ quảng cáo không liên quan tới phòng.',
];

const PENDING_FLAGS: Array<{ flags: string[]; summary: string }> = [
  { flags: ['DUPLICATE_SUSPECTED', 'REPOSTED_CONTENT'], summary: 'Nội dung gần như trùng một tin đang hiển thị của cùng người đăng, cùng giá và cùng địa điểm.' },
  { flags: ['DUPLICATE_SUSPECTED', 'COPIED_CONTENT'], summary: 'Mô tả giống tới 80% một tin của người đăng khác ở cùng khu vực.' },
  { flags: ['PRICE_ANOMALY_TOO_LOW'], summary: 'Giá thuê thấp hơn nhiều so với các phòng tương tự trong khu vực, cần người xem lại.' },
  { flags: ['CONTENT_TOO_SHORT'], summary: 'Mô tả quá ngắn để đánh giá, chuyển cho quản trị viên.' },
  { flags: [], summary: 'Hệ thống kiểm duyệt tự động chưa phản hồi nên tin được chuyển cho quản trị viên duyệt thủ công.' },
];

const VERIFICATION_NOTES = [
  'Đã gửi ảnh sổ hồng và CCCD của chủ nhà, phòng đúng địa chỉ trong tin.',
  'Gửi hợp đồng thuê nguyên căn với chủ nhà và ảnh chụp phòng có ghi ngày.',
  'Bổ sung ảnh mặt tiền dãy trọ và hóa đơn điện đứng tên chủ trọ.',
];
const VERIFICATION_REJECTIONS = [
  'Ảnh giấy tờ bị mờ, không đọc được tên chủ sở hữu.',
  'Tên trên giấy tờ không khớp với tên người đăng tin và chưa có giấy ủy quyền.',
  'Địa chỉ trên hóa đơn điện khác địa chỉ của dãy trọ trong tin.',
];

const LEAD_NOTES = [
  'Sinh viên năm 3, muốn vào ở đầu tháng sau.',
  'Hai bạn nữ đi làm văn phòng, cần phòng yên tĩnh.',
  'Hỏi có bớt giá nếu ký hợp đồng 12 tháng không.',
  'Muốn xem phòng vào cuối tuần.',
  'Cần chỗ để xe máy và giờ giấc tự do.',
  'Đang ở trọ gần đó, muốn chuyển sang phòng rộng hơn.',
  'Hỏi về tiền điện nước hằng tháng.',
];

const REPORTS: Array<{ reason: string; description: string; status: 'PENDING' | 'RESOLVED' | 'REJECTED'; note?: string; group?: string }> = [
  { reason: 'FAKE_LISTING', description: 'Người đăng yêu cầu chuyển khoản 2 triệu tiền cọc giữ chỗ trước khi cho xem phòng, sau đó không nghe máy.', status: 'PENDING', group: 'fraud' },
  { reason: 'FAKE_LISTING', description: 'Mình đã chuyển cọc 1 triệu rồi bị chặn Zalo, đến địa chỉ thì chủ nhà nói không hề đăng tin cho thuê.', status: 'PENDING', group: 'fraud' },
  { reason: 'FAKE_PHOTOS', description: 'Ảnh trong tin là ảnh lấy trên mạng, phòng thật cũ và nhỏ hơn rất nhiều. Bạn mình cũng bị đòi cọc trước.', status: 'PENDING', group: 'fraud' },
  { reason: 'ALREADY_RENTED', description: 'Gọi hỏi thì chủ trọ báo phòng đã cho thuê từ tuần trước nhưng tin vẫn hiển thị.', status: 'PENDING', group: 'landlord' },
  { reason: 'WRONG_INFO', description: 'Tin ghi giá 2,8 triệu nhưng tới nơi chủ trọ báo 3,5 triệu, chưa tính phí dịch vụ.', status: 'PENDING' },
  { reason: 'WRONG_INFO', description: 'Tin ghi có máy lạnh nhưng phòng chỉ có quạt trần.', status: 'PENDING' },
  { reason: 'WRONG_ADDRESS', description: 'Địa chỉ trong tin là mặt tiền nhưng phòng thật nằm trong hẻm cách đó gần 1 km.', status: 'PENDING' },
  { reason: 'MAP_ERROR', description: 'Vị trí ghim trên bản đồ nằm giữa sông, không đúng với địa chỉ ghi trong tin.', status: 'PENDING' },
  { reason: 'UNREACHABLE', description: 'Gọi 5 lần trong 3 ngày đều thuê bao, nhắn Zalo không trả lời.', status: 'PENDING' },
  { reason: 'DUPLICATED', description: 'Tin này trùng với hai tin khác của cùng người đăng, cùng ảnh cùng mô tả.', status: 'PENDING' },
  { reason: 'FAKE_PHOTOS', description: 'Ảnh có logo của một trang rao vặt khác, không phải ảnh do chủ trọ chụp.', status: 'PENDING' },
  { reason: 'OTHER', description: 'Chủ trọ nói năng thiếu tôn trọng khi mình hỏi về hợp đồng.', status: 'PENDING' },
  { reason: 'WRONG_INFO', description: 'Diện tích ghi 25 m² nhưng phòng thực tế chỉ khoảng 15 m².', status: 'PENDING' },
  { reason: 'ALREADY_RENTED', description: 'Phòng đã có người ở, chủ trọ dẫn sang xem phòng khác đắt hơn.', status: 'PENDING' },
  { reason: 'FAKE_LISTING', description: 'Số điện thoại trong tin là của môi giới, thu phí dẫn xem phòng 200 nghìn.', status: 'RESOLVED', note: 'Đã xác minh với người báo cáo và ẩn tin. Tài khoản đăng tin được nhắc nhở.' },
  { reason: 'WRONG_INFO', description: 'Giá điện ghi 3.500 đ nhưng chủ trọ thu 4.500 đ.', status: 'RESOLVED', note: 'Chủ trọ đã cập nhật lại giá điện trong tin.' },
  { reason: 'DUPLICATED', description: 'Đăng lặp lại cùng một phòng nhiều lần trong ngày.', status: 'RESOLVED', note: 'Đã gộp, giữ lại một tin.' },
  { reason: 'MAP_ERROR', description: 'Ghim bản đồ sai quận.', status: 'RESOLVED', note: 'Chủ trọ đã ghim lại vị trí.' },
  { reason: 'ALREADY_RENTED', description: 'Phòng đã cho thuê.', status: 'RESOLVED', note: 'Chủ trọ xác nhận và đã ẩn tin.' },
  { reason: 'UNREACHABLE', description: 'Không liên lạc được với chủ trọ.', status: 'RESOLVED', note: 'Chủ trọ đổi số, đã cập nhật số mới.' },
  { reason: 'OTHER', description: 'Mình không thích màu sơn của phòng.', status: 'REJECTED', note: 'Nội dung không thuộc phạm vi vi phạm của tin đăng.' },
  { reason: 'WRONG_INFO', description: 'Tin ghi gần trường nhưng mình thấy hơi xa.', status: 'REJECTED', note: 'Tin ghi khoảng cách 1,2 km, đúng với bản đồ.' },
  { reason: 'FAKE_LISTING', description: 'Nghi tin giả.', status: 'REJECTED', note: 'Tin đã được xác thực chính chủ, người báo cáo không cung cấp thêm căn cứ.' },
  { reason: 'DUPLICATED', description: 'Trùng tin.', status: 'REJECTED', note: 'Hai tin là hai phòng khác nhau trong cùng dãy trọ.' },
];

/** Chủ đề hỏi đáp: vài cách hỏi của người thuê và vài cách trả lời của chủ trọ. */
const QA_BANK: Array<{ topic: string; questions: string[]; answers: string[]; propertyWide?: boolean }> = [
  { topic: 'POLICY:PET', questions: ['Phòng có cho nuôi mèo không ạ?', 'Nuôi chó nhỏ được không chủ trọ?', 'Ở đây có được nuôi thú cưng không?'], answers: ['Phòng cho nuôi mèo, không nhận chó lớn.', 'Không nhận thú cưng vì phòng dùng chung hành lang.', 'Được nuôi thú cưng nhỏ, giữ vệ sinh chung là được.'] },
  { topic: 'POLICY:FREE_HOURS', questions: ['Mấy giờ đóng cổng vậy ạ?', 'Có giới nghiêm không anh chị?', 'Về khuya có được không?'], answers: ['Cổng dùng khóa vân tay, ra vào tự do 24/7.', 'Cổng đóng lúc 23 giờ, về trễ thì nhắn trước cho chủ trọ.', 'Giờ giấc tự do, mỗi phòng có chìa khóa cổng riêng.'], propertyWide: true },
  { topic: 'GUESTS', questions: ['Bạn bè đến chơi và ngủ lại được không?', 'Người thân lên thăm ở lại vài hôm được không ạ?'], answers: ['Bạn bè đến chơi thoải mái, ngủ lại thì báo trước với chủ trọ.', 'Người thân ở lại tối đa 3 đêm, không thu thêm phí.'], propertyWide: true },
  { topic: 'AMENITY:PARKING', questions: ['Có chỗ để xe máy không ạ?', 'Để xe có mất phí không?'], answers: ['Có nhà xe tầng trệt, miễn phí một xe mỗi người.', 'Để xe trong sân có mái che và camera, phí 100 nghìn một tháng.'], propertyWide: true },
  { topic: 'CONTRACT_TERM', questions: ['Thuê tối thiểu mấy tháng ạ?', 'Ký hợp đồng 3 tháng được không?'], answers: ['Hợp đồng tối thiểu 6 tháng, cọc một tháng.', 'Thuê ngắn hạn 3 tháng được, giá cộng thêm 200 nghìn mỗi tháng.'] },
  { topic: 'COOKING', questions: ['Phòng có được nấu ăn không?', 'Dùng bếp ga mini trong phòng được không ạ?'], answers: ['Được nấu ăn bằng bếp từ, không dùng bếp ga trong phòng.', 'Có bếp chung ở tầng trệt, trong phòng chỉ dùng ấm siêu tốc.'] },
  { topic: 'PAYMENT', questions: ['Đóng tiền phòng ngày nào hằng tháng ạ?', 'Chuyển khoản tiền phòng được không?'], answers: ['Thu tiền từ ngày 1 đến ngày 5 hằng tháng, nhận chuyển khoản hoặc tiền mặt.', 'Đóng tiền vào ngày ký hợp đồng mỗi tháng.'] },
  { topic: 'NOISE', questions: ['Khu này có ồn không ạ?', 'Phòng có yên tĩnh để học bài không?'], answers: ['Phòng nằm trong hẻm cụt nên khá yên tĩnh, tối không có xe qua lại.', 'Gần đường lớn nên ban ngày hơi ồn, cửa sổ hai lớp kính.'] },
  { topic: 'GENDER', questions: ['Nam ở được không ạ?', 'Phòng nhận cặp đôi không chủ trọ?'], answers: ['Nhận cả nam và nữ.', 'Ưu tiên nữ hoặc cặp vợ chồng.'] },
];

/** Mô tả của tin đã nói về chủ đề này hay chưa. Tin đã nói thì không ai phải hỏi, và chủ trọ không trả lời khác đi. */
const TOPIC_IN_DESCRIPTION: Record<string, RegExp> = {
  'POLICY:PET': /thú cưng|nuôi chó|nuôi mèo/i,
  'POLICY:FREE_HOURS': /giờ giấc|cổng đóng/i,
  GUESTS: /bạn bè/i,
  CONTRACT_TERM: /hợp đồng/i,
  COOKING: /nấu ăn/i,
};
function canDiscuss(listing: { title: string; description: string }, topic: string): boolean {
  const text = `${listing.title} ${listing.description}`;
  // Câu trả lời về chỗ để xe chỉ hợp lý ở phòng thật sự có chỗ để xe
  if (topic === 'AMENITY:PARKING') return /chỗ để xe/i.test(text);
  const covered = TOPIC_IN_DESCRIPTION[topic];
  return !covered || !covered.test(text);
}

const FREE_QUESTIONS: Array<{ question: string; answer: string }> = [
  { question: 'Cửa sổ phòng hướng nào ạ?', answer: 'Cửa sổ hướng đông nam, buổi sáng có nắng.' },
  { question: 'Chủ nhà có ở chung trong dãy không?', answer: 'Chủ nhà ở căn riêng cách đó hai nhà, có việc cứ nhắn Zalo.' },
  { question: 'Sóng điện thoại trong phòng có ổn không?', answer: 'Sóng các nhà mạng đều ổn, wifi mỗi tầng một bộ phát.' },
  { question: 'Gần đây có chỗ giặt sấy không ạ?', answer: 'Đầu hẻm có tiệm giặt sấy, đi bộ khoảng 2 phút.' },
];

// ---------------------------------------------------------------- các bước

interface ListingRow {
  id: string;
  title: string;
  description: string;
  status: ListingStatus;
  posterId: string;
  rentalPrice: number;
  isVerified: boolean;
  propertyId: string;
  province: string;
  district: string;
  latitude: number;
  longitude: number;
}

async function loadListings(): Promise<ListingRow[]> {
  const rows = await prisma.listing.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true, title: true, description: true, status: true, posterId: true, rentalPrice: true, isVerified: true,
      room: { select: { propertyId: true, property: { select: { province: true, district: true, latitude: true, longitude: true } } } },
    },
  });
  return rows.map((row) => ({
    id: row.id, title: row.title, description: row.description, status: row.status, posterId: row.posterId,
    rentalPrice: Number(row.rentalPrice), isVerified: row.isVerified, propertyId: row.room.propertyId,
    province: row.room.property.province, district: row.room.property.district,
    latitude: row.room.property.latitude, longitude: row.room.property.longitude,
  }));
}

/**
 * Hoàn nguyên những thay đổi trạng thái tin mà lần chạy trước của chính script này tạo ra, để chạy lại
 * không cộng dồn (nếu không, mỗi lần chạy sẽ ẩn thêm vài tin và từ chối thêm vài tin).
 */
async function restoreBaseline() {
  const [unhidden, unrejected] = await prisma.$transaction([
    // Tin bị tạm ẩn vì "chưa trả lời câu hỏi còn phòng" là tin đang hiển thị trong bộ seed gốc
    prisma.listing.updateMany({
      where: { status: ListingStatus.HIDDEN, availabilityAskedAt: { not: null }, rejectionReason: null },
      data: { status: ListingStatus.PUBLISHED, availabilityAskedAt: null },
    }),
    // Bộ seed gốc không có tin bị từ chối; tin bị từ chối mang cờ REJECTED là do script này tạo
    prisma.listing.updateMany({
      where: { status: ListingStatus.REJECTED, aiFlags: { has: 'REJECTED' } },
      data: { status: ListingStatus.PENDING, rejectionReason: null, aiFlags: [] },
    }),
  ]);
  return { unhidden: unhidden.count, unrejected: unrejected.count };
}

/** Dấu nhận biết bài viết do bộ soạn cũ sinh ra (ghép cụm quảng cáo ngẫu nhiên, không khớp dữ liệu phòng). */
const LEGACY_COPY_MARK = '📍 VỊ TRÍ:';

/**
 * Viết lại tiêu đề và mô tả của các tin mẫu cũ cho khớp với dữ liệu của phòng. Chỉ đụng tới tin còn mang
 * khuôn cũ, nên tin do người dùng tự đăng không bị ảnh hưởng và chạy lại không làm gì thêm.
 */
async function refreshListingCopy(): Promise<number> {
  const legacy = await prisma.listing.findMany({
    where: { description: { contains: LEGACY_COPY_MARK } },
    select: {
      id: true, description: true, rentalPrice: true, deposit: true, electricityPrice: true, waterPrice: true, internetPrice: true,
      room: {
        select: {
          id: true, roomType: true, rentalType: true, area: true, floor: true, maxOccupants: true,
          amenities: { select: { name: true } },
          property: { select: { address: true, ward: true, district: true, province: true } },
        },
      },
    },
  });
  const updates = legacy.map((listing) => {
    const facts = {
      seedKey: listing.room.id,
      roomType: listing.room.roomType,
      rentalType: listing.room.rentalType,
      area: listing.room.area,
      floor: listing.room.floor,
      maxOccupants: listing.room.maxOccupants,
      rentalPrice: Number(listing.rentalPrice),
      deposit: Number(listing.deposit),
      electricityPrice: listing.electricityPrice == null ? null : Number(listing.electricityPrice),
      waterPrice: listing.waterPrice == null ? null : Number(listing.waterPrice),
      internetPrice: listing.internetPrice == null ? null : Number(listing.internetPrice),
      amenityNames: listing.room.amenities.map((amenity) => amenity.name),
      address: listing.room.property.address,
      ward: listing.room.property.ward,
      district: listing.room.property.district,
      province: listing.room.property.province,
      // Địa danh trong khu vực mà bài viết cũ đã nêu (bỏ con số khoảng cách vì đó là số ngẫu nhiên)
      landmark: /cách (.+?) chỉ khoảng/.exec(listing.description)?.[1],
    };
    return prisma.listing.update({ where: { id: listing.id }, data: { title: composeTitle(facts), description: composeDescription(facts) } });
  });
  await inChunks(updates, 50, (chunk) => prisma.$transaction(chunk));
  return updates.length;
}

async function resetTransactionalData() {
  // Lịch hẹn bị xóa theo khách liên hệ; tiêu chí tìm kiếm bị xóa theo lượt tìm
  await prisma.$transaction([
    prisma.lead.deleteMany(),
    prisma.listingInteraction.deleteMany(),
    prisma.searchQuery.deleteMany(),
    prisma.favorite.deleteMany(),
    prisma.report.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.listingQuestion.deleteMany(),
    prisma.listingFaq.deleteMany(),
    prisma.listingModerationHistory.deleteMany(),
    prisma.listingBoostHistory.deleteMany(),
    prisma.recommendation.deleteMany(),
  ]);
}

/** Hạn tin, gói VIP, xác thực: tin đang hiển thị trải đều trong 25 ngày qua, tin hết hạn nằm trong quá khứ. */
async function refreshListingTimeline(listings: ListingRow[], landlordId: string) {
  const priority: Record<string, number> = { NORMAL: 0, VIP_SILVER: 1, VIP_GOLD: 2, VIP_DIAMOND: 3 };
  const updates: Prisma.PrismaPromise<unknown>[] = [];
  const published = listings.filter((item) => item.status === ListingStatus.PUBLISHED);
  const landlordTiers = ['VIP_DIAMOND', 'VIP_GOLD', 'VIP_GOLD', 'VIP_SILVER', 'VIP_SILVER', 'VIP_SILVER'];
  let landlordIndex = 0;
  const fresh: string[] = [];

  for (const listing of published) {
    // 15% là tin mới trong 2 ngày, 6% sắp hết hạn, còn lại trải trong 3-25 ngày
    const roll = random();
    const ageMs = roll < 0.15 ? between(2 * HOUR, 2 * DAY) : roll < 0.21 ? between(27 * DAY, 29 * DAY) : between(3 * DAY, 25 * DAY);
    const publishedAt = ago(ageMs);
    if (ageMs < 2 * DAY) fresh.push(listing.id);

    let tier = 'NORMAL';
    if (listing.posterId === landlordId && landlordIndex < landlordTiers.length) tier = landlordTiers[landlordIndex++];
    else {
      const t = random();
      tier = t < 0.07 ? 'VIP_DIAMOND' : t < 0.18 ? 'VIP_GOLD' : t < 0.33 ? 'VIP_SILVER' : 'NORMAL';
    }
    const verified = chance(tier === 'NORMAL' ? 0.3 : 0.6);
    // Xác thực chưa xong: một phần đang chờ quản trị viên xem hồ sơ, một phần bị trả về kèm lý do
    const verificationRoll = random();
    const verification = verified ? 'VERIFIED' : verificationRoll < 0.07 ? 'PENDING' : verificationRoll < 0.11 ? 'REJECTED' : 'NONE';
    const submittedAt = verification === 'NONE' || verification === 'VERIFIED' ? null : new Date(Math.min(NOW.getTime() - HOUR, publishedAt.getTime() + between(HOUR, 3 * DAY)));
    // Phần lớn phòng dọn vào được ngay; khoảng 1/8 trống từ một ngày trong 6 tuần tới
    const availableFrom = chance(0.12) ? addDays(vietnamDay(NOW), intBetween(7, 45)) : vietnamDay(publishedAt);
    updates.push(
      prisma.listing.update({
        where: { id: listing.id },
        data: {
          createdAt: new Date(publishedAt.getTime() - between(5 * 60 * 1000, 3 * HOUR)),
          publishedAt,
          expiredAt: new Date(publishedAt.getTime() + 30 * DAY),
          lastRepostedAt: null,
          vipTier: tier as any,
          priorityLevel: priority[tier],
          packageExpiredAt: tier === 'NORMAL' ? null : ahead(between(3 * DAY, 20 * DAY)),
          isVerified: verified,
          verifiedAt: verified ? new Date(publishedAt.getTime() + between(HOUR, DAY)) : null,
          verificationStatus: verification as any,
          verificationSubmittedAt: submittedAt,
          verificationNote: submittedAt ? pick(VERIFICATION_NOTES) : null,
          verificationRejectionReason: verification === 'REJECTED' ? pick(VERIFICATION_REJECTIONS) : null,
          availableFrom: new Date(Date.UTC(availableFrom.year, availableFrom.month - 1, availableFrom.day)),
          autoRepostEnabled: chance(0.1),
          boostCount: 0,
          aiTrustScore: intBetween(verified ? 80 : 62, 98),
          aiFlags: [],
          rejectionReason: null,
          spotlightExpiresAt: null,
          // Lần xác nhận còn phòng gần nhất nằm trong 10 ngày qua, nên hệ thống chưa hỏi lại ngay sau khi nạp dữ liệu
          availabilityConfirmedAt: new Date(Math.max(publishedAt.getTime(), ago(between(0, 10 * DAY)).getTime())),
          availabilityAskedAt: null,
          // Tin mẫu không kích hoạt thông báo "tin mới phù hợp" hàng loạt; thông báo mẫu được tạo ở bước sau
          matchAlertSentAt: publishedAt,
        },
      }),
    );
    listing.isVerified = verified;
  }

  for (const listing of listings.filter((item) => item.status === ListingStatus.EXPIRED)) {
    const expiredAt = ago(between(DAY, 40 * DAY));
    updates.push(
      prisma.listing.update({
        where: { id: listing.id },
        data: {
          publishedAt: new Date(expiredAt.getTime() - 30 * DAY),
          createdAt: new Date(expiredAt.getTime() - 30 * DAY - HOUR),
          expiredAt,
          vipTier: 'NORMAL', priorityLevel: 0, packageExpiredAt: null, spotlightExpiresAt: null,
          availabilityAskedAt: null, matchAlertSentAt: expiredAt,
          verificationStatus: listing.isVerified ? 'VERIFIED' : 'NONE',
        },
      }),
    );
  }
  await inChunks(updates, 50, (chunk) => prisma.$transaction(chunk as Prisma.PrismaPromise<unknown>[]));
  return { published, fresh };
}

/** Hàng chờ duyệt có lý do rõ ràng, và một số tin bị từ chối kèm lịch sử kiểm duyệt. */
async function buildModerationQueue(listings: ListingRow[], landlordId: string, adminId: string) {
  const pending = listings.filter((item) => item.status === ListingStatus.PENDING);
  // Tin của chủ trọ demo đứng đầu để chắc chắn tài khoản này có cả tin bị từ chối lẫn tin chờ duyệt
  pending.sort((a, b) => Number(b.posterId === landlordId) - Number(a.posterId === landlordId));
  const history: Prisma.ListingModerationHistoryCreateManyInput[] = [];
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  let rejected = 0;

  for (const [index, listing] of pending.entries()) {
    const createdAt = ago(between(HOUR, 3 * DAY));
    const reject = index === 0 || (index > 1 && rejected < 10 && chance(0.3));
    if (reject) {
      const reason = REJECTION_REASONS[rejected % REJECTION_REASONS.length];
      const byAdmin = chance(0.5);
      rejected += 1;
      await prisma.listing.update({
        where: { id: listing.id },
        data: { status: ListingStatus.REJECTED, rejectionReason: reason, publishedAt: null, createdAt, aiTrustScore: intBetween(20, 48), aiFlags: ['REJECTED'], aiSummary: reason },
      });
      history.push({ listingId: listing.id, moderatorId: byAdmin ? adminId : null, action: byAdmin ? 'REJECT' : 'AUTO_REJECT', oldStatus: ListingStatus.PENDING, newStatus: ListingStatus.REJECTED, reason, aiTrustScore: 35, createdAt: new Date(createdAt.getTime() + 10 * 60 * 1000) });
      notifications.push({ userId: listing.posterId, type: 'LISTING', channel: 'IN_APP', title: 'Tin đăng chưa được duyệt', content: `Tin đăng "${listing.title}" chưa được duyệt. Lý do: ${reason} Bạn có thể sửa tin và gửi duyệt lại.`, referenceId: listing.id, actionUrl: '/quan-ly/tin-dang', createdAt, isRead: chance(0.4) });
      listing.status = ListingStatus.REJECTED;
      continue;
    }
    const flag = index === 1 ? PENDING_FLAGS[0] : pick(PENDING_FLAGS);
    await prisma.listing.update({
      where: { id: listing.id },
      data: { publishedAt: null, createdAt, aiFlags: flag.flags, aiSummary: flag.summary, aiTrustScore: flag.flags.length ? intBetween(50, 68) : null, rejectionReason: null },
    });
    history.push({ listingId: listing.id, moderatorId: null, action: 'AUTO_FLAG', oldStatus: null, newStatus: ListingStatus.PENDING, reason: flag.summary, aiFlags: flag.flags, createdAt });
  }
  await prisma.listingModerationHistory.createMany({ data: history });
  return { notifications, rejected, pending: pending.length - rejected };
}

interface Persona {
  userId: string;
  fullName: string;
  /** Các tin người này quan tâm, gần nhau về địa lý và giá, xếp từ quan tâm nhiều tới ít. */
  interest: ListingRow[];
  recentDays: number;
}

/** Mỗi người tìm phòng quan tâm một khu vực và một tầm giá: đó là điều hệ gợi ý phải nhận ra được. */
function buildPersonas(renters: Array<{ id: string; fullName: string }>, published: ListingRow[], renterId: string): Persona[] {
  const personas: Persona[] = [];
  for (const user of renters) {
    const isDemoRenter = user.id === renterId;
    const anchor = isDemoRenter
      ? published.find((item) => item.district === 'Quận Gò Vấp') ?? published[0]
      : pick(published);
    const nearby = published
      .filter((item) => item.province === anchor.province)
      .map((item) => ({ item, km: distanceKm(anchor, item) }))
      .sort((a, b) => a.km - b.km);
    const inBudget = nearby.filter(({ item }) => Math.abs(item.rentalPrice - anchor.rentalPrice) <= anchor.rentalPrice * 0.4);
    const interest = (inBudget.length >= 6 ? inBudget : nearby).slice(0, isDemoRenter ? 12 : intBetween(6, 10)).map(({ item }) => item);
    personas.push({ userId: user.id, fullName: user.fullName, interest, recentDays: isDemoRenter ? 10 : intBetween(8, 28) });
  }
  return personas;
}

async function buildBehaviour(personas: Persona[], published: ListingRow[]) {
  const interactions: Prisma.ListingInteractionCreateManyInput[] = [];
  const favorites: Prisma.FavoriteCreateManyInput[] = [];
  const searches: Array<{ id: string; data: Prisma.SearchQueryCreateManyInput; criteria: Prisma.SearchCriteriaCreateManyInput }> = [];

  for (const persona of personas) {
    persona.interest.forEach((listing, rank) => {
      const views = rank < 3 ? intBetween(2, 4) : intBetween(1, 2);
      for (let i = 0; i < views; i += 1) {
        const at = ago(between(HOUR, persona.recentDays * DAY));
        interactions.push({ type: 'VIEW', listingId: listing.id, userId: persona.userId, createdAt: at });
        if (chance(rank < 3 ? 0.6 : 0.25)) interactions.push({ type: 'LONG_VIEW', listingId: listing.id, userId: persona.userId, createdAt: new Date(at.getTime() + 60_000) });
      }
      if (chance(0.15)) interactions.push({ type: 'MAP_VIEW', listingId: listing.id, userId: persona.userId, createdAt: ago(between(HOUR, persona.recentDays * DAY)) });
      if (chance(0.05)) interactions.push({ type: 'SHARE', listingId: listing.id, userId: persona.userId, createdAt: ago(between(HOUR, persona.recentDays * DAY)) });
    });
    for (const listing of persona.interest.slice(0, intBetween(2, 4))) {
      const at = ago(between(HOUR, persona.recentDays * DAY));
      favorites.push({ userId: persona.userId, listingId: listing.id, createdAt: at });
      interactions.push({ type: 'SAVE', listingId: listing.id, userId: persona.userId, createdAt: at });
    }
    const anchor = persona.interest[0];
    const budget = Math.ceil((anchor.rentalPrice * 1.15) / 500_000) * 500_000;
    const area = anchor.district.replace(/^(Quận|Huyện|Thành phố|Thị xã)\s+/, '');
    const queries: Array<[string, string]> = [
      [`phòng trọ ${area} dưới ${formatRent(budget)}`, 'KEYWORD'],
      [`${area} ${anchor.province}`, 'FILTER'],
      [`tìm phòng ở ${area} khoảng ${formatRent(anchor.rentalPrice)} có máy lạnh`, 'AI'],
    ];
    for (const [rawQuery, searchType] of queries.slice(0, intBetween(2, 3))) {
      const id = randomUUID();
      searches.push({
        id,
        data: { id, rawQuery, searchType, userId: persona.userId, createdAt: ago(between(HOUR, persona.recentDays * DAY)) },
        criteria: { searchQueryId: id, province: anchor.province, district: anchor.district, maxPrice: budget, latitude: anchor.latitude, longitude: anchor.longitude },
      });
    }
  }

  // Khách vãng lai chưa đăng nhập: chỉ có mã thiết bị ẩn danh
  for (let visitor = 0; visitor < 40; visitor += 1) {
    const visitorId = randomUUID();
    for (const listing of shuffled(published).slice(0, intBetween(2, 6))) {
      interactions.push({ type: 'VIEW', listingId: listing.id, visitorId, createdAt: ago(between(HOUR, 20 * DAY)) });
    }
  }

  await inChunks(interactions, 1000, (chunk) => prisma.listingInteraction.createMany({ data: chunk }));
  await prisma.favorite.createMany({ data: favorites, skipDuplicates: true });
  await prisma.searchQuery.createMany({ data: searches.map((item) => item.data) });
  await prisma.searchCriteria.createMany({ data: searches.map((item) => item.criteria) });

  // Lượt xem của tin bằng đúng số lượt xem đã ghi, không phải một con số trang trí
  const viewCounts = new Map<string, number>();
  for (const row of interactions) if (row.type === 'VIEW') viewCounts.set(row.listingId, (viewCounts.get(row.listingId) ?? 0) + 1);
  const updates = published.map((listing) => prisma.listing.update({ where: { id: listing.id }, data: { viewCount: viewCounts.get(listing.id) ?? 0 } }));
  await inChunks(updates, 50, (chunk) => prisma.$transaction(chunk));
  return { interactions: interactions.length, favorites: favorites.length, searches: searches.length };
}

type LeadStatusName = 'NEW' | 'CONTACTED' | 'APPOINTMENT' | 'RENTED' | 'REJECTED';

async function buildLeadsAndAppointments(personas: Persona[], published: ListingRow[], landlordId: string, renterId: string) {
  const leads: Prisma.LeadCreateManyInput[] = [];
  const appointments: Prisma.ViewingAppointmentCreateManyInput[] = [];
  const contacts: Prisma.ListingInteractionCreateManyInput[] = [];
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const taken = new Set<string>();
  const usedDays = new Map<string, Set<number>>();
  const byId = new Map(published.map((item) => [item.id, item]));
  const nameOf = new Map(personas.map((persona) => [persona.userId, persona.fullName]));

  /** Mỗi tin mỗi ngày chỉ có một lịch, nên không bao giờ có hai lịch đã xác nhận sát giờ nhau. */
  const freeDay = (listingId: string, from: number, to: number): number => {
    const used = usedDays.get(listingId) ?? new Set<number>();
    usedDays.set(listingId, used);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const day = intBetween(from, to);
      if (!used.has(day)) {
        used.add(day);
        return day;
      }
    }
    const day = to + used.size + 1;
    used.add(day);
    return day;
  };
  const slot = (dayOffset: number) => vnTime(dayOffset, pick([8, 9, 10, 14, 15, 16, 17, 18, 19]), pick([0, 30]));

  const addLead = (userId: string, listing: ListingRow, status: LeadStatusName, appointment?: { status: string; at: Date; note?: string; reminded?: boolean }) => {
    const key = `${userId}|${listing.id}`;
    if (taken.has(key) || listing.posterId === userId) return;
    taken.add(key);
    const id = randomUUID();
    const first = ago(between(2 * DAY, 18 * DAY));
    const last = new Date(first.getTime() + between(HOUR, 2 * DAY));
    leads.push({ id, userId, listingId: listing.id, status, note: pick(LEAD_NOTES), firstInteractionAt: first, lastInteractionAt: last, createdAt: first });
    contacts.push({ type: 'CONTACT', listingId: listing.id, userId, createdAt: first });
    if (!appointment) return;
    appointments.push({ leadId: id, scheduledAt: appointment.at, status: appointment.status as any, note: appointment.note ?? null, reminderSentAt: appointment.reminded ? ago(HOUR) : null, createdAt: last });
    const view = { scheduledAt: appointment.at, listingId: listing.id, listingTitle: listing.title, renterId: userId, renterName: nameOf.get(userId) ?? 'Khách thuê', posterId: listing.posterId };
    if (appointment.reminded) for (const notice of reminderNotices(view, NOW)) notifications.push({ ...notice, type: 'LISTING', channel: 'IN_APP', createdAt: ago(HOUR) });
    if (appointment.status === 'CANCELLED' && appointment.note?.includes('tự hủy')) {
      for (const notice of expiryNotices(view)) notifications.push({ ...notice, type: 'LISTING', channel: 'IN_APP', createdAt: new Date(appointment.at.getTime() + 5 * 60 * 1000) });
    }
  };

  const withAppointment = (userId: string, listing: ListingRow, status: LeadStatusName) => {
    if (status === 'APPOINTMENT') return addLead(userId, listing, status, { status: 'CONFIRMED', at: slot(freeDay(listing.id, 2, 7)) });
    if (status === 'RENTED') return addLead(userId, listing, status, { status: 'COMPLETED', at: slot(-intBetween(3, 15)) });
    if (status === 'REJECTED') return addLead(userId, listing, status, chance(0.5) ? { status: pick(['CANCELLED', 'REJECTED']), at: slot(-intBetween(2, 12)) } : undefined);
    if (chance(0.35)) return addLead(userId, listing, status, { status: 'PENDING', at: slot(freeDay(listing.id, 1, 6)) });
    return addLead(userId, listing, status);
  };

  // Người thuê demo: mỗi trạng thái lịch hẹn một ví dụ
  const demo = personas.find((persona) => persona.userId === renterId)!;
  const demoListings = demo.interest.filter((item) => item.posterId !== renterId);
  const tomorrow = vnTime(1, 17);
  if (demoListings[0]) addLead(renterId, demoListings[0], 'APPOINTMENT', { status: 'CONFIRMED', at: tomorrow, reminded: tomorrow.getTime() - NOW.getTime() <= 24 * HOUR });
  if (demoListings[1]) addLead(renterId, demoListings[1], 'NEW', { status: 'PENDING', at: vnTime(3, 9) });
  if (demoListings[2]) addLead(renterId, demoListings[2], 'CONTACTED', { status: 'COMPLETED', at: vnTime(-6, 15) });
  if (demoListings[3]) addLead(renterId, demoListings[3], 'NEW', { status: 'CANCELLED', at: vnTime(-1, 10), note: expiredNote('Em muốn xem phòng buổi sáng.') });

  // Chủ trọ demo: khách ở mọi bước của phễu
  const landlordListings = published.filter((item) => item.posterId === landlordId);
  const funnel: LeadStatusName[] = ['NEW', 'NEW', 'CONTACTED', 'APPOINTMENT', 'APPOINTMENT', 'RENTED', 'REJECTED', 'NEW', 'CONTACTED', 'APPOINTMENT', 'NEW', 'REJECTED', 'NEW', 'CONTACTED'];
  const others = personas.filter((persona) => persona.userId !== renterId);
  funnel.forEach((status, index) => {
    if (landlordListings.length === 0) return;
    withAppointment(others[index % others.length].userId, landlordListings[index % landlordListings.length], status);
  });
  // Một khách của chủ trọ demo có lịch đã xác nhận trong 24 giờ tới (đã được nhắc)
  if (landlordListings[0] && others[15]) {
    const soon = ahead(between(5 * HOUR, 20 * HOUR));
    const hour = Number(describeViewingTime(soon).slice(0, 2));
    if (hour >= 8 && hour <= 20) addLead(others[15].userId, landlordListings[0], 'APPOINTMENT', { status: 'CONFIRMED', at: soon, reminded: true });
  }

  // Các chủ trọ khác
  for (const persona of others) {
    for (const listing of persona.interest.slice(0, intBetween(1, 3))) {
      const roll = random();
      withAppointment(persona.userId, listing, roll < 0.4 ? 'NEW' : roll < 0.6 ? 'CONTACTED' : roll < 0.8 ? 'APPOINTMENT' : roll < 0.88 ? 'RENTED' : 'REJECTED');
    }
  }
  void byId;

  await prisma.lead.createMany({ data: leads });
  await prisma.viewingAppointment.createMany({ data: appointments });
  await prisma.listingInteraction.createMany({ data: contacts });
  return { notifications, leads: leads.length, appointments: appointments.length };
}

async function buildReports(personas: Persona[], published: ListingRow[], landlordId: string) {
  const unverified = published.filter((item) => !item.isVerified && item.posterId !== landlordId);
  const verified = published.filter((item) => item.isVerified && item.posterId !== landlordId);
  const fraudTarget = unverified[0];
  const landlordTarget = published.find((item) => item.posterId === landlordId);
  const data: Prisma.ReportCreateManyInput[] = [];
  REPORTS.forEach((report, index) => {
    const listing =
      report.group === 'fraud' ? fraudTarget
      : report.group === 'landlord' ? landlordTarget ?? pick(published)
      : report.status === 'REJECTED' ? pick(verified.length ? verified : published)
      : pick(unverified.length ? unverified : published);
    const reporter = personas[(index * 3 + 1) % personas.length];
    const createdAt = report.status === 'PENDING' ? ago(between(HOUR, 6 * DAY)) : ago(between(4 * DAY, 14 * DAY));
    data.push({
      reason: report.reason as any, description: report.description, status: report.status, listingId: listing.id, reporterId: reporter.userId, createdAt,
      resolutionNote: report.note ?? null, resolvedAt: report.status === 'PENDING' ? null : new Date(createdAt.getTime() + between(2 * HOUR, 2 * DAY)),
    });
  });
  await prisma.report.createMany({ data });
  return data.length;
}

/** Hỏi còn phòng: chủ trọ demo có tin đang được hỏi và tin đã tạm ẩn vì chưa trả lời. */
async function buildAvailabilityStates(published: ListingRow[], landlordId: string) {
  const config = availabilityConfig({});
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const own = published.filter((item) => item.posterId === landlordId);
  const others = shuffled(published.filter((item) => item.posterId !== landlordId)).slice(0, 14);
  const asked = [...own.slice(6, 9), ...others.slice(0, 10)];
  const hidden = [...own.slice(9, 11), ...others.slice(10, 14)];

  for (const listing of asked) {
    const askedAt = ago(between(4 * HOUR, 2 * DAY));
    await prisma.listing.update({ where: { id: listing.id }, data: { availabilityConfirmedAt: ago((config.checkAfterDays + 1) * DAY), availabilityAskedAt: askedAt } });
    notifications.push({ ...askNotice(listing, config), type: 'LISTING', channel: 'IN_APP', createdAt: askedAt });
  }
  for (const listing of hidden) {
    const askedAt = ago((config.graceDays + 1) * DAY);
    await prisma.listing.update({
      where: { id: listing.id },
      data: { status: ListingStatus.HIDDEN, availabilityConfirmedAt: ago((config.checkAfterDays + config.graceDays + 2) * DAY), availabilityAskedAt: askedAt },
    });
    notifications.push({ ...askNotice(listing, config), type: 'LISTING', channel: 'IN_APP', createdAt: askedAt, isRead: true });
    notifications.push({ ...hiddenNotice(listing), type: 'LISTING', channel: 'IN_APP', createdAt: ago(between(2 * HOUR, 20 * HOUR)) });
    listing.status = ListingStatus.HIDDEN;
  }
  return { notifications, asked: asked.length, hidden: hidden.length };
}

async function buildQuestionsAndAnswers(personas: Persona[], published: ListingRow[], landlordId: string, renterId: string) {
  const live = published.filter((item) => item.status === ListingStatus.PUBLISHED);
  const faqs: Prisma.ListingFaqCreateManyInput[] = [];
  const questions: Prisma.ListingQuestionCreateManyInput[] = [];
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const answeredTopics = new Set<string>();
  const propertyTopics = new Set<string>();
  const asker = (index: number) => personas[index % personas.length].userId;

  const answer = (listing: ListingRow, entry: (typeof QA_BANK)[number], askers: string[], answeredAt?: Date) => {
    const key = `${listing.id}|${entry.topic}`;
    if (answeredTopics.has(key) || !canDiscuss(listing, entry.topic)) return;
    answeredTopics.add(key);
    const at = answeredAt ?? ago(between(DAY, 12 * DAY));
    const text = pick(entry.answers);
    faqs.push({ listingId: listing.id, posterId: listing.posterId, topic: entry.topic, answer: text, createdAt: at, updatedAt: at });
    for (const userId of askers) {
      questions.push({ listingId: listing.id, topic: entry.topic, question: pick(entry.questions), status: 'ANSWERED', askerId: userId, createdAt: new Date(at.getTime() - between(HOUR, DAY)), answeredAt: at });
    }
    return { text, at };
  };

  // Tin của nhiều chủ trọ đã có sẵn câu trả lời
  for (const listing of shuffled(live.filter((item) => item.posterId !== landlordId)).slice(0, 45)) {
    for (const entry of shuffled(QA_BANK).slice(0, intBetween(1, 3))) answer(listing, entry, [asker(intBetween(0, 99))]);
  }

  // Chủ trọ demo: câu trả lời cho cả dãy, câu trả lời riêng từng tin, và các câu hỏi đang chờ
  const own = live.filter((item) => item.posterId === landlordId);
  if (own.length >= 5) {
    // Câu trả lời dùng chung cho cả dãy: chọn dãy trọ mà không phòng nào đã tự nêu điều đó trong mô tả,
    // ưu tiên dãy dùng được nhiều chủ đề nhất
    const wide = QA_BANK.filter((item) => item.propertyWide);
    const candidates = [...new Set(own.map((item) => item.propertyId))].map((propertyId) => {
      const rooms = live.filter((item) => item.propertyId === propertyId);
      return { propertyId, rooms: rooms.length, topics: wide.filter((entry) => rooms.every((room) => canDiscuss(room, entry.topic))) };
    });
    const chosen = candidates.sort((a, b) => Math.min(b.topics.length, 2) - Math.min(a.topics.length, 2) || b.rooms - a.rooms)[0];
    for (const entry of chosen?.topics.slice(0, 2) ?? []) {
      const key = `${chosen.propertyId}|${entry.topic}`;
      if (propertyTopics.has(key)) continue;
      propertyTopics.add(key);
      const at = ago(between(3 * DAY, 9 * DAY));
      faqs.push({ propertyId: chosen.propertyId, posterId: landlordId, topic: entry.topic, answer: entry.answers[0], createdAt: at, updatedAt: at });
    }
    answer(own[1], QA_BANK.find((item) => item.topic === 'CONTRACT_TERM')!, [asker(4)]);
    answer(own[2], QA_BANK.find((item) => item.topic === 'COOKING')!, [asker(5), asker(6)]);

    // Người thuê demo đã hỏi và được trả lời ngay trong hôm nay (hiện ở mục "Chủ trọ đã phản hồi bạn hôm nay")
    const replied = answer(own[3], QA_BANK.find((item) => item.topic === 'PAYMENT')!, [renterId], ago(between(20 * 60 * 1000, 60 * 60 * 1000)));
    if (replied) {
      notifications.push({ userId: renterId, type: 'LISTING', channel: 'IN_APP', category: 'QUESTION_ANSWERED', title: 'Chủ trọ đã trả lời câu hỏi của bạn', content: `Về ${topicLabel('PAYMENT')} của tin "${own[3].title}": "${replied.text}"`, referenceId: own[3].id, actionUrl: `/phong-tro/${own[3].id}`, createdAt: replied.at });
    }

    const open = (listing: ListingRow, topic: string, texts: string[], askers: string[]) => {
      const at = ago(between(2 * HOUR, 2 * DAY));
      texts.forEach((question, index) => questions.push({ listingId: listing.id, topic, question, status: 'OPEN', askerId: askers[index] || null, visitorId: askers[index] ? null : randomUUID(), createdAt: new Date(at.getTime() + index * 20 * 60 * 1000) }));
      notifications.push({ userId: landlordId, type: 'LISTING', channel: 'IN_APP', category: 'LISTING_QUESTION', title: 'Khách hỏi về tin đăng của bạn', content: `Có người hỏi về ${topicLabel(topic)} ở tin "${listing.title}": "${texts[0]}". Bạn trả lời một lần, hệ thống sẽ tự trả lời cho những người hỏi sau.`, referenceId: listing.id, actionUrl: '/quan-ly/tin-dang', createdAt: at });
    };
    const petListing = own.find((item) => canDiscuss(item, 'POLICY:PET')) ?? own[0];
    open(petListing, 'POLICY:PET', QA_BANK[0].questions, [renterId, asker(7), '']);
    open(own[4], 'NOISE', ['Khu này buổi tối có ồn không ạ?', 'Phòng có yên tĩnh để học bài không?'], [asker(8), asker(9)]);
    open(own[1], 'GENDER', ['Phòng nhận cặp đôi không chủ trọ?'], [asker(10)]);
    open(own[2], 'OTHER', [FREE_QUESTIONS[0].question], [asker(11)]);
  }

  // Câu hỏi riêng đã được trả lời, hiện ở mục "Chủ trọ đã trả lời"
  for (const [index, listing] of shuffled(live.filter((item) => item.posterId !== landlordId)).slice(0, 8).entries()) {
    const item = FREE_QUESTIONS[index % FREE_QUESTIONS.length];
    const at = ago(between(DAY, 10 * DAY));
    questions.push({ listingId: listing.id, topic: 'OTHER', question: item.question, answer: item.answer, status: 'ANSWERED', askerId: asker(index + 20), createdAt: new Date(at.getTime() - 3 * HOUR), answeredAt: at });
  }
  // Câu hỏi đang chờ ở các chủ trọ khác
  for (const [index, listing] of shuffled(live.filter((item) => item.posterId !== landlordId)).slice(0, 12).entries()) {
    const entry = QA_BANK[index % QA_BANK.length];
    if (answeredTopics.has(`${listing.id}|${entry.topic}`) || !canDiscuss(listing, entry.topic)) continue;
    questions.push({ listingId: listing.id, topic: entry.topic, question: pick(entry.questions), status: 'OPEN', askerId: asker(index + 30), createdAt: ago(between(HOUR, 3 * DAY)) });
  }

  await prisma.listingFaq.createMany({ data: faqs, skipDuplicates: true });
  await prisma.listingQuestion.createMany({ data: questions });
  return { notifications, faqs: faqs.length, questions: questions.length, open: questions.filter((item) => item.status === 'OPEN').length };
}

/** Thông báo "tin mới phù hợp" cho những người thật sự hay xem khu vực của tin đó. */
function buildMatchAlerts(personas: Persona[], published: ListingRow[], freshIds: string[]): Prisma.NotificationCreateManyInput[] {
  const fresh = new Set(freshIds);
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  for (const persona of personas) {
    const matches = persona.interest.filter((item) => fresh.has(item.id) && item.status === ListingStatus.PUBLISHED && item.posterId !== persona.userId).slice(0, 2);
    for (const listing of matches) {
      notifications.push({
        userId: persona.userId, type: 'LISTING', channel: 'IN_APP', category: 'LISTING_MATCH', title: 'Có phòng mới phù hợp với bạn',
        content: `"${listing.title}" · ${formatRent(listing.rentalPrice)}/tháng · ${listing.district}, ${listing.province}. Phòng này ở khu vực bạn hay xem, trong tầm giá bạn quan tâm.`,
        referenceId: listing.id, actionUrl: `/phong-tro/${listing.id}`, createdAt: ago(between(HOUR, 30 * HOUR)),
      });
    }
  }
  void published;
  return notifications;
}

/** Tài khoản bị khóa và tạm ngưng, để màn hình quản lý người dùng có đủ trạng thái. Chạy lại không tạo trùng. */
const RESTRICTED_ACCOUNTS: Array<{ email: string; phone: string; fullName: string; status: 'BANNED' | 'INACTIVE'; daysAgo: number }> = [
  { email: 'demo.banned.1@tromate.vn', phone: '0990000001', fullName: 'Phạm Quốc Bảo', status: 'BANNED', daysAgo: 21 },
  { email: 'demo.banned.2@tromate.vn', phone: '0990000002', fullName: 'Đỗ Thị Hằng', status: 'BANNED', daysAgo: 9 },
  { email: 'demo.inactive.1@tromate.vn', phone: '0990000003', fullName: 'Ngô Minh Tuấn', status: 'INACTIVE', daysAgo: 48 },
];

async function ensureRestrictedAccounts(passwordHash: string | null) {
  for (const account of RESTRICTED_ACCOUNTS) {
    const taken = await prisma.phoneNumber.findUnique({ where: { number: account.phone }, select: { user: { select: { email: true } } } });
    if (taken && taken.user.email !== account.email) continue; // số này đã thuộc về người dùng thật: bỏ qua
    const createdAt = ago(account.daysAgo * DAY);
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: { status: account.status, fullName: account.fullName },
      create: { email: account.email, fullName: account.fullName, status: account.status, createdAt },
    });
    await prisma.phoneNumber.upsert({ where: { number: account.phone }, update: {}, create: { number: account.phone, userId: user.id, createdAt } });
    await prisma.authIdentity.upsert({
      where: { provider_providerUserId: { provider: 'PHONE', providerUserId: account.phone } },
      update: {},
      create: { provider: 'PHONE', providerUserId: account.phone, passwordHash, userId: user.id, createdAt },
    });
    await prisma.wallet.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id, createdAt } });
  }
  return RESTRICTED_ACCOUNTS.length;
}

/**
 * Bộ seed gốc để gần một nửa số tin ở trạng thái hết hạn, nên các thành phố lớn (nơi hay demo tìm phòng)
 * có ít tin đang hiển thị. Mở lại một nửa số tin hết hạn ở đó, và toàn bộ ở Gò Vấp (khu vực của kịch bản
 * người thuê demo). Tập được chọn theo mã băm của tin, nên chạy lại không mở thêm.
 */
const BIG_CITIES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Bình Dương', 'Cần Thơ'];
const DEMO_DISTRICT = 'Quận Gò Vấp';
async function reviveCityListings(): Promise<number> {
  const expired = await prisma.listing.findMany({
    where: {
      status: ListingStatus.EXPIRED,
      room: { property: { province: { in: BIG_CITIES } }, listings: { none: { status: { in: [ListingStatus.PUBLISHED, ListingStatus.PENDING, ListingStatus.HIDDEN] } } } },
    },
    select: { id: true, room: { select: { property: { select: { district: true } } } } },
  });
  const chosen = expired.filter((item) => item.room.property.district === DEMO_DISTRICT || stableHash(item.id) % 2 === 0).map((item) => item.id);
  if (chosen.length) await prisma.listing.updateMany({ where: { id: { in: chosen } }, data: { status: ListingStatus.PUBLISHED } });
  return chosen.length;
}

/** Hồ sơ tìm phòng do người dùng tự khai, khớp với khu vực và tầm giá họ thật sự hay xem. */
async function buildPreferences(personas: Persona[]) {
  const data: Prisma.UserPreferenceCreateManyInput[] = [];
  personas.forEach((persona, index) => {
    if (index !== 0 && !chance(0.45)) return;
    const anchor = persona.interest[0];
    const maxPrice = Math.ceil((anchor.rentalPrice * 1.2) / 500_000) * 500_000;
    data.push({
      userId: persona.userId,
      minPrice: chance(0.5) ? Math.max(500_000, Math.floor((anchor.rentalPrice * 0.6) / 500_000) * 500_000) : null,
      maxPrice,
      preferredArea: `${anchor.district}, ${anchor.province}`,
      maxDistance: pick([2, 3, 5, null]),
      occupants: pick([1, 1, 2, 2, 3]),
      preferredRoomType: pick(['STUDIO', 'HOUSE', 'APARTMENT', 'DORMITORY', null]) as any,
      preferredGender: pick(['ANY', 'ANY', 'MALE', 'FEMALE']) as any,
    });
  });
  // Người đã tự khai hồ sơ thì giữ nguyên
  await prisma.userPreference.createMany({ data, skipDuplicates: true });
  return data.length;
}

interface FinanceContext {
  landlordId: string;
  renterId: string;
  published: ListingRow[];
  expired: ListingRow[];
}

/**
 * Dòng tiền khớp với trạng thái tin: mỗi tin VIP đang chạy có đúng một lượt mua gói (hoặc dùng lượt miễn phí
 * của gói hội viên), chủ trọ có lịch sử hội viên, nạp tiền, rút tiền, đẩy tin. Giá tính đúng như hệ thống:
 * giá ngày của gói × số ngày, trừ phần giảm theo gói hội viên.
 */
async function buildFinance({ landlordId, renterId, published, expired }: FinanceContext) {
  const listingPackages = await prisma.listingPackage.findMany();
  const packageByTier = new Map(listingPackages.map((item) => [item.tier as string, item]));
  const memberships = await prisma.membershipPackage.findMany({ include: { benefits: true }, orderBy: { price: 'asc' } });
  const wallets = new Map((await prisma.wallet.findMany({ select: { id: true, userId: true } })).map((item) => [item.userId, item.id]));
  const benefit = (pkg: (typeof memberships)[number] | undefined, type: string) => pkg?.benefits.find((item) => item.type === type);

  const transactions: Prisma.TransactionCreateManyInput[] = [];
  const subscriptions: Prisma.SubscriptionCreateManyInput[] = [];
  const vouchers: Prisma.MembershipVoucherCreateManyInput[] = [];
  const purchases: Prisma.ListingPackagePurchaseCreateManyInput[] = [];
  const boosts: Prisma.ListingBoostHistoryCreateManyInput[] = [];
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const pay = (userId: string, type: string, amount: number, at: Date, extra: Partial<Prisma.TransactionCreateManyInput> = {}) => {
    const walletId = wallets.get(userId);
    if (!walletId || amount <= 0) return;
    const id = demoId();
    const status = (extra.status as string) ?? 'COMPLETED';
    transactions.push({
      id, walletId, type: type as any, amount, createdAt: at, status: status as any,
      paymentMethod: type === 'WITHDRAWAL' ? 'BANK_TRANSFER' : 'QR_PAYMENT',
      referenceCode: `${DEMO_REF_PREFIX}${type.split('_')[0]}-${id.slice(-6).toUpperCase()}`,
      completedAt: status === 'COMPLETED' || status === 'REFUNDED' ? new Date(at.getTime() + between(5_000, 90_000)) : null,
      ...extra,
    });
  };

  // ---- Hội viên của chủ trọ: gói hiện tại và các chu kỳ trước
  const landlords = [...new Set([...published, ...expired].map((item) => item.posterId))].sort();
  // Gói hội viên có sẵn của chủ trọ demo (do bộ seed gốc hoặc do người dùng mua thật): chuỗi demo nối tiếp nó
  const existing = await prisma.subscription.findFirst({
    where: { userId: landlordId, NOT: { id: { startsWith: DEMO_ID_PREFIX } } },
    orderBy: { endAt: 'desc' },
    include: { membershipPackage: true },
  });
  const activeMembership = new Map<string, { pkg: (typeof memberships)[number]; subscriptionId: string; voucherId?: string; freeLeft: number; startAt: Date }>();
  for (const userId of landlords) {
    const isDemo = userId === landlordId;
    // Chủ trọ demo: đã dùng gói Cơ Bản, nâng lên VIP Pro giữa chu kỳ, nay đang ở chu kỳ VIP Pro thứ hai
    const plan = isDemo ? memberships[1] : pick([undefined, memberships[0], memberships[0], memberships[1], memberships[1], memberships[2]]);
    if (!plan) continue;
    const cycles = isDemo ? 3 : intBetween(1, 4);
    let endAt = isDemo ? ahead(18 * DAY) : chance(0.7) ? ahead(between(2 * DAY, 27 * DAY)) : ago(between(2 * DAY, 20 * DAY));
    if (isDemo && existing && existing.endAt.getTime() > NOW.getTime()) continue; // đang có gói thật còn hạn: giữ nguyên
    if (isDemo && existing) {
      // Gói có sẵn đóng vai chu kỳ trước; gói hiện tại bắt đầu ngay khi nó hết hạn (hoặc 12 ngày trước nếu đã hết từ lâu)
      const startAt = new Date(Math.max(existing.endAt.getTime(), NOW.getTime() - 12 * DAY));
      endAt = new Date(startAt.getTime() + plan.durationDays * DAY);
    }
    for (let cycle = 0; cycle < cycles; cycle += 1) {
      if (isDemo && existing && cycle === 1) {
        // Chu kỳ trước chính là gói có sẵn, được mua bằng cách nâng cấp từ gói Cơ Bản
        const credit = Math.round((Number(memberships[0].price) * 18) / memberships[0].durationDays);
        pay(userId, 'MEMBERSHIP_PAYMENT', Number(existing.membershipPackage.price) - credit, existing.startAt, { subscriptionId: existing.id, referenceCode: `${DEMO_REF_PREFIX}UPG-${existing.id.slice(-6).toUpperCase()}` });
        endAt = existing.startAt;
        continue;
      }
      const pkg = isDemo && cycle === 2 ? memberships[0] : plan;
      // Gói Cơ Bản của chủ trọ demo dùng được 12 ngày thì bị thay bằng VIP Pro khi nâng cấp
      const upgradedAway = isDemo && cycle === 2;
      const startAt = new Date(endAt.getTime() - (upgradedAway ? 12 : pkg.durationDays) * DAY);
      const id = demoId();
      const current = endAt.getTime() > NOW.getTime();
      const status = current ? 'ACTIVE' : upgradedAway ? 'CANCELLED' : 'EXPIRED';
      const quota = Number(benefit(pkg, 'FREE_LISTING')?.value ?? 0);
      const used = current ? 0 : Math.min(quota, intBetween(0, quota));
      subscriptions.push({ id, userId, membershipPackageId: pkg.id, startAt, endAt, status: status as any, freeActivationsUsed: used, createdAt: startAt });
      if (isDemo && cycle === 1) {
        // Nâng cấp: trả phần chênh lệch sau khi trừ phần còn lại của gói Cơ Bản
        const credit = Math.round((Number(memberships[0].price) * 18) / memberships[0].durationDays);
        pay(userId, 'MEMBERSHIP_PAYMENT', Number(pkg.price) - credit, startAt, { subscriptionId: id, referenceCode: `${DEMO_REF_PREFIX}UPG-${id.slice(-6).toUpperCase()}` });
      } else {
        pay(userId, 'MEMBERSHIP_PAYMENT', Number(pkg.price), startAt, { subscriptionId: id });
      }
      const voucherValue = Number(benefit(pkg, 'VOUCHER')?.value ?? 0);
      let voucherId: string | undefined;
      if (voucherValue > 0) {
        voucherId = demoId();
        const voucherStatus = current ? (isDemo ? 'ACTIVE' : pick(['ACTIVE', 'USED'])) : pick(['USED', 'EXPIRED']);
        vouchers.push({ id: voucherId, userId, subscriptionId: id, amount: voucherValue, status: voucherStatus as any, expiresAt: endAt, usedAt: voucherStatus === 'USED' ? new Date(startAt.getTime() + between(DAY, 10 * DAY)) : null, createdAt: startAt });
      }
      if (current) activeMembership.set(userId, { pkg, subscriptionId: id, voucherId, freeLeft: quota, startAt });
      endAt = startAt;
    }
  }

  // ---- Gói VIP của các tin đang chạy: một lượt mua cho mỗi tin, ngày bắt đầu không trước ngày đăng
  const vipListings = await prisma.listing.findMany({
    where: { vipTier: { not: 'NORMAL' }, packageExpiredAt: { gt: NOW }, status: { in: [ListingStatus.PUBLISHED, ListingStatus.HIDDEN] } },
    orderBy: { id: 'asc' },
    select: { id: true, posterId: true, vipTier: true, publishedAt: true, packageExpiredAt: true, title: true },
  });
  const tierRank: Record<string, number> = { VIP_SILVER: 1, VIP_GOLD: 2, VIP_DIAMOND: 3 };
  const freeUsed = new Map<string, number>();
  for (const listing of vipListings) {
    const pkg = packageByTier.get(listing.vipTier)!;
    const expiredAt = listing.packageExpiredAt!;
    // Gói đã mua phải dài hơn phần còn lại, và bắt đầu trong quá khứ nhưng không trước ngày đăng tin
    const remainingDays = (expiredAt.getTime() - NOW.getTime()) / DAY;
    const boughtDays = pick([7, 15, 30].filter((days) => days > remainingDays + 1).concat(30));
    const startedAt = new Date(Math.min(NOW.getTime() - HOUR, Math.max(listing.publishedAt?.getTime() ?? NOW.getTime() - DAY, expiredAt.getTime() - boughtDays * DAY)));
    const daysCount = Math.max(1, Math.round((expiredAt.getTime() - startedAt.getTime()) / DAY));
    const membership = activeMembership.get(listing.posterId);
    const freeBenefit = benefit(membership?.pkg, 'FREE_LISTING');
    const coversTier = freeBenefit?.allowedTier && tierRank[freeBenefit.allowedTier] >= tierRank[listing.vipTier];
    const id = demoId();
    let pricePaid = Number(pkg.dailyPrice) * daysCount;
    if (membership && coversTier && membership.freeLeft > 0 && startedAt >= membership.startAt && chance(0.4)) {
      membership.freeLeft -= 1;
      freeUsed.set(membership.subscriptionId, (freeUsed.get(membership.subscriptionId) ?? 0) + 1);
      pricePaid = 0;
    } else {
      pricePaid = Math.round(pricePaid * (1 - Number(benefit(membership?.pkg, 'LISTING_DISCOUNT')?.value ?? 0) / 100));
    }
    purchases.push({ id, listingId: listing.id, listingPackageId: pkg.id, daysCount, pricePaid, startedAt, expiredAt, status: 'ACTIVE', createdAt: startedAt });
    pay(listing.posterId, 'LISTING_PACKAGE_PAYMENT', pricePaid, startedAt, { listingPackagePurchaseId: id, referenceCode: `${DEMO_REF_PREFIX}VIP-${id.slice(-6).toUpperCase()}` });
  }
  for (const [subscriptionId, used] of freeUsed) {
    const row = subscriptions.find((item) => item.id === subscriptionId);
    if (row) row.freeActivationsUsed = used;
  }

  // ---- Lịch sử gói VIP của các tin đã hết hạn (doanh thu những tháng trước), vài gói bị hủy và hoàn tiền
  for (const listing of expired) {
    if (!chance(0.35)) continue;
    const tier = pick(['VIP_SILVER', 'VIP_SILVER', 'VIP_GOLD', 'VIP_DIAMOND']);
    const pkg = packageByTier.get(tier)!;
    const end = await prisma.listing.findUnique({ where: { id: listing.id }, select: { publishedAt: true } });
    const startedAt = new Date((end?.publishedAt ?? ago(40 * DAY)).getTime() + between(0, 5 * DAY));
    const daysCount = pick([7, 10, 15, 20]);
    const id = demoId();
    const cancelled = chance(0.06);
    const pricePaid = Number(pkg.dailyPrice) * daysCount;
    purchases.push({ id, listingId: listing.id, listingPackageId: pkg.id, daysCount, pricePaid, startedAt, expiredAt: new Date(startedAt.getTime() + daysCount * DAY), status: cancelled ? 'CANCELLED' : 'EXPIRED', createdAt: startedAt });
    pay(listing.posterId, 'LISTING_PACKAGE_PAYMENT', pricePaid, startedAt, { listingPackagePurchaseId: id, referenceCode: `${DEMO_REF_PREFIX}VIP-${id.slice(-6).toUpperCase()}` });
    if (cancelled) pay(listing.posterId, 'REFUND', Math.round(pricePaid * 0.5), new Date(startedAt.getTime() + 2 * DAY), { listingPackagePurchaseId: id, status: 'REFUNDED' as any });
  }

  // ---- Đẩy tin Spotlight trong 3 tuần qua, và vài tin đang được đẩy ngay lúc này
  const live = published.filter((item) => item.status === ListingStatus.PUBLISHED);
  const boostCounts = new Map<string, { count: number; last: Date }>();
  const addBoost = (listing: ListingRow, at: Date) => {
    const membership = activeMembership.get(listing.posterId);
    const isFree = !!membership && chance(0.45);
    const cost = isFree ? 0 : 100_000;
    boosts.push({ listingId: listing.id, userId: listing.posterId, durationMinutes: 60, cost, isFree, createdAt: at });
    if (cost) pay(listing.posterId, 'LISTING_PACKAGE_PAYMENT', cost, at, { referenceCode: `${DEMO_REF_PREFIX}BOOST-${demoSequence.toString(36).toUpperCase()}` });
    const entry = boostCounts.get(listing.id) ?? { count: 0, last: at };
    boostCounts.set(listing.id, { count: entry.count + 1, last: at > entry.last ? at : entry.last });
    if (listing.posterId === landlordId) {
      notifications.push({ userId: landlordId, type: 'LISTING', channel: 'IN_APP', title: 'Đẩy tin Spotlight thành công ⚡', content: `Tin đăng "${listing.title}" đã kích hoạt Spotlight 60 phút thành công và được đưa lên đầu trang tìm kiếm.`, referenceId: listing.id, createdAt: at, isRead: at.getTime() < NOW.getTime() - DAY });
    }
  };
  const boostable = live.filter((item) => activeMembership.has(item.posterId) || chance(0.3));
  for (let i = 0; i < 70 && boostable.length; i += 1) addBoost(pick(boostable), ago(between(2 * HOUR, 21 * DAY)));
  const own = live.filter((item) => item.posterId === landlordId);
  const nearRenter = live.filter((item) => item.district === 'Quận Gò Vấp' && item.posterId !== landlordId);
  const spotlightNow = [...own.slice(0, 1), ...nearRenter.slice(0, 2), ...shuffled(live).slice(0, 3)];
  const spotlight = new Map<string, Date>();
  for (const listing of spotlightNow) {
    const at = ago(between(5 * 60_000, 30 * 60_000));
    addBoost(listing, at);
    spotlight.set(listing.id, new Date(at.getTime() + 60 * 60_000));
  }

  // ---- Nạp tiền, rút tiền
  const depositors = [...landlords, renterId, ...shuffled([...wallets.keys()]).slice(0, 6)];
  for (const userId of new Set(depositors)) {
    for (let i = 0, n = userId === landlordId ? 5 : intBetween(1, 4); i < n; i += 1) {
      pay(userId, 'DEPOSIT', pick([100_000, 200_000, 500_000, 500_000, 1_000_000, 2_000_000]), ago(between(HOUR, 90 * DAY)));
    }
  }
  // Lệnh nạp đang chờ thanh toán và lệnh thất bại (khách đóng trang thanh toán, mã QR hết hạn)
  for (const userId of shuffled(landlords).slice(0, 3)) pay(userId, 'DEPOSIT', pick([200_000, 500_000]), ago(between(10 * 60_000, 50 * 60_000)), { status: 'PENDING' as any });
  for (const userId of shuffled(landlords).slice(0, 4)) pay(userId, 'DEPOSIT', pick([100_000, 300_000, 1_000_000]), ago(between(DAY, 30 * DAY)), { status: 'FAILED' as any });
  for (const userId of shuffled(landlords).slice(0, 5)) pay(userId, 'WITHDRAWAL', pick([500_000, 1_000_000, 1_500_000]), ago(between(2 * DAY, 60 * DAY)));
  if (landlords[0]) pay(landlords[0], 'WITHDRAWAL', 800_000, ago(6 * DAY), { status: 'FAILED' as any });
  if (landlords[1]) pay(landlords[1], 'WITHDRAWAL', 1_200_000, ago(13 * DAY), { status: 'REFUNDED' as any });

  // ---- Ghi
  await prisma.subscription.updateMany({ where: { status: 'ACTIVE', endAt: { lte: NOW } }, data: { status: 'EXPIRED' } });
  await prisma.subscription.createMany({ data: subscriptions });
  await prisma.listingPackagePurchase.createMany({ data: purchases });
  await prisma.membershipVoucher.createMany({ data: vouchers });
  await inChunks(transactions, 500, (chunk) => prisma.transaction.createMany({ data: chunk }));
  await prisma.listingBoostHistory.createMany({ data: boosts });
  const listingUpdates = [...boostCounts].map(([id, entry]) =>
    prisma.listing.update({ where: { id }, data: { boostCount: entry.count, lastRepostedAt: entry.last, spotlightExpiresAt: spotlight.get(id) ?? null } }),
  );
  await inChunks(listingUpdates, 50, (chunk) => prisma.$transaction(chunk));

  const revenue = transactions.filter((item) => item.status === 'COMPLETED' && ['MEMBERSHIP_PAYMENT', 'LISTING_PACKAGE_PAYMENT'].includes(item.type as string))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  return { notifications, transactions: transactions.length, subscriptions: subscriptions.length, vouchers: vouchers.length, purchases: purchases.length, boosts: boosts.length, spotlight: spotlight.size, revenue };
}

// ---------------------------------------------------------------- dữ liệu dày thêm cho biểu đồ và bộ lọc thời gian

const EXTRA_QUESTIONS: Array<{ question: string; answer: string }> = [
  ...FREE_QUESTIONS,
  { question: 'Phòng có chỗ phơi đồ riêng không ạ?', answer: 'Có sân phơi chung trên sân thượng, mỗi phòng một sào riêng.' },
  { question: 'Giờ giấc ra vào có tự do không chủ trọ?', answer: 'Giờ giấc tự do, cổng khóa vân tay nên đi về khuya vẫn được.' },
  { question: 'Tiền cọc là mấy tháng ạ?', answer: 'Cọc 1 tháng tiền phòng, trả lại đủ khi hết hợp đồng và báo trước 30 ngày.' },
  { question: 'Phòng có cho nuôi mèo không ạ?', answer: 'Được nuôi 1 bé mèo nhỏ, giữ vệ sinh chung là được.' },
  { question: 'Chỗ để xe có mái che không ạ?', answer: 'Có nhà xe tầng trệt, có mái che và camera, miễn phí 1 xe.' },
  { question: 'Điện tính giá bao nhiêu một số ạ?', answer: 'Điện 3.800đ/số theo đồng hồ riêng, nước 100.000đ/người.' },
];
const DEMO_USER_NAMES = [
  'Lê Minh Anh', 'Phạm Quốc Bảo', 'Võ Thị Cẩm', 'Đặng Hoàng Duy', 'Bùi Thu Hà', 'Huỳnh Gia Huy', 'Ngô Thanh Hương', 'Trương Văn Khang',
  'Đỗ Mỹ Linh', 'Phan Tuấn Kiệt', 'Hồ Ngọc Mai', 'Dương Đức Nam', 'Lý Bảo Ngọc', 'Tạ Minh Nhật', 'Mai Phương Thảo', 'Châu Quang Vinh',
  'Kiều Thị Yến', 'Lâm Hải Đăng', 'Cao Thùy Dung', 'Vương Khánh Linh', 'Tôn Nữ Hạnh', 'Quách Tấn Phát', 'La Hoài Thương', 'Triệu Gia Bảo',
];
const DEMO_USER_EMAIL = '@demo.tromate.local';

/**
 * Lớp dữ liệu dày: rải đều trong 30-45 ngày, giờ hoạt động 8-22h (đông nhất buổi tối), để các biểu đồ và bộ lọc
 * Hôm nay / 7 ngày / 30 ngày / Tháng này cho ra số khác nhau. Dùng bộ sinh số riêng nên các bước trước không đổi.
 */
async function buildRichActivity({ personas, published, landlordId, renterId }: { personas: Persona[]; published: ListingRow[]; landlordId: string; renterId: string }) {
  const rnd = createRandom(20261203);
  const rb = (min: number, max: number) => min + rnd() * (max - min);
  const ri = (min: number, max: number) => Math.floor(rb(min, max + 1));
  const rp = <T>(items: readonly T[]): T => items[Math.floor(rnd() * items.length)];
  const rshuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20, 20, 21, 21, 21, 22, 19, 20, 21];
  /** Một thời điểm trong ngày cách đây `daysAgo` ngày (giờ Việt Nam), luôn ở quá khứ. */
  const dayAt = (daysAgo: number): Date => {
    const at = vnTime(-daysAgo, rp(HOURS), ri(0, 59));
    return at.getTime() < NOW.getTime() - 5 * 60_000 ? at : ago(rb(10 * 60_000, 3 * HOUR));
  };
  /** Một thời điểm trong hôm nay, trong vòng `maxHours` giờ qua nhưng không trước 0h hôm nay. */
  const todayAt = (minHours: number, maxHours: number): Date => {
    const sinceMidnight = (NOW.getTime() - vnTime(0, 0).getTime()) / HOUR;
    const hi = Math.max(0.3, Math.min(maxHours, sinceMidnight - 0.1));
    return ago(rb(Math.min(minHours, hi * 0.8), hi) * HOUR);
  };
  const slot = (dayOffset: number) => vnTime(dayOffset, rp([8, 9, 10, 14, 15, 16, 17, 18, 19]), rp([0, 30]));

  const live = published.filter((item) => item.status === ListingStatus.PUBLISHED);
  const own = live.filter((item) => item.posterId === landlordId);
  const others = personas.filter((persona) => persona.userId !== renterId && persona.userId !== landlordId);
  const renterPersona = personas.find((persona) => persona.userId === renterId)!;
  const existingLeads = await prisma.lead.findMany({ select: { userId: true, listingId: true } });
  const taken = new Set(existingLeads.map((item) => `${item.userId}|${item.listingId}`));
  const usedSlots = new Set<string>();

  const leads: Prisma.LeadCreateManyInput[] = [];
  const appointments: Prisma.ViewingAppointmentCreateManyInput[] = [];
  const interactions: Prisma.ListingInteractionCreateManyInput[] = [];
  const questions: Prisma.ListingQuestionCreateManyInput[] = [];
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const note = (userId: string, category: string, title: string, content: string, createdAt: Date, extra: Partial<Prisma.NotificationCreateManyInput> = {}) =>
    notifications.push({ userId, type: 'LISTING', channel: 'IN_APP', category, title, content, createdAt, ...extra });

  // ================= Người thuê demo
  const anchor = renterPersona.interest[0] ?? live[0];
  const nearby = live
    .filter((item) => item.posterId !== renterId && item.province === anchor.province)
    .map((item) => ({ item, km: distanceKm(anchor, item) }))
    .sort((a, b) => a.km - b.km)
    .map(({ item }) => item);
  const viewed = [...new Set([...nearby.slice(0, 22), ...rshuffle(live.filter((item) => item.posterId !== renterId)).slice(0, 12)])].slice(0, 30);
  viewed.forEach((listing, index) => {
    // 10 phòng xem trong 7 ngày qua (2 phòng hôm nay), 20 phòng trong 8-30 ngày
    const base = index < 2 ? 0 : index < 10 ? ri(1, 6) : ri(7, 29);
    for (let i = 0, n = ri(1, 3); i < n; i += 1) {
      const at = base === 0 ? todayAt(0.5, 8) : dayAt(Math.max(0, base - (i > 0 ? ri(0, 2) : 0)));
      interactions.push({ type: 'VIEW', listingId: listing.id, userId: renterId, createdAt: at });
      if (rnd() < 0.4) interactions.push({ type: 'LONG_VIEW', listingId: listing.id, userId: renterId, createdAt: new Date(at.getTime() + 75_000) });
    }
  });

  // Câu hỏi đã được trả lời: 3 hôm nay, 3 trong tuần, 4 trong tháng, của nhiều chủ trọ khác nhau
  const askTargets: ListingRow[] = [];
  const seenPosters = new Set<string>();
  for (const listing of [...viewed, ...rshuffle(live)]) {
    if (listing.posterId === renterId || seenPosters.has(listing.posterId)) continue;
    seenPosters.add(listing.posterId);
    askTargets.push(listing);
    if (askTargets.length >= 10) break;
  }
  const answeredAts = [todayAt(1, 2), todayAt(2, 4), todayAt(4, 6), dayAt(1), dayAt(3), dayAt(5), dayAt(9), dayAt(14), dayAt(20), dayAt(27)];
  askTargets.forEach((listing, index) => {
    const qa = EXTRA_QUESTIONS[index % EXTRA_QUESTIONS.length];
    const answeredAt = answeredAts[index];
    questions.push({ listingId: listing.id, topic: 'OTHER', question: qa.question, answer: qa.answer, status: 'ANSWERED', askerId: renterId, createdAt: new Date(answeredAt.getTime() - rb(30 * 60_000, 20 * HOUR)), answeredAt });
    if (index < 5 && answeredAt.getTime() > NOW.getTime() - 14 * DAY) {
      note(renterId, 'QUESTION_ANSWERED', 'Chủ trọ đã trả lời câu hỏi của bạn', `Tin "${listing.title}": "${qa.answer}"`, answeredAt, { referenceId: listing.id, actionUrl: `/phong-tro/${listing.id}`, isRead: index >= 2 });
    }
  });

  // Lịch hẹn được chủ trọ xác nhận / từ chối, rải theo hôm nay, tuần, tháng; hai lịch sắp tới
  const renterPlan: Array<{ status: 'CONFIRMED' | 'REJECTED'; at: Date; updatedAt: Date; reminded?: boolean; noteText?: string }> = [
    { status: 'CONFIRMED', at: vnTime(1, 10), updatedAt: todayAt(1, 3), reminded: true },
    { status: 'CONFIRMED', at: vnTime(3, 15), updatedAt: todayAt(3, 6) },
    { status: 'REJECTED', at: vnTime(2, 19), updatedAt: dayAt(2), noteText: 'Chủ trọ bận tối hôm đó, hẹn bạn khung giờ khác.' },
    { status: 'CONFIRMED', at: vnTime(-3, 16), updatedAt: dayAt(5) },
    { status: 'REJECTED', at: vnTime(-9, 9), updatedAt: dayAt(11), noteText: 'Phòng đã có người đặt cọc trước.' },
    { status: 'CONFIRMED', at: vnTime(-16, 17), updatedAt: dayAt(19) },
  ];
  const renterLeadListings = [...viewed.slice(4), ...rshuffle(live)].filter((item) => item.posterId !== renterId && !taken.has(`${renterId}|${item.id}`));
  renterPlan.forEach((plan, index) => {
    const listing = renterLeadListings[index];
    if (!listing) return;
    taken.add(`${renterId}|${listing.id}`);
    const id = randomUUID();
    const first = new Date(plan.updatedAt.getTime() - rb(2 * HOUR, 2 * DAY));
    leads.push({ id, userId: renterId, listingId: listing.id, status: plan.status === 'CONFIRMED' ? 'APPOINTMENT' : 'CONTACTED', note: rp(LEAD_NOTES), firstInteractionAt: first, lastInteractionAt: plan.updatedAt, createdAt: first, updatedAt: plan.updatedAt });
    interactions.push({ type: 'CONTACT', listingId: listing.id, userId: renterId, createdAt: first });
    appointments.push({ leadId: id, scheduledAt: plan.at, status: plan.status, note: plan.noteText ?? null, reminderSentAt: plan.reminded ? ago(20 * 60_000) : null, createdAt: first, updatedAt: plan.updatedAt });
    usedSlots.add(`${listing.id}|${plan.at.toISOString().slice(0, 10)}`);
    const when = describeViewingTime(plan.at);
    if (plan.status === 'CONFIRMED' && plan.updatedAt.getTime() > NOW.getTime() - 14 * DAY) {
      note(renterId, 'APPOINTMENT_CONFIRMED', 'Chủ trọ đã xác nhận lịch xem phòng', `Lịch xem "${listing.title}" lúc ${when} đã được xác nhận. Nhớ đến đúng giờ nhé.`, plan.updatedAt, { referenceId: id, actionUrl: '/quan-ly/lich-hen', isRead: index > 1 });
    }
    if (plan.status === 'REJECTED' && plan.updatedAt.getTime() > NOW.getTime() - 14 * DAY) {
      note(renterId, 'APPOINTMENT_REJECTED', 'Chủ trọ chưa nhận lịch xem phòng', `Lịch xem "${listing.title}" lúc ${when} chưa được nhận. ${plan.noteText ?? ''} Bạn có thể đặt khung giờ khác.`, plan.updatedAt, { referenceId: id, actionUrl: `/phong-tro/${listing.id}` });
    }
    if (plan.reminded) {
      note(renterId, 'APPOINTMENT_REMINDER', 'Nhắc lịch xem phòng ngày mai', `Bạn có lịch xem "${listing.title}" lúc ${when}. Liên hệ chủ trọ nếu cần đổi giờ.`, ago(20 * 60_000), { referenceId: id, actionUrl: '/quan-ly/lich-hen' });
    }
  });
  // Tài chính và thông báo hệ thống của người thuê
  notifications.push({ userId: renterId, type: 'FINANCE', channel: 'IN_APP', category: 'DEPOSIT_SUCCESS', title: 'Nạp tiền thành công', content: 'Bạn đã nạp 200.000 đ vào ví Trọ Mate qua QR.', actionUrl: '/vi', createdAt: dayAt(4), isRead: true });
  notifications.push({ userId: renterId, type: 'FINANCE', channel: 'IN_APP', category: 'DEPOSIT_SUCCESS', title: 'Nạp tiền thành công', content: 'Bạn đã nạp 500.000 đ vào ví Trọ Mate qua QR.', actionUrl: '/vi', createdAt: dayAt(12), isRead: true });
  note(renterId, 'SYSTEM', 'Chào mừng bạn đến với Trọ Mate', 'Hãy thử hỏi trợ lý AI: "phòng Gò Vấp dưới 3 triệu có máy lạnh" để tìm phòng nhanh hơn.', dayAt(13), { actionUrl: '/tro-mate-ai', isRead: true });
  note(renterId, 'PROMO', 'Mẹo: lưu tin để nhận phòng phù hợp', 'Lưu những phòng bạn thích, hệ thống sẽ báo khi có phòng mới cùng khu vực và tầm giá.', dayAt(7), { actionUrl: '/tin-da-luu', isRead: true });
  if (viewed[3]) note(renterId, 'PRICE_DROP', 'Phòng bạn từng xem vừa giảm giá', `"${viewed[3].title}" hiện còn ${formatRent(viewed[3].rentalPrice)}/tháng.`, dayAt(2), { referenceId: viewed[3].id, actionUrl: `/phong-tro/${viewed[3].id}` });

  // ================= Chủ trọ demo: khách liên hệ mỗi ngày trong 30 ngày qua
  const pairs = rshuffle(others.flatMap((persona) => own.map((listing) => ({ persona, listing })))).filter(({ persona, listing }) => !taken.has(`${persona.userId}|${listing.id}`));
  let pairIndex = 0;
  const landlordLeadDays: number[] = [];
  for (let day = 0; day < 30; day += 1) for (let k = 0, n = day === 0 ? 3 : ri(1, 2); k < n; k += 1) landlordLeadDays.push(day);
  for (const day of landlordLeadDays) {
    const pair = pairs[pairIndex++];
    if (!pair) break;
    const { persona, listing } = pair;
    taken.add(`${persona.userId}|${listing.id}`);
    const first = day === 0 ? todayAt(0.3, 9) : dayAt(day);
    const status: LeadStatusName = day <= 2 ? rp(['NEW', 'NEW', 'CONTACTED', 'APPOINTMENT'] as const)
      : day <= 10 ? rp(['NEW', 'CONTACTED', 'CONTACTED', 'APPOINTMENT', 'APPOINTMENT', 'REJECTED'] as const)
      : rp(['CONTACTED', 'APPOINTMENT', 'RENTED', 'RENTED', 'REJECTED', 'REJECTED'] as const);
    const last = new Date(Math.min(NOW.getTime() - 60_000, first.getTime() + rb(30 * 60_000, 2 * DAY)));
    const id = randomUUID();
    leads.push({ id, userId: persona.userId, listingId: listing.id, status, note: rp(LEAD_NOTES), firstInteractionAt: first, lastInteractionAt: last, createdAt: first, updatedAt: last });
    interactions.push({ type: 'CONTACT', listingId: listing.id, userId: persona.userId, createdAt: first });
    if (day <= 6) note(landlordId, 'LEAD_NEW', 'Có khách mới liên hệ', `${persona.fullName} quan tâm tin "${listing.title}".`, first, { referenceId: id, actionUrl: '/quan-ly/khach-hang', isRead: day > 1 });

    let appt: { status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED'; offset: number } | undefined;
    if (status === 'NEW' && rnd() < 0.5) appt = { status: 'PENDING', offset: ri(1, 5) };
    if (status === 'APPOINTMENT') appt = day <= 6 ? { status: 'CONFIRMED', offset: ri(1, 6) } : { status: 'COMPLETED', offset: -ri(1, Math.max(1, day - 1)) };
    if (status === 'RENTED') appt = { status: 'COMPLETED', offset: -ri(1, Math.max(1, day - 1)) };
    if (status === 'REJECTED' && rnd() < 0.7) appt = { status: rp(['REJECTED', 'CANCELLED'] as const), offset: -ri(0, Math.max(0, day - 1)) };
    if (!appt) continue;
    let at = slot(appt.offset);
    for (let attempt = 0; attempt < 6 && usedSlots.has(`${listing.id}|${at.toISOString().slice(0, 10)}`); attempt += 1) at = slot(appt.offset + (appt.offset > 0 ? attempt + 1 : -(attempt + 1)));
    if (appt.status === 'PENDING' && at.getTime() <= NOW.getTime()) at = slot(appt.offset + 1);
    if (appt.status !== 'PENDING' && appt.status !== 'CONFIRMED' && at.getTime() >= NOW.getTime()) at = slot(-1);
    usedSlots.add(`${listing.id}|${at.toISOString().slice(0, 10)}`);
    const updatedAt = new Date(Math.min(NOW.getTime() - 60_000, last.getTime() + rb(10 * 60_000, 6 * HOUR)));
    appointments.push({ leadId: id, scheduledAt: at, status: appt.status, note: appt.status === 'CANCELLED' ? 'Khách báo bận, hủy lịch.' : null, createdAt: last, updatedAt });
    if (appt.status === 'PENDING') note(landlordId, 'APPOINTMENT_REQUEST', 'Khách đặt lịch xem phòng', `${persona.fullName} muốn xem "${listing.title}" lúc ${describeViewingTime(at)}. Vào mục Lịch hẹn để xác nhận.`, last, { referenceId: id, actionUrl: '/quan-ly/lich-hen', isRead: false });
  }

  // Lượt xem, đọc kỹ, lưu, mở bản đồ trên tin của chủ trọ demo: mỗi ngày 10-26 lượt, cuối tuần đông hơn
  const viewsAdded = new Map<string, number>();
  for (let day = 0; day < 30 && own.length; day += 1) {
    const weekday = new Date(vnTime(-day, 12).getTime() + 7 * HOUR).getUTCDay();
    const n = ri(10, 20) + (weekday === 0 || weekday === 6 ? ri(3, 6) : 0);
    for (let i = 0; i < n; i += 1) {
      const listing = rp(own);
      const at = day === 0 ? todayAt(0.2, 12) : dayAt(day);
      const user = rnd() < 0.55 ? rp(others).userId : undefined;
      const who = user ? { userId: user } : { visitorId: randomUUID() };
      interactions.push({ type: 'VIEW', listingId: listing.id, ...who, createdAt: at });
      viewsAdded.set(listing.id, (viewsAdded.get(listing.id) ?? 0) + 1);
      if (rnd() < 0.3) interactions.push({ type: 'LONG_VIEW', listingId: listing.id, ...who, createdAt: new Date(at.getTime() + 90_000) });
      if (rnd() < 0.08) interactions.push({ type: 'MAP_VIEW', listingId: listing.id, ...who, createdAt: new Date(at.getTime() + 40_000) });
      if (user && rnd() < 0.06) interactions.push({ type: 'SAVE', listingId: listing.id, userId: user, createdAt: new Date(at.getTime() + 120_000) });
    }
  }

  // Câu hỏi trên tin của chủ trọ demo: vài câu đã trả lời trong tháng, vài câu mới đang chờ
  own.slice(0, 4).forEach((listing, index) => {
    const qa = EXTRA_QUESTIONS[(index + 4) % EXTRA_QUESTIONS.length];
    const answeredAt = dayAt([2, 6, 13, 24][index]);
    questions.push({ listingId: listing.id, topic: 'OTHER', question: qa.question, answer: qa.answer, status: 'ANSWERED', askerId: rp(others).userId, createdAt: new Date(answeredAt.getTime() - rb(HOUR, 10 * HOUR)), answeredAt });
  });
  own.slice(4, 6).forEach((listing, index) => {
    const qa = EXTRA_QUESTIONS[(index + 8) % EXTRA_QUESTIONS.length];
    const at = index === 0 ? todayAt(0.5, 5) : dayAt(1);
    questions.push({ listingId: listing.id, topic: 'OTHER', question: qa.question, status: 'OPEN', askerId: rp(others).userId, createdAt: at });
    note(landlordId, 'LISTING_QUESTION', 'Khách hỏi về tin đăng của bạn', `Có người hỏi ở tin "${listing.title}": "${qa.question}"`, at, { referenceId: listing.id, actionUrl: '/quan-ly/tin-dang', isRead: false });
  });
  notifications.push({ userId: landlordId, type: 'FINANCE', channel: 'IN_APP', category: 'DEPOSIT_SUCCESS', title: 'Nạp tiền thành công', content: 'Bạn đã nạp 1.000.000 đ vào ví Trọ Mate.', actionUrl: '/quan-ly/vi', createdAt: dayAt(3), isRead: true });
  notifications.push({ userId: landlordId, type: 'FINANCE', channel: 'IN_APP', category: 'WITHDRAWAL', title: 'Yêu cầu rút tiền đã hoàn tất', content: 'Lệnh rút 500.000 đ về tài khoản ngân hàng đã được chuyển.', actionUrl: '/quan-ly/vi', createdAt: dayAt(9), isRead: true });
  notifications.push({ userId: landlordId, type: 'FINANCE', channel: 'IN_APP', category: 'MEMBERSHIP', title: 'Gói hội viên sắp hết hạn', content: 'Gói hội viên của bạn còn ít ngày nữa. Gia hạn để giữ ưu đãi đăng tin.', actionUrl: '/bang-gia', createdAt: todayAt(2, 7), isRead: false });

  // ================= Quản trị: người dùng mới, giao dịch, khiếu nại rải trong 30-45 ngày
  const users: Prisma.UserCreateManyInput[] = DEMO_USER_NAMES.map((fullName, index) => {
    const createdAt = index < 3 ? todayAt(0.5, 9) : dayAt(Math.round(((index - 2) / (DEMO_USER_NAMES.length - 2)) * 29));
    return { id: demoId(), fullName, email: `demo.user${index + 1}${DEMO_USER_EMAIL}`, role: 'USER', status: index === 7 ? 'INACTIVE' : 'ACTIVE', createdAt, updatedAt: createdAt };
  });
  await prisma.user.createMany({ data: users });

  const wallets = await prisma.wallet.findMany({ where: { NOT: { userId: { startsWith: DEMO_ID_PREFIX } } }, select: { id: true, userId: true } });
  const walletOf = new Map(wallets.map((item) => [item.userId, item.id]));
  const posterIds = [...new Set(live.map((item) => item.posterId))].filter((id) => walletOf.has(id));
  const anyWallet = wallets.map((item) => item.id);
  const memberships = await prisma.membershipPackage.findMany({ orderBy: { price: 'asc' }, select: { price: true } });
  const transactions: Prisma.TransactionCreateManyInput[] = [];
  const addTx = (walletId: string | undefined, type: string, amount: number, at: Date, status: string) => {
    if (!walletId) return;
    const id = demoId();
    transactions.push({
      id, walletId, type: type as any, amount, status: status as any, createdAt: at,
      paymentMethod: type === 'WITHDRAWAL' ? 'BANK_TRANSFER' : 'QR_PAYMENT',
      referenceCode: `${DEMO_REF_PREFIX}X${type.slice(0, 3)}-${id.slice(-6).toUpperCase()}`,
      completedAt: status === 'COMPLETED' || status === 'REFUNDED' ? new Date(at.getTime() + rb(5_000, 90_000)) : null,
    });
  };
  for (let day = 0; day < 45; day += 1) {
    for (let i = 0, n = day === 0 ? 6 : ri(2, 5); i < n; i += 1) {
      const at = day === 0 ? todayAt(0.2, 10) : dayAt(day);
      const roll = rnd();
      const failed = rnd() < 0.08;
      if (roll < 0.4) addTx(rp(anyWallet), 'DEPOSIT', rp([100_000, 200_000, 300_000, 500_000, 1_000_000, 2_000_000]), at, failed ? 'FAILED' : 'COMPLETED');
      else if (roll < 0.68) addTx(walletOf.get(rp(posterIds)), 'LISTING_PACKAGE_PAYMENT', rp([100_000, 105_000, 210_000, 300_000, 450_000, 600_000]), at, failed ? 'FAILED' : 'COMPLETED');
      else if (roll < 0.85) addTx(walletOf.get(rp(posterIds)), 'MEMBERSHIP_PAYMENT', (memberships.length ? Number(rp(memberships).price) : 0) || 199_000, at, failed ? 'FAILED' : 'COMPLETED');
      else if (roll < 0.97) addTx(walletOf.get(rp(posterIds)), 'WITHDRAWAL', rp([300_000, 500_000, 1_000_000, 1_500_000]), at, day <= 2 ? 'PENDING' : failed ? 'FAILED' : 'COMPLETED');
      else addTx(walletOf.get(rp(posterIds)), 'REFUND', rp([50_000, 105_000, 150_000]), at, 'REFUNDED');
    }
  }
  // Lệnh rút đang chờ đối soát và lệnh nạp bỏ dở hôm nay
  addTx(walletOf.get(landlordId), 'WITHDRAWAL', 700_000, todayAt(1, 4), 'PENDING');
  addTx(walletOf.get(rp(posterIds)), 'WITHDRAWAL', 1_200_000, dayAt(1), 'PENDING');
  addTx(walletOf.get(renterId), 'DEPOSIT', 200_000, todayAt(0.5, 3), 'FAILED');

  const reports: Prisma.ReportCreateManyInput[] = [];
  const reportTemplates = REPORTS.filter((item) => !item.group);
  for (let i = 0; i < 16 && reportTemplates.length; i += 1) {
    const template = reportTemplates[i % reportTemplates.length];
    const day = i < 2 ? 0 : Math.round((i / 16) * 30);
    const createdAt = day === 0 ? todayAt(0.5, 8) : dayAt(day);
    const status = day <= 3 ? 'PENDING' : rp(['PENDING', 'RESOLVED', 'RESOLVED', 'REJECTED'] as const);
    reports.push({
      reason: template.reason as any, description: template.description, status, listingId: rp(live.filter((item) => item.posterId !== landlordId)).id, reporterId: rp(others).userId, createdAt,
      resolutionNote: status === 'PENDING' ? null : template.note ?? (status === 'RESOLVED' ? 'Đã liên hệ chủ trọ và yêu cầu cập nhật thông tin.' : 'Thông tin tin đăng đúng thực tế.'),
      resolvedAt: status === 'PENDING' ? null : new Date(Math.min(NOW.getTime() - HOUR, createdAt.getTime() + rb(2 * HOUR, 2 * DAY))),
    });
  }

  await prisma.lead.createMany({ data: leads });
  await prisma.viewingAppointment.createMany({ data: appointments });
  await inChunks(interactions, 1000, (chunk) => prisma.listingInteraction.createMany({ data: chunk }));
  await prisma.listingQuestion.createMany({ data: questions });
  await inChunks(transactions, 500, (chunk) => prisma.transaction.createMany({ data: chunk }));
  await prisma.report.createMany({ data: reports });
  const viewUpdates = [...viewsAdded].map(([id, n]) => prisma.listing.update({ where: { id }, data: { viewCount: { increment: n } } }));
  const renterViews = new Map<string, number>();
  for (const row of interactions) if (row.type === 'VIEW' && row.userId === renterId) renterViews.set(row.listingId, (renterViews.get(row.listingId) ?? 0) + 1);
  for (const [id, n] of renterViews) viewUpdates.push(prisma.listing.update({ where: { id }, data: { viewCount: { increment: n } } }));
  await inChunks(viewUpdates, 50, (chunk) => prisma.$transaction(chunk));

  return { notifications, leads: leads.length, appointments: appointments.length, interactions: interactions.length, questions: questions.length, transactions: transactions.length, users: users.length, reports: reports.length };
}

async function resetDemoFinance() {
  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { OR: [{ referenceCode: { startsWith: DEMO_REF_PREFIX } }, { id: { startsWith: DEMO_ID_PREFIX } }] } }),
    prisma.membershipVoucher.deleteMany({ where: { id: { startsWith: DEMO_ID_PREFIX } } }),
    prisma.listingPackagePurchase.deleteMany({ where: { id: { startsWith: DEMO_ID_PREFIX } } }),
    prisma.subscription.deleteMany({ where: { id: { startsWith: DEMO_ID_PREFIX } } }),
  ]);
}

async function main() {
  assertSafeTarget();
  console.log(`Lớp kịch bản demo, thời điểm gốc: ${describeViewingTime(NOW)}`);

  const phones = await prisma.phoneNumber.findMany({ where: { number: { in: [LANDLORD_PHONE, RENTER_PHONE] } }, select: { number: true, userId: true } });
  const landlordId = phones.find((item) => item.number === LANDLORD_PHONE)?.userId;
  const renterId = phones.find((item) => item.number === RENTER_PHONE)?.userId;
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  if (!landlordId || !renterId || !admin) throw new Error('Thiếu tài khoản demo. Hãy chạy `npx prisma db seed` trước.');

  await restoreBaseline();
  // Người dùng mẫu của lớp dữ liệu dày (tạo lại ở cuối), xóa trước để không bị tính vào danh sách người tìm phòng
  await prisma.user.deleteMany({ where: { id: { startsWith: DEMO_ID_PREFIX }, email: { endsWith: DEMO_USER_EMAIL } } });
  const revived = await reviveCityListings();
  if (revived > 0) console.log(`Đã mở lại ${revived} tin hết hạn ở các thành phố lớn.`);
  const renterAuth = await prisma.authIdentity.findFirst({ where: { userId: renterId, provider: 'PHONE' }, select: { passwordHash: true } });
  await ensureRestrictedAccounts(renterAuth?.passwordHash ?? null);
  const rewritten = await refreshListingCopy();
  if (rewritten > 0) console.log(`Đã viết lại tiêu đề và mô tả của ${rewritten} tin mẫu theo đúng dữ liệu phòng.`);
  const listings = await loadListings();
  if (listings.filter((item) => item.status === ListingStatus.PUBLISHED).length < 50) {
    throw new Error('Chưa có đủ tin đăng mẫu. Hãy chạy `npx prisma db seed` trước.');
  }
  const posters = new Set(listings.map((item) => item.posterId));
  const users = await prisma.user.findMany({ where: { role: 'USER', status: 'ACTIVE' }, orderBy: { id: 'asc' }, select: { id: true, fullName: true } });
  const renters = [users.find((item) => item.id === renterId)!, ...users.filter((item) => !posters.has(item.id) && item.id !== renterId)];

  await resetTransactionalData();
  await resetDemoFinance();
  const { published, fresh } = await refreshListingTimeline(listings, landlordId);
  const moderation = await buildModerationQueue(listings, landlordId, admin.id);
  const personas = buildPersonas(renters, published, renterId);
  const behaviour = await buildBehaviour(personas, published);
  const leads = await buildLeadsAndAppointments(personas, published, landlordId, renterId);
  const reports = await buildReports(personas, published, landlordId);
  const availability = await buildAvailabilityStates(published, landlordId);
  const qa = await buildQuestionsAndAnswers(personas, published, landlordId, renterId);
  const alerts = buildMatchAlerts(personas, published, fresh);
  const preferences = await buildPreferences(personas);
  const finance = await buildFinance({ landlordId, renterId, published, expired: listings.filter((item) => item.status === ListingStatus.EXPIRED) });
  const rich = await buildRichActivity({ personas, published, landlordId, renterId });
  // Buổi demo "có phòng mới phù hợp" cần người thuê demo chưa nhận thông báo phù hợp nào trong 24 giờ qua
  alerts.filter((item) => item.userId === renterId).forEach((item, index) => { item.createdAt = ago(26 * HOUR + index * 5 * HOUR); });

  const notifications = [...moderation.notifications, ...leads.notifications, ...availability.notifications, ...qa.notifications, ...alerts, ...finance.notifications, ...rich.notifications]
    .map((item) => ({ ...item, isRead: item.isRead ?? chance(0.35), sendAt: item.createdAt }));
  await prisma.notification.createMany({ data: notifications });

  console.table({
    'Tin đang hiển thị': published.filter((item) => item.status === ListingStatus.PUBLISHED).length,
    'Tin mới trong 2 ngày': fresh.length,
    'Tin chờ duyệt / bị từ chối': `${moderation.pending} / ${moderation.rejected}`,
    'Người tìm phòng có hành vi': personas.length,
    'Dòng hành vi / tin đã lưu / lượt tìm': `${behaviour.interactions} / ${behaviour.favorites} / ${behaviour.searches}`,
    'Khách liên hệ / lịch hẹn': `${leads.leads} / ${leads.appointments}`,
    'Khiếu nại': reports,
    'Tin đang được hỏi còn phòng / đã tạm ẩn': `${availability.asked} / ${availability.hidden}`,
    'Câu trả lời của chủ trọ / câu hỏi (đang chờ)': `${qa.faqs} / ${qa.questions} (${qa.open})`,
    'Thông báo': notifications.length,
    'Người có hồ sơ tìm phòng (tự khai)': preferences,
    'Gói hội viên / voucher': `${finance.subscriptions} / ${finance.vouchers}`,
    'Lượt mua gói VIP / lượt đẩy tin (đang đẩy)': `${finance.purchases} / ${finance.boosts} (${finance.spotlight})`,
    'Giao dịch / doanh thu tạo thêm': `${finance.transactions} / ${finance.revenue.toLocaleString('vi-VN')} đ`,
    'Lớp dày: khách liên hệ / lịch hẹn / hành vi': `${rich.leads} / ${rich.appointments} / ${rich.interactions}`,
    'Lớp dày: câu hỏi / giao dịch / người dùng / khiếu nại': `${rich.questions} / ${rich.transactions} / ${rich.users} / ${rich.reports}`,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
