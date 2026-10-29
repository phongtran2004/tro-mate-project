const { PrismaClient, AuthProvider, UserRole, UserStatus, WalletStatus, RoomType, RentalType, ListingStatus, LeadStatus, ViewingAppointmentStatus, PropertyStatus } = require('@prisma/client');
const prisma = new PrismaClient();

const CLOUDINARY_IMAGES = [
  'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151947/tro-mate/listings/flh8az9y9jwqut0fd15t.jpg',
  'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151950/tro-mate/listings/x3og2lhhqbr9pzj7b73e.jpg',
  'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151952/tro-mate/listings/drsiockod9ptzid5voea.jpg',
  'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151953/tro-mate/listings/sxnkr9lfcmlcf2ijjvwb.jpg',
  'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151955/tro-mate/listings/jymfvgnqpxycsv2j7x4l.jpg',
  'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151948/tro-mate/listings/ydgjfsdkmflmqw3h0o5n.jpg',
];

async function seedLandlordData() {
  console.log('--- Bắt đầu seed data thực cho tài khoản kiểm thử ---');

  // 1. Tìm hoặc lấy danh sách renters
  const renters = await prisma.user.findMany({
    where: { role: UserRole.USER, email: { endsWith: '@student.vn' } },
    include: { phoneNumber: true },
    take: 6,
  });

  if (renters.length === 0) {
    console.error('Không tìm thấy renter nào trong DB');
    return;
  }

  // 2. Lấy danh sách tiện ích
  const amenities = await prisma.amenity.findMany({ take: 6 });
  const amenityConnect = amenities.map((a) => ({ id: a.id }));

  // 3. Xử lý CHỈ cho tài khoản chủ trọ mẫu chutro.nguyen@tromate.vn (Tuyệt đối không gán cho Admin)
  const targetAccounts = ['chutro.nguyen@tromate.vn'];

  for (const email of targetAccounts) {
    const user = await prisma.user.findFirst({
      where: { email },
      include: { wallet: true, phoneNumber: true },
    });

    if (!user) {
      console.log(`Bỏ qua: Không tìm thấy tài khoản ${email}`);
      continue;
    }

    console.log(`Đang cấu hình dữ liệu cho: ${user.fullName} (${user.email})...`);

    // 3.1 Cập nhật số dư ví hợp lý
    await prisma.wallet.upsert({
      where: { userId: user.id },
      update: { balance: 450000, status: WalletStatus.ACTIVE },
      create: { userId: user.id, balance: 450000, status: WalletStatus.ACTIVE },
    });

    // 3.2 Tạo toà nhà / Property cho tài khoản nếu chưa có
    let prop = await prisma.property.findFirst({
      where: { ownerId: user.id },
    });

    if (!prop) {
      prop = await prisma.property.create({
        data: {
          name: `Khu Căn Hộ Trọ Cao Cấp - ${user.fullName}`,
          description: 'Tòa nhà căn hộ dịch vụ cao cấp, đầy đủ nội thất, camera an ninh 24/7, khóa vân tay, giờ giấc tự do.',
          address: '88 Đường Cầu Giấy',
          ward: 'Phường Dịch Vọng',
          district: 'Quận Cầu Giấy',
          province: 'Hà Nội',
          latitude: 21.0313,
          longitude: 105.7938,
          status: PropertyStatus.ACTIVE,
          ownerId: user.id,
        },
      });
    }

    // 3.3 Tạo 3 phòng thực tế
    const roomConfigs = [
      {
        roomNumber: 'P201',
        floor: 2,
        area: 32,
        maxOccupants: 2,
        roomType: RoomType.STUDIO,
        rentalType: RentalType.PRIVATE,
        title: 'Studio ban công thoáng mát full đồ gần ĐH Quốc Gia - Cầu Giấy',
        price: 4500000,
        img: CLOUDINARY_IMAGES[0],
      },
      {
        roomNumber: 'P302',
        floor: 3,
        area: 28,
        maxOccupants: 2,
        roomType: RoomType.APARTMENT,
        rentalType: RentalType.PRIVATE,
        title: 'Căn hộ mini tách bếp, máy giặt riêng, giờ tự do - Trần Thái Tông',
        price: 3800000,
        img: CLOUDINARY_IMAGES[1],
      },
      {
        roomNumber: 'P403',
        floor: 4,
        area: 20,
        maxOccupants: 1,
        roomType: RoomType.SLEEPBOX,
        rentalType: RentalType.SHARED,
        title: 'Sleepbox cao cấp bao trọn gói điện nước máy lạnh - Xuân Thủy',
        price: 1800000,
        img: CLOUDINARY_IMAGES[5],
      },
    ];

    const createdListings = [];

    for (const rc of roomConfigs) {
      let room = await prisma.room.findFirst({
        where: { propertyId: prop.id, roomNumber: rc.roomNumber },
      });

      if (!room) {
        room = await prisma.room.create({
          data: {
            propertyId: prop.id,
            roomNumber: rc.roomNumber,
            floor: rc.floor,
            area: rc.area,
            maxOccupants: rc.maxOccupants,
            roomType: rc.roomType,
            rentalType: rc.rentalType,
            amenities: { connect: amenityConnect },
          },
        });
      }

      // Tạo listing đang PUBLISHED, còn hạn 25 ngày
      let listing = await prisma.listing.findFirst({
        where: { roomId: room.id, posterId: user.id },
      });

      const expiresAt = new Date(Date.now() + 25 * 24 * 3600 * 1000);
      const publishedAt = new Date(Date.now() - 3 * 24 * 3600 * 1000);

      if (!listing) {
        listing = await prisma.listing.create({
          data: {
            title: rc.title,
            description: `Phòng ${rc.roomNumber} diện tích ${rc.area}m², đầy đủ tiện nghi điều hòa, nóng lạnh, giường nệm. Giờ giấc tự do không chung chủ. Điện 3.800đ/số, nước 30k/m3, wifi tốc độ cao.`,
            rentalPrice: rc.price,
            deposit: rc.price,
            status: ListingStatus.PUBLISHED,
            priorityLevel: 2,
            vipTier: 'VIP_GOLD',
            publishedAt,
            expiredAt: expiresAt,
            availableFrom: new Date(),
            isVerified: true,
            verifiedAt: publishedAt,
            contactName: user.fullName,
            contactPhone: user.phoneNumber?.number || '0901234567',
            roomId: room.id,
            posterId: user.id,
            images: {
              create: [
                { imageUrl: rc.img, isCover: true, sortOrder: 0 },
                { imageUrl: CLOUDINARY_IMAGES[2], isCover: false, sortOrder: 1 },
              ],
            },
          },
        });
      } else {
        listing = await prisma.listing.update({
          where: { id: listing.id },
          data: {
            status: ListingStatus.PUBLISHED,
            expiredAt: expiresAt,
            publishedAt: publishedAt,
          },
        });
      }
      createdListings.push(listing);
    }

    console.log(`Đã tạo/cập nhật ${createdListings.length} tin đăng cho ${user.email}`);

    // 3.4 Tạo leads (khách hàng liên hệ thực tế) gắn với các bài đăng này
    const leadSampleData = [
      {
        renterIdx: 0,
        listingIdx: 0,
        status: LeadStatus.NEW,
        note: null,
      },
      {
        renterIdx: 1,
        listingIdx: 1,
        status: LeadStatus.CONTACTED,
        note: null,
      },
      {
        renterIdx: 2,
        listingIdx: 0,
        status: LeadStatus.NEW,
        note: null,
      },
      {
        renterIdx: 3,
        listingIdx: 2,
        status: LeadStatus.NEW,
        note: null,
      },
    ];

    for (const ls of leadSampleData) {
      const renter = renters[ls.renterIdx % renters.length];
      const listing = createdListings[ls.listingIdx % createdListings.length];

      if (!renter || !listing) continue;

      const lead = await prisma.lead.upsert({
        where: {
          userId_listingId: {
            userId: renter.id,
            listingId: listing.id,
          },
        },
        update: {
          status: ls.status,
          note: ls.note,
          lastInteractionAt: new Date(),
        },
        create: {
          userId: renter.id,
          listingId: listing.id,
          status: ls.status,
          note: ls.note,
          lastInteractionAt: new Date(),
        },
      });

      if (ls.hasAppointment) {
        const apptDate = new Date(Date.now() + 2 * 24 * 3600 * 1000);
        await prisma.viewingAppointment.create({
          data: {
            leadId: lead.id,
            scheduledAt: apptDate,
            status: ViewingAppointmentStatus.CONFIRMED,
            note: 'Hẹn gặp trực tiếp tại sảnh toà nhà',
          },
        });
      }
    }

    console.log(`Đã tạo ${leadSampleData.length} khách hàng tiềm năng cho ${user.email}`);
  }

  console.log('--- Hoàn tất seed dữ liệu thực thành công! ---');
}

seedLandlordData()
  .catch((e) => {
    console.error('Lỗi khi seed dữ liệu:', e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
