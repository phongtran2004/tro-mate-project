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
 * nại, thông báo, hỏi đáp, lịch sử kiểm duyệt). Không đụng tới tài khoản, ví, giao dịch tiền, dãy trọ, phòng.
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
          verificationStatus: verified ? 'VERIFIED' : chance(0.06) ? 'PENDING' : 'NONE',
          verificationSubmittedAt: null,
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

  const answer = (listing: ListingRow, entry: (typeof QA_BANK)[number], askers: string[]) => {
    const key = `${listing.id}|${entry.topic}`;
    if (answeredTopics.has(key) || !canDiscuss(listing, entry.topic)) return;
    answeredTopics.add(key);
    const at = ago(between(DAY, 12 * DAY));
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

    // Người thuê demo đã hỏi và đã được trả lời
    const replied = answer(own[3], QA_BANK.find((item) => item.topic === 'PAYMENT')!, [renterId]);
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

async function main() {
  assertSafeTarget();
  console.log(`Lớp kịch bản demo, thời điểm gốc: ${describeViewingTime(NOW)}`);

  const phones = await prisma.phoneNumber.findMany({ where: { number: { in: [LANDLORD_PHONE, RENTER_PHONE] } }, select: { number: true, userId: true } });
  const landlordId = phones.find((item) => item.number === LANDLORD_PHONE)?.userId;
  const renterId = phones.find((item) => item.number === RENTER_PHONE)?.userId;
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  if (!landlordId || !renterId || !admin) throw new Error('Thiếu tài khoản demo. Hãy chạy `npx prisma db seed` trước.');

  await restoreBaseline();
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
  const { published, fresh } = await refreshListingTimeline(listings, landlordId);
  const moderation = await buildModerationQueue(listings, landlordId, admin.id);
  const personas = buildPersonas(renters, published, renterId);
  const behaviour = await buildBehaviour(personas, published);
  const leads = await buildLeadsAndAppointments(personas, published, landlordId, renterId);
  const reports = await buildReports(personas, published, landlordId);
  const availability = await buildAvailabilityStates(published, landlordId);
  const qa = await buildQuestionsAndAnswers(personas, published, landlordId, renterId);
  const alerts = buildMatchAlerts(personas, published, fresh);

  const notifications = [...moderation.notifications, ...leads.notifications, ...availability.notifications, ...qa.notifications, ...alerts]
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
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
