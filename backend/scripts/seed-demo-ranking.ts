import { PrismaClient, ListingPackageTier, ListingStatus, RoomType, RentalType } from '@prisma/client';

/**
 * Seed bộ tin test phân hạng + đẩy tin ở TRẠNG THÁI SẠCH:
 * - Không có tin nào đang đẩy (spotlight/lastRepostedAt = null) trên toàn hệ thống
 * - Xoá lịch sử đẩy tin -> hoàn lại lượt đẩy miễn phí
 * - publishedAt của tin test được đặt cố định (mới hơn mọi tin cũ) để thứ hạng luôn dự đoán được
 * Chạy lại bất kỳ lúc nào để reset: npx ts-node scripts/seed-demo-ranking.ts
 */
const prisma = new PrismaClient();

const IMG = {
  studio_q5: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151947/tro-mate/listings/flh8az9y9jwqut0fd15t.jpg',
  sleepbox: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151948/tro-mate/listings/ydgjfsdkmflmqw3h0o5n.jpg',
  apartment_q1: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151950/tro-mate/listings/x3og2lhhqbr9pzj7b73e.jpg',
  room_hanoi: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151952/tro-mate/listings/drsiockod9ptzid5voea.jpg',
  room_thuduc: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151953/tro-mate/listings/sxnkr9lfcmlcf2ijjvwb.jpg',
  room_tanbinh: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151955/tro-mate/listings/jymfvgnqpxycsv2j7x4l.jpg',
  kitchen: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151957/tro-mate/listings/cojsa8vurzpmy0j1mht4.jpg',
  bathroom: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151958/tro-mate/listings/vpdob7e3hyiqfno9w6en.jpg',
};

type TC = {
  code: string;
  title: string;
  vipTier: ListingPackageTier;
  priorityLevel: number;
  isVerified: boolean;
  isMine: boolean;
  price: number;
  area: number;
  coverImg: string;
};

const D = ListingPackageTier.VIP_DIAMOND;
const G = ListingPackageTier.VIP_GOLD;
const S = ListingPackageTier.VIP_SILVER;
const N = ListingPackageTier.NORMAL;

// Thứ tự trong mảng = thứ tự publishedAt (phần tử đầu mới nhất) trong cùng hạng
const testCases: TC[] = [
  // VIP KIM CƯƠNG
  { code: 'KC-1', title: '[TEST-KIM CƯƠNG #1] Penthouse Skyview Luxury - Đối Thủ (Đã Xác Thực)', vipTier: D, priorityLevel: 3, isVerified: true, isMine: false, price: 9500000, area: 55, coverImg: IMG.apartment_q1 },
  { code: 'KC-2', title: '[TEST-KIM CƯƠNG #2] Căn Hộ Duplex 2 Tầng - Tin Của Bạn (Đã Xác Thực)', vipTier: D, priorityLevel: 3, isVerified: true, isMine: true, price: 8500000, area: 48, coverImg: IMG.studio_q5 },
  { code: 'KC-3', title: '[TEST-KIM CƯƠNG #3] Studio View Hồ Tây - Đối Thủ (Chưa Xác Thực)', vipTier: D, priorityLevel: 3, isVerified: false, isMine: false, price: 7800000, area: 40, coverImg: IMG.room_hanoi },
  // VIP VÀNG
  { code: 'V-1', title: '[TEST-VÀNG #1] Studio Ban Công Thoáng Mát - Đối Thủ (Đã Xác Thực)', vipTier: G, priorityLevel: 2, isVerified: true, isMine: false, price: 4500000, area: 32, coverImg: IMG.studio_q5 },
  { code: 'V-2', title: '[TEST-VÀNG #2] Căn Hộ Mini Tách Bếp - Tin Của Bạn (Đã Xác Thực)', vipTier: G, priorityLevel: 2, isVerified: true, isMine: true, price: 4200000, area: 28, coverImg: IMG.kitchen },
  { code: 'V-3', title: '[TEST-VÀNG #3] Phòng Full Nội Thất Cầu Giấy - Tin Của Bạn (Đã Xác Thực)', vipTier: G, priorityLevel: 2, isVerified: true, isMine: true, price: 3800000, area: 25, coverImg: IMG.room_thuduc },
  { code: 'V-4', title: '[TEST-VÀNG #4] Phòng Khép Kín Tân Phú - Tin Của Bạn (Chưa Xác Thực)', vipTier: G, priorityLevel: 2, isVerified: false, isMine: true, price: 3500000, area: 25, coverImg: IMG.bathroom },
  { code: 'V-5', title: '[TEST-VÀNG #5] Phòng Trọ Tiện Nghi Giá Rẻ - Đối Thủ (Chưa Xác Thực)', vipTier: G, priorityLevel: 2, isVerified: false, isMine: false, price: 3200000, area: 22, coverImg: IMG.room_tanbinh },
  // VIP BẠC
  { code: 'B-1', title: '[TEST-BẠC #1] Phòng Gác Lửng Ban Công - Đối Thủ (Đã Xác Thực)', vipTier: S, priorityLevel: 1, isVerified: true, isMine: false, price: 3000000, area: 24, coverImg: IMG.room_hanoi },
  { code: 'B-2', title: '[TEST-BẠC #2] Phòng Trọ Sinh Viên Sạch Sẽ - Tin Của Bạn (Đã Xác Thực)', vipTier: S, priorityLevel: 1, isVerified: true, isMine: true, price: 2800000, area: 20, coverImg: IMG.room_tanbinh },
  { code: 'B-3', title: '[TEST-BẠC #3] Phòng Studio Tiết Kiệm - Đối Thủ (Chưa Xác Thực)', vipTier: S, priorityLevel: 1, isVerified: false, isMine: false, price: 2500000, area: 18, coverImg: IMG.bathroom },
  // TIN THƯỜNG
  { code: 'T-1', title: '[TEST-THƯỜNG #1] Sleepbox Hiện Đại Cao Cấp - Đối Thủ (Đã Xác Thực)', vipTier: N, priorityLevel: 0, isVerified: true, isMine: false, price: 1600000, area: 12, coverImg: IMG.sleepbox },
  { code: 'T-2', title: '[TEST-THƯỜNG #2] Phòng Ở Ghép Sinh Viên - Tin Của Bạn (Đã Xác Thực)', vipTier: N, priorityLevel: 0, isVerified: true, isMine: true, price: 1400000, area: 15, coverImg: IMG.room_thuduc },
  { code: 'T-3', title: '[TEST-THƯỜNG #3] Phòng Trọ Không Gác - Đối Thủ (Chưa Xác Thực)', vipTier: N, priorityLevel: 0, isVerified: false, isMine: false, price: 1200000, area: 14, coverImg: IMG.studio_q5 },
];

async function main() {
  console.log('🚀 Reset & khởi tạo bộ tin test phân hạng / đẩy tin...');

  const myUser = await prisma.user.findFirst({ where: { fullName: { contains: 'Chủ Trọ' } } });
  if (!myUser) throw new Error('Không tìm thấy tài khoản Nguyễn Văn Chủ Trọ');

  // Đảm bảo ví đủ tiền để test đẩy tin trả phí (chỉ nạp khi dưới 100.000đ)
  const wallet = await prisma.wallet.findUnique({ where: { userId: myUser.id } });
  if (!wallet) {
    await prisma.wallet.create({ data: { userId: myUser.id, balance: 500000 } });
  } else if (Number(wallet.balance) < 100000) {
    await prisma.wallet.update({ where: { userId: myUser.id }, data: { balance: 500000 } });
  }

  let competitor = await prisma.user.findUnique({ where: { email: 'doithu.test@tromate.vn' } });
  if (!competitor) {
    competitor = await prisma.user.create({
      data: { email: 'doithu.test@tromate.vn', fullName: 'Trần Thị Thu Trọ (Đối thủ)', status: 'ACTIVE' },
    });
  }

  let testProperty = await prisma.property.findFirst({ where: { name: 'Khu Căn Hộ Test Xếp Hạng Trọ Mate' } });
  if (!testProperty) {
    testProperty = await prisma.property.create({
      data: {
        name: 'Khu Căn Hộ Test Xếp Hạng Trọ Mate',
        description: 'Tòa nhà chuyên phục vụ kiểm thử phân hạng và đẩy tin.',
        address: '88 Đường Cầu Giấy',
        ward: 'Dịch Vọng',
        district: 'Quận Cầu Giấy',
        province: 'Hà Nội',
        latitude: 21.0333,
        longitude: 105.79,
        ownerId: myUser.id,
      },
    });
  }

  // 1. Xoá tin test cũ
  const removed = await prisma.listing.deleteMany({ where: { title: { startsWith: '[TEST-' } } });
  console.log(`🧹 Xoá ${removed.count} tin test cũ`);

  // 2. Gỡ mọi trạng thái đẩy tin trên toàn hệ thống + hoàn lượt miễn phí
  const cleared = await prisma.listing.updateMany({
    where: { OR: [{ spotlightExpiresAt: { not: null } }, { lastRepostedAt: { not: null } }] },
    data: { spotlightExpiresAt: null, lastRepostedAt: null, boostCount: 0 },
  });
  const history = await prisma.listingBoostHistory.deleteMany({});
  console.log(`🧹 Gỡ đẩy tin ${cleared.count} tin, xoá ${history.count} lịch sử đẩy`);

  // 3. Tạo tin test (publishedAt giảm dần theo thứ tự mảng, mới hơn mọi tin cũ)
  const now = Date.now();
  let roomIndex = 100;
  for (const [i, tc] of testCases.entries()) {
    roomIndex++;
    const roomNumber = `R-TEST-${roomIndex}`;
    let room = await prisma.room.findUnique({
      where: { propertyId_roomNumber: { propertyId: testProperty.id, roomNumber } },
    });
    if (!room) {
      room = await prisma.room.create({
        data: {
          propertyId: testProperty.id,
          roomNumber,
          floor: Math.floor(roomIndex / 10),
          area: tc.area,
          maxOccupants: 2,
          roomType: RoomType.STUDIO,
          rentalType: RentalType.PRIVATE,
        },
      });
    }

    await prisma.listing.create({
      data: {
        title: tc.title,
        description: `Bài đăng thử nghiệm hệ thống phân hạng và đẩy tin Trọ Mate. Mã kiểm thử: ${tc.code}.`,
        rentalPrice: tc.price,
        deposit: tc.price,
        availableFrom: new Date(),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(now - (i + 1) * 60 * 1000),
        expiredAt: new Date(now + 30 * 24 * 60 * 60 * 1000),
        packageExpiredAt: tc.vipTier === N ? null : new Date(now + 30 * 24 * 60 * 60 * 1000),
        priorityLevel: tc.priorityLevel,
        vipTier: tc.vipTier,
        isVerified: tc.isVerified,
        verifiedAt: tc.isVerified ? new Date() : null,
        roomId: room.id,
        posterId: tc.isMine ? myUser.id : competitor.id,
        images: {
          create: [
            { imageUrl: tc.coverImg, isCover: true, sortOrder: 0 },
            { imageUrl: IMG.kitchen, isCover: false, sortOrder: 1 },
          ],
        },
      },
    });
    console.log(`✅ ${tc.code.padEnd(5)} ${tc.title}`);
  }

  console.log('\n🎉 Xong! Không có tin nào đang đẩy, lượt miễn phí đã được hoàn lại.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
