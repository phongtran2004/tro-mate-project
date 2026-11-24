import {
  PrismaClient,
  UserRole,
  UserStatus,
  WalletStatus,
  AmenityStatus,
  PackageStatus,
  PropertyStatus,
  RoomType,
  RentalType,
  ListingStatus,
  AuthProvider,
  MembershipBenefitType,
  ViewingAppointmentStatus,
  LeadStatus,
  GenderPreference,
  InteractionType,
  NotificationChannel,
  NotificationType,
  PaymentMethod,
  PurchaseStatus,
  RecommendationStatus,
  ReportReason,
  TransactionStatus,
  TransactionType,
  ListingPackageTier,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  ADDITIONAL_OWNERS,
  ADDITIONAL_RENTERS,
  ADDITIONAL_AMENITIES,
  generateBulkProperties,
  generateInteractions,
} from './seed-data';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Trọ Mate database with robust foundation...');

  // ==========================================
  // 1. SEED USERS (Admin, Landlord, Renter)
  // ==========================================
  // Mật khẩu mặc định bên dưới là công khai (ghi trong mã nguồn và tệp tài khoản thử), chỉ dành cho
  // máy phát triển và bản demo. Trên môi trường production bắt buộc cung cấp mật khẩu riêng qua
  // biến môi trường, nếu không lệnh seed dừng lại thay vì tạo tài khoản quản trị với mật khẩu ai cũng biết.
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && (!process.env.SEED_ADMIN_PASSWORD || !process.env.SEED_USER_PASSWORD)) {
    throw new Error(
      'Refusing to seed production with the public default passwords: set SEED_ADMIN_PASSWORD and SEED_USER_PASSWORD.',
    );
  }
  const adminPasswordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'Admin@123456', 10);
  const userPasswordHash = await bcrypt.hash(process.env.SEED_USER_PASSWORD || 'User@123456', 10);

  // 1.1 Admin (admin@tromate.vn / 0901234567 / Admin@123456)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@tromate.vn' },
    update: {
      fullName: 'Trọ Mate Administrator',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'admin@tromate.vn',
      fullName: 'Trọ Mate Administrator',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  await prisma.phoneNumber.upsert({
    where: { userId: admin.id },
    update: { number: '0901234567' },
    create: { userId: admin.id, number: '0901234567' },
  });

  await prisma.wallet.upsert({
    where: { userId: admin.id },
    update: { status: WalletStatus.ACTIVE },
    create: { userId: admin.id, balance: 0, status: WalletStatus.ACTIVE },
  });

  await prisma.authIdentity.upsert({
    where: {
      provider_providerUserId: {
        provider: AuthProvider.PHONE,
        providerUserId: '0901234567',
      },
    },
    update: {
      userId: admin.id,
      passwordHash: adminPasswordHash,
    },
    create: {
      userId: admin.id,
      provider: AuthProvider.PHONE,
      providerUserId: '0901234567',
      passwordHash: adminPasswordHash,
    },
  });
  console.log(`✅ Admin seeded: ${admin.email} (0901234567 / Admin@123456)`);

  // 1.2 Landlord / Owner (chutro.nguyen@tromate.vn / 0912345678 / User@123456)
  const testOwner = await prisma.user.upsert({
    where: { email: 'chutro.nguyen@tromate.vn' },
    update: {
      fullName: 'Nguyễn Văn Chủ Trọ',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'chutro.nguyen@tromate.vn',
      fullName: 'Nguyễn Văn Chủ Trọ',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  await prisma.phoneNumber.upsert({
    where: { userId: testOwner.id },
    update: { number: '0912345678' },
    create: { userId: testOwner.id, number: '0912345678' },
  });

  await prisma.wallet.upsert({
    where: { userId: testOwner.id },
    update: { status: WalletStatus.ACTIVE },
    create: {
      userId: testOwner.id,
      balance: 500000,
      status: WalletStatus.ACTIVE,
    },
  });

  await prisma.userPreference.upsert({
    where: { userId: testOwner.id },
    update: {},
    create: {
      userId: testOwner.id,
      preferredArea: 'Quận 1, TP. Hồ Chí Minh',
      preferredRoomType: RoomType.APARTMENT,
    },
  });

  await prisma.authIdentity.upsert({
    where: {
      provider_providerUserId: {
        provider: AuthProvider.PHONE,
        providerUserId: '0912345678',
      },
    },
    update: {
      userId: testOwner.id,
      passwordHash: userPasswordHash,
    },
    create: {
      userId: testOwner.id,
      provider: AuthProvider.PHONE,
      providerUserId: '0912345678',
      passwordHash: userPasswordHash,
    },
  });
  console.log(
    `✅ Landlord seeded: ${testOwner.email} (0912345678 / User@123456)`,
  );

  // 1.2b Tuyệt đối tách bạch Admin vs Chủ trọ: chuyển giao mọi BĐS/tin/giao dịch của Admin (nếu có) sang testOwner
  await prisma.property.updateMany({
    where: { ownerId: admin.id },
    data: { ownerId: testOwner.id },
  });
  await prisma.listing.updateMany({
    where: { posterId: admin.id },
    data: { posterId: testOwner.id },
  });
  const adminWallet = await prisma.wallet.findUnique({ where: { userId: admin.id } });
  if (adminWallet) {
    const ownerWallet = await prisma.wallet.findUnique({ where: { userId: testOwner.id } });
    if (ownerWallet) {
      await prisma.transaction.updateMany({
        where: { walletId: adminWallet.id },
        data: { walletId: ownerWallet.id },
      });
    }
    await prisma.wallet.update({
      where: { id: adminWallet.id },
      data: { balance: 0 },
    });
  }

  // 1.3 Renter / Tenant (nguoithue.tran@tromate.vn / 0923456789 / User@123456)
  const testRenter = await prisma.user.upsert({
    where: { email: 'nguoithue.tran@tromate.vn' },
    update: {
      fullName: 'Trần Thị Thuê Trọ',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'nguoithue.tran@tromate.vn',
      fullName: 'Trần Thị Thuê Trọ',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  await prisma.phoneNumber.upsert({
    where: { userId: testRenter.id },
    update: { number: '0923456789' },
    create: { userId: testRenter.id, number: '0923456789' },
  });

  await prisma.wallet.upsert({
    where: { userId: testRenter.id },
    update: { status: WalletStatus.ACTIVE, balance: 500000 },
    create: {
      userId: testRenter.id,
      balance: 500000,
      status: WalletStatus.ACTIVE,
    },
  });

  await prisma.authIdentity.upsert({
    where: {
      provider_providerUserId: {
        provider: AuthProvider.PHONE,
        providerUserId: '0923456789',
      },
    },
    update: {
      userId: testRenter.id,
      passwordHash: userPasswordHash,
    },
    create: {
      userId: testRenter.id,
      provider: AuthProvider.PHONE,
      providerUserId: '0923456789',
      passwordHash: userPasswordHash,
    },
  });
  console.log(
    `✅ Renter seeded: ${testRenter.email} (0923456789 / User@123456)`,
  );

  // ==========================================
  // 1b. SEED ADDITIONAL OWNERS (12 chủ trọ)
  // ==========================================
  const ownerIds: string[] = [testOwner.id]; // index 0 = testOwner
  for (const owner of ADDITIONAL_OWNERS) {
    const user = await prisma.user.upsert({
      where: { email: owner.email },
      update: { fullName: owner.fullName },
      create: {
        email: owner.email,
        fullName: owner.fullName,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.phoneNumber.upsert({
      where: { userId: user.id },
      update: { number: owner.phone },
      create: { userId: user.id, number: owner.phone },
    });
    await prisma.wallet.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, balance: 200000, status: WalletStatus.ACTIVE },
    });
    await prisma.authIdentity.upsert({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.PHONE,
          providerUserId: owner.phone,
        },
      },
      update: { userId: user.id, passwordHash: userPasswordHash },
      create: {
        userId: user.id,
        provider: AuthProvider.PHONE,
        providerUserId: owner.phone,
        passwordHash: userPasswordHash,
      },
    });
    ownerIds.push(user.id);
  }
  console.log(`✅ Seeded ${ADDITIONAL_OWNERS.length} additional owners (${ownerIds.length} total).`);

  // ==========================================
  // 1c. SEED ADDITIONAL RENTERS (40 người thuê)
  // ==========================================
  const renterIds: string[] = [testRenter.id]; // index 0 = testRenter
  for (const renter of ADDITIONAL_RENTERS) {
    const user = await prisma.user.upsert({
      where: { email: renter.email },
      update: { fullName: renter.fullName },
      create: {
        email: renter.email,
        fullName: renter.fullName,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.phoneNumber.upsert({
      where: { userId: user.id },
      update: { number: renter.phone },
      create: { userId: user.id, number: renter.phone },
    });
    await prisma.wallet.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, balance: 50000, status: WalletStatus.ACTIVE },
    });
    await prisma.authIdentity.upsert({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.PHONE,
          providerUserId: renter.phone,
        },
      },
      update: { userId: user.id, passwordHash: userPasswordHash },
      create: {
        userId: user.id,
        provider: AuthProvider.PHONE,
        providerUserId: renter.phone,
        passwordHash: userPasswordHash,
      },
    });
    renterIds.push(user.id);
  }
  console.log(`✅ Seeded ${ADDITIONAL_RENTERS.length} additional renters (${renterIds.length} total).`);

  // ==========================================
  // 2. SEED AMENITIES (10 standard + 8 extra = 18 total)
  // ==========================================
  const allAmenities = [
    { name: 'Wifi tốc độ cao', iconUrl: 'wifi' },
    { name: 'Điều hòa / Máy lạnh', iconUrl: 'air-conditioner' },
    { name: 'Máy giặt chung', iconUrl: 'washing-machine' },
    { name: 'Chỗ để xe máy', iconUrl: 'bike-parking' },
    { name: 'Thang máy', iconUrl: 'elevator' },
    { name: 'Tủ lạnh', iconUrl: 'refrigerator' },
    { name: 'Vệ sinh khép kín', iconUrl: 'private-bathroom' },
    { name: 'Khóa vân tay / Thẻ từ', iconUrl: 'smart-lock' },
    { name: 'Camera an ninh 24/7', iconUrl: 'security-camera' },
    { name: 'Gác lửng / Gác xép', iconUrl: 'mezzanine' },
    ...ADDITIONAL_AMENITIES,
  ];

  const amenityMap = new Map<string, string>();
  for (const amenity of allAmenities) {
    const record = await prisma.amenity.upsert({
      where: { name: amenity.name },
      update: { iconUrl: amenity.iconUrl, status: AmenityStatus.ACTIVE },
      create: {
        name: amenity.name,
        iconUrl: amenity.iconUrl,
        status: AmenityStatus.ACTIVE,
      },
    });
    amenityMap.set(record.name, record.id);
  }
  console.log(`✅ Seeded ${allAmenities.length} amenities (10 standard + ${ADDITIONAL_AMENITIES.length} extra).`);

  // ==========================================
  // 3. SEED MEMBERSHIP PACKAGES & BENEFITS
  // ==========================================
  const membershipPackages = [
    {
      name: 'Gói Chủ Trọ Cơ Bản',
      description:
        'Dành cho chủ nhà trọ nhỏ với 3 lượt kích hoạt VIP_SILVER miễn phí và chiết khấu đẩy tin',
      price: 99000,
      durationDays: 30,
      priorityLevel: 1,
      status: PackageStatus.ACTIVE,
      benefits: [
        {
          type: MembershipBenefitType.FREE_LISTING,
          value: 3,
          allowedTier: ListingPackageTier.VIP_SILVER,
          description: '3 lượt kích hoạt VIP Bạc miễn phí mỗi tháng (hoặc thấp hơn)',
        },
        {
          type: MembershipBenefitType.LISTING_DISCOUNT,
          value: 10,
          allowedTier: null,
          description: 'Giảm giá 10% khi mua các gói đẩy tin / ghim tin (áp dụng sau khi hết quota miễn phí)',
        },
      ],
    },
    {
      name: 'Gói Chủ Trọ VIP Pro',
      description:
        'Dành cho chuỗi nhà trọ chuyên nghiệp, 10 lượt kích hoạt VIP_GOLD và voucher dịch vụ listing',
      price: 299000,
      durationDays: 30,
      priorityLevel: 5,
      status: PackageStatus.ACTIVE,
      benefits: [
        {
          type: MembershipBenefitType.FREE_LISTING,
          value: 10,
          allowedTier: ListingPackageTier.VIP_GOLD,
          description: '10 lượt kích hoạt VIP Vàng miễn phí mỗi tháng (hoặc thấp hơn)',
        },
        {
          type: MembershipBenefitType.LISTING_DISCOUNT,
          value: 25,
          allowedTier: null,
          description: 'Giảm giá 25% khi mua các gói đẩy tin / ghim tin',
        },
        {
          type: MembershipBenefitType.VOUCHER,
          value: 50000,
          allowedTier: null,
          description: 'Voucher 50.000đ dùng cho dịch vụ đăng tin/VIP (1 lần dùng, hết hạn cùng gói)',
        },
      ],
    },
    {
      name: 'Gói Chủ Trọ VIP Kim Cương',
      description:
        'Dành cho hệ thống chuỗi căn hộ, KTX quy mô lớn với 30 lượt kích hoạt VIP_DIAMOND và voucher dịch vụ listing',
      price: 599000,
      durationDays: 30,
      priorityLevel: 10,
      status: PackageStatus.ACTIVE,
      benefits: [
        {
          type: MembershipBenefitType.FREE_LISTING,
          value: 30,
          allowedTier: ListingPackageTier.VIP_DIAMOND,
          description: '30 lượt kích hoạt VIP Kim Cương miễn phí mỗi tháng (hoặc thấp hơn)',
        },
        {
          type: MembershipBenefitType.LISTING_DISCOUNT,
          value: 40,
          allowedTier: null,
          description: 'Giảm giá 40% khi mua các gói đẩy tin / ghim tin',
        },
        {
          type: MembershipBenefitType.VOUCHER,
          value: 150000,
          allowedTier: null,
          description: 'Voucher 150.000đ dùng cho dịch vụ đăng tin/VIP (1 lần dùng, hết hạn cùng gói)',
        },
      ],
    },
  ];

  for (const pkg of membershipPackages) {
    const { benefits, ...pkgData } = pkg;
    const createdPkg = await prisma.membershipPackage.upsert({
      where: { name: pkg.name },
      update: pkgData,
      create: pkgData,
    });

    for (const benefit of benefits) {
      const existingBenefit = await prisma.membershipBenefit.findFirst({
        where: {
          membershipPackageId: createdPkg.id,
          type: benefit.type,
        },
      });

      if (existingBenefit) {
        await prisma.membershipBenefit.update({
          where: { id: existingBenefit.id },
          data: {
            value: benefit.value,
            description: benefit.description,
            allowedTier: benefit.allowedTier ?? null,
          },
        });
      } else {
        await prisma.membershipBenefit.create({
          data: {
            membershipPackageId: createdPkg.id,
            type: benefit.type,
            value: benefit.value,
            description: benefit.description,
            allowedTier: benefit.allowedTier ?? null,
          },
        });
      }
    }
  }
  console.log(
    `✅ Seeded ${membershipPackages.length} membership packages with benefits.`,
  );

  // ==========================================
  // 4. SEED LISTING PACKAGES (Đơn giá theo ngày x 4 Cấp độ chuẩn)
  // ==========================================
  const listingPackages = [
    {
      name: 'Gói Tin Thường',
      code: 'STANDARD_FREE',
      description: 'Gói đăng tin cơ bản miễn phí hiển thị trong danh mục tìm kiếm',
      tier: ListingPackageTier.NORMAL,
      dailyPrice: 0,
      priorityLevel: 0,
      status: PackageStatus.ACTIVE,
    },
    {
      name: 'Gói VIP Bạc',
      code: 'VIP_SILVER',
      description: 'Huy hiệu Bạc nổi bật, ưu tiên hiển thị cao hơn tin thường (x5 lượt tiếp cận)',
      tier: ListingPackageTier.VIP_SILVER,
      dailyPrice: 5000,
      priorityLevel: 1,
      status: PackageStatus.ACTIVE,
    },
    {
      name: 'Gói VIP Vàng',
      code: 'VIP_GOLD',
      description: 'Huy hiệu Vàng nổi bật, xuất hiện ở nhóm đầu trang quận/huyện (x15 lượt tiếp cận)',
      tier: ListingPackageTier.VIP_GOLD,
      dailyPrice: 15000,
      priorityLevel: 2,
      status: PackageStatus.ACTIVE,
    },
    {
      name: 'Gói VIP Kim Cương',
      code: 'VIP_DIAMOND',
      description: 'Ghim đầu trang chủ và danh mục, viền đỏ nổi bật nhất (x30 lượt tiếp cận)',
      tier: ListingPackageTier.VIP_DIAMOND,
      dailyPrice: 35000,
      priorityLevel: 3,
      status: PackageStatus.ACTIVE,
    },
  ];

  // 4.0 Dọn dẹp triệt để các gói dịch vụ legacy không còn sử dụng
  const legacyPackageCodes = ['BOOST_24H', 'STICKY_7D', 'VIP_BANNER_30D'];
  const existingVipGold = await prisma.listingPackage.findFirst({ where: { code: 'VIP_GOLD' } });
  if (existingVipGold) {
    await prisma.listingPackagePurchase.updateMany({
      where: { listingPackage: { code: { in: legacyPackageCodes } } },
      data: { listingPackageId: existingVipGold.id },
    });
  }
  await prisma.listingPackage.deleteMany({
    where: { code: { in: legacyPackageCodes } },
  });

  for (const lPkg of listingPackages) {
    await prisma.listingPackage.upsert({
      where: { code: lPkg.code },
      update: lPkg,
      create: lPkg,
    });
  }
  console.log(`✅ Seeded ${listingPackages.length} listing packages (Đã loại bỏ legacy packages).`);

  // ==========================================
  // 5. SEED TEST OWNER SUBSCRIPTION & MEMBERSHIP VOUCHERS
  // ==========================================
  const vipProPkg = await prisma.membershipPackage.findUnique({
    where: { name: 'Gói Chủ Trọ VIP Pro' },
  });
  if (vipProPkg) {
    const subStart = new Date();
    const subEnd = new Date(subStart.getTime() + 30 * 24 * 60 * 60 * 1000);
    let sub = await prisma.subscription.findFirst({
      where: { userId: testOwner.id, status: 'ACTIVE' },
    });
    if (!sub) {
      sub = await prisma.subscription.create({
        data: {
          userId: testOwner.id,
          membershipPackageId: vipProPkg.id,
          startAt: subStart,
          endAt: subEnd,
          status: 'ACTIVE',
          freeActivationsUsed: 0,
        },
      });
    }
    const existingVoucher = await prisma.membershipVoucher.findFirst({
      where: { userId: testOwner.id, subscriptionId: sub.id },
    });
    if (!existingVoucher) {
      await prisma.membershipVoucher.create({
        data: {
          userId: testOwner.id,
          subscriptionId: sub.id,
          amount: 50000,
          status: 'ACTIVE',
          expiresAt: subEnd,
        },
      });
      console.log('✅ Seeded active MembershipVoucher for test owner.');
    }
  }

  // ==========================================
  // 6. SEED REALISTIC PROPERTIES, ROOMS & LISTINGS
  //    (Cloudinary-hosted images for production-like appearance)
  // ==========================================

  // Cloudinary image URLs (uploaded via Trọ Mate upload API)
  const IMG = {
    studio_q5: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151947/tro-mate/listings/flh8az9y9jwqut0fd15t.jpg',
    sleepbox: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151948/tro-mate/listings/ydgjfsdkmflmqw3h0o5n.jpg',
    apartment_q1: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151950/tro-mate/listings/x3og2lhhqbr9pzj7b73e.jpg',
    room_hanoi: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151952/tro-mate/listings/drsiockod9ptzid5voea.jpg',
    room_thuduc: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151953/tro-mate/listings/sxnkr9lfcmlcf2ijjvwb.jpg',
    room_tanbinh: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151955/tro-mate/listings/jymfvgnqpxycsv2j7x4l.jpg',
    kitchen: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151957/tro-mate/listings/cojsa8vurzpmy0j1mht4.jpg',
    bathroom: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151958/tro-mate/listings/vpdob7e3hyiqfno9w6en.jpg',
    building_exterior: 'https://res.cloudinary.com/di0mexkyu/image/upload/v1789151960/tro-mate/listings/sydiuweas1lhtttvikrc.jpg',
  };

  const wifiId = amenityMap.get('Wifi tốc độ cao');
  const acId = amenityMap.get('Điều hòa / Máy lạnh');
  const wcId = amenityMap.get('Vệ sinh khép kín');
  const mezzanineId = amenityMap.get('Gác lửng / Gác xép');
  const smartLockId = amenityMap.get('Khóa vân tay / Thẻ từ');
  const elevatorId = amenityMap.get('Thang máy');
  const fridgeId = amenityMap.get('Tủ lạnh');
  const washerId = amenityMap.get('Máy giặt chung');
  const parkingId = amenityMap.get('Chỗ để xe máy');
  const camId = amenityMap.get('Camera an ninh 24/7');

  const getAmenityConnect = (ids: (string | undefined)[]) => {
    return ids.filter((id): id is string => !!id).map((id) => ({ id }));
  };

  // ─── Property 1: Quận 5, TP.HCM (Gần ĐH Sư Phạm, ĐH Sài Gòn) ───
  let prop1 = await prisma.property.findFirst({
    where: { name: 'Trọ Xanh Sài Gòn 01' },
  });
  if (!prop1) {
    prop1 = await prisma.property.create({
      data: {
        name: 'Trọ Xanh Sài Gòn 01',
        description:
          'Khu trọ an ninh sinh viên, giờ giấc tự do, ngay gần ĐH Sư Phạm và ĐH Sài Gòn. Có bảo vệ 24/24, wifi tốc độ cao toàn tòa nhà, chỗ để xe miễn phí.',
        address: '123/45 Đường Nguyễn Tri Phương',
        ward: 'Phường 7',
        district: 'Quận 5',
        province: 'TP. Hồ Chí Minh',
        latitude: 10.7554,
        longitude: 106.6661,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let room101 = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop1.id, roomNumber: '101' },
    },
  });
  if (!room101) {
    room101 = await prisma.room.create({
      data: {
        propertyId: prop1.id,
        roomNumber: '101',
        floor: 1,
        area: 25.5,
        maxOccupants: 2,
        roomType: RoomType.STUDIO,
        rentalType: RentalType.PRIVATE,
        amenities: {
          connect: getAmenityConnect([
            wifiId, acId, wcId, mezzanineId, parkingId,
          ]),
        },
      },
    });
  }

  let listing1 = await prisma.listing.findFirst({
    where: { roomId: room101.id },
  });
  if (!listing1) {
    listing1 = await prisma.listing.create({
      data: {
        roomId: room101.id,
        posterId: testOwner.id,
        title: 'Phòng studio full nội thất Quận 5 gần ĐH Sư Phạm, ĐH Sài Gòn',
        description:
          'Phòng mới sơn sửa 2026, đầy đủ máy lạnh Daikin, wifi tốc độ cao 100Mbps, có gác lửng rộng rãi và ban công thoáng mát nhìn ra đường. Điện giá nhà nước 3.500đ/kWh, nước 25.000đ/m³. Giờ giấc tự do, không chung chủ. Cách cổng ĐH Sư Phạm 300m đi bộ.',
        rentalPrice: 3800000,
        deposit: 3800000,
        availableFrom: new Date('2026-10-01T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 3,
        vipTier: ListingPackageTier.VIP_DIAMOND,
        packageExpiredAt: new Date(Date.now() + 30 * 86400000),
        isVerified: true,
        verifiedAt: new Date(),
        images: {
          create: [
            { imageUrl: IMG.studio_q5, isCover: true, sortOrder: 0 },
            { imageUrl: IMG.bathroom, isCover: false, sortOrder: 1 },
            { imageUrl: IMG.building_exterior, isCover: false, sortOrder: 2 },
          ],
        },
      },
    });
  }

  // ─── Property 2: Bình Thạnh, TP.HCM (Gần ĐH Hutech, Giao thông Vận tải) ───
  let prop2 = await prisma.property.findFirst({
    where: { name: 'The Youth Hub Bình Thạnh' },
  });
  if (!prop2) {
    prop2 = await prisma.property.create({
      data: {
        name: 'The Youth Hub Bình Thạnh',
        description:
          'Ký túc xá cao cấp & Sleepbox riêng tư cho sinh viên Hutech, Giao Thông Vận Tải, Ngoại Thương. Mô hình co-living hiện đại, khóa thẻ từ, bao trọn gói điện nước wifi.',
        address: '475/24 Đường Điện Biên Phủ',
        ward: 'Phường 25',
        district: 'Quận Bình Thạnh',
        province: 'TP. Hồ Chí Minh',
        latitude: 10.8016,
        longitude: 106.7143,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let roomB1 = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop2.id, roomNumber: 'B102' },
    },
  });
  if (!roomB1) {
    roomB1 = await prisma.room.create({
      data: {
        propertyId: prop2.id,
        roomNumber: 'B102',
        floor: 1,
        area: 12.0,
        maxOccupants: 1,
        roomType: RoomType.SLEEPBOX,
        rentalType: RentalType.SHARED,
        amenities: {
          connect: getAmenityConnect([
            wifiId, acId, smartLockId, washerId, camId,
          ]),
        },
      },
    });
  }

  let listing2 = await prisma.listing.findFirst({
    where: { roomId: roomB1.id },
  });
  if (!listing2) {
    listing2 = await prisma.listing.create({
      data: {
        roomId: roomB1.id,
        posterId: testOwner.id,
        title:
          'Sleepbox cao cấp máy lạnh 24/7 kế bên ĐH Hutech, ngã tư Hàng Xanh',
        description:
          'Mô hình box riêng tư, khóa thẻ từ cá nhân, bao trọn gói điện nước wifi máy giặt. Có kệ sách, đèn đọc, ổ cắm USB. Khu vực chung có bếp, tủ lạnh, máy giặt. Rất phù hợp sinh viên năm nhất tiết kiệm chi phí. Cách cổng Hutech 200m.',
        rentalPrice: 1800000,
        deposit: 1000000,
        availableFrom: new Date('2026-09-15T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 3,
        vipTier: ListingPackageTier.VIP_DIAMOND,
        packageExpiredAt: new Date(Date.now() + 30 * 86400000),
        isVerified: false,
        images: {
          create: [
            { imageUrl: IMG.sleepbox, isCover: true, sortOrder: 0 },
          ],
        },
      },
    });
  }

  // ─── Property 3: Quận 1, TP.HCM (Căn hộ mini trung tâm) ───
  let prop3 = await prisma.property.findFirst({
    where: { name: 'Bùi Viện Central Apartments' },
  });
  if (!prop3) {
    prop3 = await prisma.property.create({
      data: {
        name: 'Bùi Viện Central Apartments',
        description:
          'Tòa nhà căn hộ dịch vụ cao cấp ngay trung tâm Quận 1, thang máy, bảo vệ 24/24. View Bitexco Financial Tower.',
        address: '185/12 Đường Bùi Viện',
        ward: 'Phường Phạm Ngũ Lão',
        district: 'Quận 1',
        province: 'TP. Hồ Chí Minh',
        latitude: 10.7675,
        longitude: 106.6934,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let roomC3 = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop3.id, roomNumber: '301' },
    },
  });
  if (!roomC3) {
    roomC3 = await prisma.room.create({
      data: {
        propertyId: prop3.id,
        roomNumber: '301',
        floor: 3,
        area: 38.0,
        maxOccupants: 3,
        roomType: RoomType.APARTMENT,
        rentalType: RentalType.PRIVATE,
        amenities: {
          connect: getAmenityConnect([
            wifiId, acId, wcId, elevatorId, fridgeId, smartLockId,
          ]),
        },
      },
    });
  }

  let listing3 = await prisma.listing.findFirst({
    where: { roomId: roomC3.id },
  });
  if (!listing3) {
    listing3 = await prisma.listing.create({
      data: {
        roomId: roomC3.id,
        posterId: testOwner.id,
        title: 'Căn hộ mini 1PN cao cấp Quận 1 view Bitexco — full nội thất',
        description:
          'Trang bị TV Samsung 43 inch, tủ lạnh LG, bếp từ riêng, máy giặt riêng, thang máy. Bao gồm dọn phòng 2 lần/tuần. Khu dân trí cao, an ninh tuyệt đối. Phù hợp cặp đôi hoặc nhóm 2-3 người share phòng. Gần chợ Bến Thành 500m.',
        rentalPrice: 6500000,
        deposit: 6500000,
        availableFrom: new Date('2026-10-01T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 2,
        vipTier: ListingPackageTier.VIP_GOLD,
        packageExpiredAt: new Date(Date.now() + 30 * 86400000),
        isVerified: true,
        verifiedAt: new Date(),
        images: {
          create: [
            { imageUrl: IMG.apartment_q1, isCover: true, sortOrder: 0 },
            { imageUrl: IMG.kitchen, isCover: false, sortOrder: 1 },
            { imageUrl: IMG.bathroom, isCover: false, sortOrder: 2 },
          ],
        },
      },
    });
  }

  // ─── Property 4: Cầu Giấy, Hà Nội (Gần ĐH Quốc Gia HN) ───
  let prop4 = await prisma.property.findFirst({
    where: { name: 'Nhà trọ Sinh viên Cầu Giấy' },
  });
  if (!prop4) {
    prop4 = await prisma.property.create({
      data: {
        name: 'Nhà trọ Sinh viên Cầu Giấy',
        description:
          'Phòng trọ giá tốt ngõ rộng ô tô vào, gần ĐH Quốc Gia Hà Nội và ĐH Thương Mại. Điện nước giá dân, camera an ninh.',
        address: '68/15 Đường Xuân Thủy',
        ward: 'Phường Dịch Vọng Hậu',
        district: 'Quận Cầu Giấy',
        province: 'Hà Nội',
        latitude: 21.0368,
        longitude: 105.7831,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let roomHN = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop4.id, roomNumber: '202' },
    },
  });
  if (!roomHN) {
    roomHN = await prisma.room.create({
      data: {
        propertyId: prop4.id,
        roomNumber: '202',
        floor: 2,
        area: 22.0,
        maxOccupants: 2,
        roomType: RoomType.HOUSE,
        rentalType: RentalType.PRIVATE,
        amenities: {
          connect: getAmenityConnect([wifiId, acId, wcId, parkingId, camId]),
        },
      },
    });
  }

  let listing4 = await prisma.listing.findFirst({
    where: { roomId: roomHN.id },
  });
  if (!listing4) {
    listing4 = await prisma.listing.create({
      data: {
        roomId: roomHN.id,
        posterId: testOwner.id,
        title: 'Phòng trọ khép kín Xuân Thủy — Cầu Giấy, giá sinh viên chỉ 3.2 triệu',
        description:
          'Vệ sinh khép kín, có điều hòa Panasonic, bình nóng lạnh Ariston, camera an ninh 24/7, không chung chủ. Điện 3.500đ/kWh, nước 30.000đ/m³. Ngõ rộng 5m ô tô vào tận nơi. Cách cổng ĐHQG Hà Nội 400m, gần bến xe buýt Xuân Thủy.',
        rentalPrice: 3200000,
        deposit: 3200000,
        availableFrom: new Date('2026-10-01T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 2,
        vipTier: ListingPackageTier.VIP_GOLD,
        packageExpiredAt: new Date(Date.now() + 30 * 86400000),
        isVerified: false,
        images: {
          create: [
            { imageUrl: IMG.room_hanoi, isCover: true, sortOrder: 0 },
            { imageUrl: IMG.bathroom, isCover: false, sortOrder: 1 },
          ],
        },
      },
    });
  }

  // ─── Property 5: Thủ Đức, TP.HCM (Gần ĐH Bách Khoa, KHTN, KHXH) ───
  let prop5 = await prisma.property.findFirst({
    where: { name: 'HomeStay Làng Đại Học Thủ Đức' },
  });
  if (!prop5) {
    prop5 = await prisma.property.create({
      data: {
        name: 'HomeStay Làng Đại Học Thủ Đức',
        description:
          'Phòng trọ cao cấp ngay Làng Đại Học, thiết kế hiện đại kiểu gác lửng. Gần ĐH Bách Khoa, KHTN, KHXH-NV, Nông Lâm. Có thang máy, máy giặt chung.',
        address: '12/8 Đường Tô Vĩnh Diện',
        ward: 'Phường Đông Hòa',
        district: 'Thành phố Thủ Đức',
        province: 'TP. Hồ Chí Minh',
        latitude: 10.8744,
        longitude: 106.7992,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let roomTD = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop5.id, roomNumber: '405' },
    },
  });
  if (!roomTD) {
    roomTD = await prisma.room.create({
      data: {
        propertyId: prop5.id,
        roomNumber: '405',
        floor: 4,
        area: 20.0,
        maxOccupants: 2,
        roomType: RoomType.STUDIO,
        rentalType: RentalType.PRIVATE,
        amenities: {
          connect: getAmenityConnect([
            wifiId, acId, wcId, mezzanineId, elevatorId, parkingId,
          ]),
        },
      },
    });
  }

  let listing5 = await prisma.listing.findFirst({
    where: { roomId: roomTD.id },
  });
  if (!listing5) {
    listing5 = await prisma.listing.create({
      data: {
        roomId: roomTD.id,
        posterId: testOwner.id,
        title: 'Phòng gác lửng mới xây gần Làng ĐH Thủ Đức — 2.8 triệu có máy lạnh',
        description:
          'Phòng mới xây tháng 6/2026, thiết kế gác lửng thoáng cao 3.6m. Có máy lạnh, bình nóng lạnh, WC khép kín. Tầng 4 có thang máy, view thoáng. Điện 3.800đ/kWh, nước 25.000đ/m³. Gần cổng sau ĐH Bách Khoa 500m. Wifi 100Mbps miễn phí.',
        rentalPrice: 2800000,
        deposit: 2800000,
        availableFrom: new Date('2026-09-20T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 1,
        vipTier: ListingPackageTier.VIP_SILVER,
        packageExpiredAt: new Date(Date.now() + 30 * 86400000),
        isVerified: true,
        verifiedAt: new Date(),
        images: {
          create: [
            { imageUrl: IMG.room_thuduc, isCover: true, sortOrder: 0 },
            { imageUrl: IMG.bathroom, isCover: false, sortOrder: 1 },
          ],
        },
      },
    });
  }

  // ─── Property 6: Tân Bình, TP.HCM (Gần sân bay, ĐH Bách Khoa CS Lý Thường Kiệt) ───
  let prop6 = await prisma.property.findFirst({
    where: { name: 'KTX Bách Khoa Tân Bình' },
  });
  if (!prop6) {
    prop6 = await prisma.property.create({
      data: {
        name: 'KTX Bách Khoa Tân Bình',
        description:
          'Ký túc xá tư nhân cho sinh viên, phòng đôi chia sẻ giá rẻ, gần cơ sở Lý Thường Kiệt ĐH Bách Khoa. Thuận tiện di chuyển bằng xe buýt.',
        address: '287/5 Đường Hoàng Hoa Thám',
        ward: 'Phường 6',
        district: 'Quận Tân Bình',
        province: 'TP. Hồ Chí Minh',
        latitude: 10.8023,
        longitude: 106.6532,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let roomTB = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop6.id, roomNumber: 'A201' },
    },
  });
  if (!roomTB) {
    roomTB = await prisma.room.create({
      data: {
        propertyId: prop6.id,
        roomNumber: 'A201',
        floor: 2,
        area: 30.0,
        maxOccupants: 2,
        roomType: RoomType.DORMITORY,
        rentalType: RentalType.SHARED,
        amenities: {
          connect: getAmenityConnect([wifiId, acId, washerId, parkingId, camId]),
        },
      },
    });
  }

  let listing6 = await prisma.listing.findFirst({
    where: { roomId: roomTB.id },
  });
  if (!listing6) {
    listing6 = await prisma.listing.create({
      data: {
        roomId: roomTB.id,
        posterId: testOwner.id,
        title: 'Phòng đôi KTX tư nhân Tân Bình — 1.5 triệu/người, bao điện nước wifi',
        description:
          'Phòng 2 giường đơn, 2 bàn học, tủ quần áo riêng. Bao trọn gói điện nước wifi máy giặt. Có camera an ninh, bảo vệ. Cách ĐH Bách Khoa (CS Lý Thường Kiệt) 1km, có xe buýt 65 đi thẳng. Phù hợp sinh viên muốn tiết kiệm, ở ghép bạn bè.',
        rentalPrice: 1500000,
        deposit: 1500000,
        availableFrom: new Date('2026-09-15T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 1,
        vipTier: ListingPackageTier.VIP_SILVER,
        packageExpiredAt: new Date(Date.now() + 30 * 86400000),
        isVerified: false,
        images: {
          create: [
            { imageUrl: IMG.room_tanbinh, isCover: true, sortOrder: 0 },
          ],
        },
      },
    });
  }

  // ─── Property 7: Gò Vấp, TP.HCM (Gần ĐH Công Nghiệp, ĐH Mở) ───
  let prop7 = await prisma.property.findFirst({
    where: { name: 'An Phúc Residence Gò Vấp' },
  });
  if (!prop7) {
    prop7 = await prisma.property.create({
      data: {
        name: 'An Phúc Residence Gò Vấp',
        description:
          'Nhà trọ mới xây 2025, full nội thất, có bếp riêng. Gần ĐH Công Nghiệp TP.HCM và ĐH Mở. Khu vực an ninh, yên tĩnh.',
        address: '55/3 Đường Quang Trung',
        ward: 'Phường 10',
        district: 'Quận Gò Vấp',
        province: 'TP. Hồ Chí Minh',
        latitude: 10.8368,
        longitude: 106.6499,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let roomGV = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop7.id, roomNumber: '302' },
    },
  });
  if (!roomGV) {
    roomGV = await prisma.room.create({
      data: {
        propertyId: prop7.id,
        roomNumber: '302',
        floor: 3,
        area: 28.0,
        maxOccupants: 2,
        roomType: RoomType.STUDIO,
        rentalType: RentalType.PRIVATE,
        amenities: {
          connect: getAmenityConnect([
            wifiId, acId, wcId, fridgeId, parkingId, camId,
          ]),
        },
      },
    });
  }

  let listing7 = await prisma.listing.findFirst({
    where: { roomId: roomGV.id },
  });
  if (!listing7) {
    listing7 = await prisma.listing.create({
      data: {
        roomId: roomGV.id,
        posterId: testOwner.id,
        title: 'Studio mới xây Gò Vấp có bếp riêng, tủ lạnh — gần ĐH Công Nghiệp',
        description:
          'Phòng 28m², trang bị đầy đủ: máy lạnh Daikin, tủ lạnh mini Aqua, bếp riêng kèm hút mùi, WC khép kín nóng lạnh, tủ quần áo. Điện giá nhà nước, nước 20.000đ/m³. Gần chợ Gò Vấp, siêu thị Co.opmart. Cách ĐH Công Nghiệp 1.2km.',
        rentalPrice: 3500000,
        deposit: 3500000,
        availableFrom: new Date('2026-10-01T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 0,
        vipTier: ListingPackageTier.NORMAL,
        isVerified: true,
        verifiedAt: new Date(),
        images: {
          create: [
            { imageUrl: IMG.studio_q5, isCover: true, sortOrder: 0 },
            { imageUrl: IMG.kitchen, isCover: false, sortOrder: 1 },
            { imageUrl: IMG.bathroom, isCover: false, sortOrder: 2 },
            { imageUrl: IMG.building_exterior, isCover: false, sortOrder: 3 },
          ],
        },
      },
    });
  }

  // ─── Property 8: Hà Đông, Hà Nội (Gần ĐH Kiến Trúc, Học viện An ninh) ───
  let prop8 = await prisma.property.findFirst({
    where: { name: 'Nhà trọ Thịnh Quang Hà Đông' },
  });
  if (!prop8) {
    prop8 = await prisma.property.create({
      data: {
        name: 'Nhà trọ Thịnh Quang Hà Đông',
        description:
          'Phòng trọ giá rẻ khu Hà Đông, gần ĐH Kiến Trúc Hà Nội, Học viện An ninh Nhân dân. Ngõ rộng, gần đường lớn.',
        address: '35 Ngõ 42 Đường Tô Hiệu',
        ward: 'Phường Hà Cầu',
        district: 'Quận Hà Đông',
        province: 'Hà Nội',
        latitude: 20.9716,
        longitude: 105.7847,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  let roomHD = await prisma.room.findUnique({
    where: {
      propertyId_roomNumber: { propertyId: prop8.id, roomNumber: '103' },
    },
  });
  if (!roomHD) {
    roomHD = await prisma.room.create({
      data: {
        propertyId: prop8.id,
        roomNumber: '103',
        floor: 1,
        area: 18.0,
        maxOccupants: 1,
        roomType: RoomType.HOUSE,
        rentalType: RentalType.PRIVATE,
        amenities: {
          connect: getAmenityConnect([wifiId, wcId, parkingId]),
        },
      },
    });
  }

  let listing8 = await prisma.listing.findFirst({
    where: { roomId: roomHD.id },
  });
  if (!listing8) {
    listing8 = await prisma.listing.create({
      data: {
        roomId: roomHD.id,
        posterId: testOwner.id,
        title: 'Phòng trọ giá rẻ Hà Đông chỉ 1.8 triệu — gần ĐH Kiến Trúc HN',
        description:
          'Phòng 18m² tầng trệt, WC khép kín, wifi miễn phí. Không máy lạnh (phù hợp lắp thêm). Điện 3.500đ/kWh, nước 25.000đ/m³. Ngõ rộng 4m, để xe miễn phí trong sân. Cách ĐH Kiến Trúc Hà Nội 800m, gần bến xe buýt Tô Hiệu.',
        rentalPrice: 1800000,
        deposit: 1800000,
        availableFrom: new Date('2026-09-20T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        priorityLevel: 0,
        vipTier: ListingPackageTier.NORMAL,
        isVerified: false,
        images: {
          create: [
            { imageUrl: IMG.room_hanoi, isCover: true, sortOrder: 0 },
          ],
        },
      },
    });
  }

  console.log(
    `✅ Seeded 8 diverse properties & listings across HCM and Hanoi.`,
  );

  // Attach active VIP purchases for showcase listings 1-6
  const diamondPkg = await prisma.listingPackage.findUnique({ where: { code: 'VIP_DIAMOND' } });
  const goldPkg = await prisma.listingPackage.findUnique({ where: { code: 'VIP_GOLD' } });
  const silverPkg = await prisma.listingPackage.findUnique({ where: { code: 'VIP_SILVER' } });
  const purchaseNow = new Date();
  const purchaseExp = new Date(Date.now() + 30 * 86400000);

  if (diamondPkg) {
    if (listing1) {
      await prisma.listingPackagePurchase.create({
        data: {
          listingId: listing1.id,
          listingPackageId: diamondPkg.id,
          daysCount: 30,
          pricePaid: Number(diamondPkg.dailyPrice) * 30,
          startedAt: purchaseNow,
          expiredAt: purchaseExp,
          status: 'ACTIVE',
        },
      });
    }
    if (listing2) {
      await prisma.listingPackagePurchase.create({
        data: {
          listingId: listing2.id,
          listingPackageId: diamondPkg.id,
          daysCount: 30,
          pricePaid: Number(diamondPkg.dailyPrice) * 30,
          startedAt: purchaseNow,
          expiredAt: purchaseExp,
          status: 'ACTIVE',
        },
      });
    }
  }
  if (goldPkg) {
    if (listing3) {
      await prisma.listingPackagePurchase.create({
        data: {
          listingId: listing3.id,
          listingPackageId: goldPkg.id,
          daysCount: 30,
          pricePaid: Number(goldPkg.dailyPrice) * 30,
          startedAt: purchaseNow,
          expiredAt: purchaseExp,
          status: 'ACTIVE',
        },
      });
    }
    if (listing4) {
      await prisma.listingPackagePurchase.create({
        data: {
          listingId: listing4.id,
          listingPackageId: goldPkg.id,
          daysCount: 30,
          pricePaid: Number(goldPkg.dailyPrice) * 30,
          startedAt: purchaseNow,
          expiredAt: purchaseExp,
          status: 'ACTIVE',
        },
      });
    }
  }
  if (silverPkg) {
    if (listing5) {
      await prisma.listingPackagePurchase.create({
        data: {
          listingId: listing5.id,
          listingPackageId: silverPkg.id,
          daysCount: 30,
          pricePaid: Number(silverPkg.dailyPrice) * 30,
          startedAt: purchaseNow,
          expiredAt: purchaseExp,
          status: 'ACTIVE',
        },
      });
    }
    if (listing6) {
      await prisma.listingPackagePurchase.create({
        data: {
          listingId: listing6.id,
          listingPackageId: silverPkg.id,
          daysCount: 30,
          pricePaid: Number(silverPkg.dailyPrice) * 30,
          startedAt: purchaseNow,
          expiredAt: purchaseExp,
          status: 'ACTIVE',
        },
      });
    }
  }

  // ==========================================
  // 6b. BULK SEED — ~120 PROPERTIES / ROOMS / LISTINGS
  //     (Factory pattern via seed-data.ts)
  // ==========================================
  const bulkProperties = generateBulkProperties();
  const allListingIds: string[] = []; // collect for interactions later

  // Include existing listing IDs
  if (listing1) allListingIds.push(listing1.id);
  if (listing2) allListingIds.push(listing2.id);
  if (listing3) allListingIds.push(listing3.id);
  if (listing4) allListingIds.push(listing4.id);
  if (listing5) allListingIds.push(listing5.id);
  if (listing6) allListingIds.push(listing6.id);
  if (listing7) allListingIds.push(listing7.id);
  if (listing8) allListingIds.push(listing8.id);

  let bulkPropCount = 0;
  let bulkRoomCount = 0;
  let bulkListingCount = 0;

  for (const propData of bulkProperties) {
    // Create or find property
    let property = await prisma.property.findFirst({
      where: { name: propData.name },
    });
    if (!property) {
      property = await prisma.property.create({
        data: {
          name: propData.name,
          description: propData.description,
          address: propData.address,
          ward: propData.ward,
          district: propData.district,
          province: propData.province,
          latitude: propData.latitude,
          longitude: propData.longitude,
          status: PropertyStatus.ACTIVE,
          ownerId: ownerIds[propData.ownerIndex % ownerIds.length],
        },
      });
      bulkPropCount++;
    }

    // Create rooms & listings
    for (const roomData of propData.rooms) {
      let room = await prisma.room.findUnique({
        where: {
          propertyId_roomNumber: {
            propertyId: property.id,
            roomNumber: roomData.roomNumber,
          },
        },
      });
      if (!room) {
        const amenityConnect = roomData.amenityNames
          .map((name) => amenityMap.get(name))
          .filter((id): id is string => !!id)
          .map((id) => ({ id }));

        room = await prisma.room.create({
          data: {
            propertyId: property.id,
            roomNumber: roomData.roomNumber,
            floor: roomData.floor,
            area: roomData.area,
            maxOccupants: roomData.maxOccupants,
            roomType: roomData.roomType,
            rentalType: roomData.rentalType,
            amenities: { connect: amenityConnect },
          },
        });
        bulkRoomCount++;
      }

      // Create listing if room has one
      if (roomData.listing) {
        let listing = await prisma.listing.findFirst({
          where: { roomId: room.id },
        });
        if (!listing) {
          listing = await prisma.listing.create({
            data: {
              roomId: room.id,
              posterId: ownerIds[propData.ownerIndex % ownerIds.length],
              title: roomData.listing.title,
              description: roomData.listing.description,
              rentalPrice: roomData.listing.rentalPrice,
              deposit: roomData.listing.deposit,
              electricityPrice: roomData.listing.electricityPrice ?? null,
              waterPrice: roomData.listing.waterPrice ?? null,
              internetPrice: roomData.listing.internetPrice ?? null,
              availableFrom: roomData.listing.availableFrom,
              status: roomData.listing.status,
              publishedAt:
                roomData.listing.status === ListingStatus.PUBLISHED
                  ? new Date()
                  : null,
              priorityLevel: roomData.listing.priorityLevel,
              vipTier: roomData.listing.vipTier,
              packageExpiredAt: roomData.listing.packageExpiredAt,
              isVerified: bulkListingCount % 4 !== 0,
              verifiedAt: bulkListingCount % 4 !== 0 ? new Date() : null,
              images: {
                create: roomData.listing.images,
              },
            },
          });
          bulkListingCount++;
        }
        allListingIds.push(listing.id);
      }
    }
  }
  console.log(
    `✅ Bulk seeded: ${bulkPropCount} properties, ${bulkRoomCount} rooms, ${bulkListingCount} listings.`,
  );
  console.log(`📊 Total listings in system: ${allListingIds.length}`);

  // ==========================================
  // 6.5 USER ACCOUNT & WALLET FOR TRAN PHONG (Clean slate - no demo listings)
  // ==========================================
  const tranPhongUser = await prisma.user.upsert({
    where: { email: 'trandiphong004@gmail.com' },
    update: {
      fullName: 'Tran Phong',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'trandiphong004@gmail.com',
      fullName: 'Tran Phong',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  await prisma.wallet.upsert({
    where: { userId: tranPhongUser.id },
    update: { status: WalletStatus.ACTIVE },
    create: {
      userId: tranPhongUser.id,
      balance: 8000000,
      status: WalletStatus.ACTIVE,
    },
  });

  // Clean up any test dummy phone/authIdentity if previously added, keeping Tran Phong as a clean slate (e.g. Google OAuth user, phone is optional)
  await prisma.authIdentity.deleteMany({
    where: { userId: tranPhongUser.id, providerUserId: '0909999999' },
  });
  await prisma.phoneNumber.deleteMany({
    where: { userId: tranPhongUser.id, number: '0909999999' },
  });

  // ==========================================
  // 6.6 SEED SPECIAL TEST PERSONAS: HYBRID (1 LISTING) & EXPIRED LISTING
  // ==========================================
  // 1. Lê Hoàng Long: Sinh viên cần tìm 1 bạn nam ở ghép (Có đúng 1 tin đang PUBLISHED)
  const longLe = await prisma.user.findUnique({ where: { email: 'long.le@student.vn' } });
  if (longLe) {
    let propLong = await prisma.property.findFirst({
      where: { name: 'Căn hộ mini ở ghép - Lê Hoàng Long' },
    });
    if (!propLong) {
      propLong = await prisma.property.create({
        data: {
          name: 'Căn hộ mini ở ghép - Lê Hoàng Long',
          description: 'Căn hộ mini tầng 3, giờ giấc tự do, cần tìm bạn nam ở ghép chia tiền phòng.',
          address: '45/12 Đường Nguyễn Thị Minh Khai',
          ward: 'Phường Bến Nghé',
          district: 'Quận 1',
          province: 'TP. Hồ Chí Minh',
          latitude: 10.7836,
          longitude: 106.7001,
          status: PropertyStatus.ACTIVE,
          ownerId: longLe.id,
        },
      });
    }

    let roomLong = await prisma.room.findFirst({
      where: { propertyId: propLong.id },
    });
    if (!roomLong) {
      roomLong = await prisma.room.create({
        data: {
          propertyId: propLong.id,
          roomNumber: 'P.302',
          floor: 3,
          area: 25.0,
          maxOccupants: 2,
          roomType: RoomType.STUDIO,
          rentalType: RentalType.SHARED,
          amenities: {
            connect: getAmenityConnect([wifiId, acId, wcId, mezzanineId]),
          },
        },
      });
    }

    let listingLong = await prisma.listing.findFirst({
      where: { roomId: roomLong.id },
    });
    if (!listingLong) {
      listingLong = await prisma.listing.create({
        data: {
          roomId: roomLong.id,
          posterId: longLe.id,
          title: '[Ở ghép] Tìm 1 bạn nam ở ghép căn hộ mini gác lửng Quận 1 - chỉ 1.6tr',
          description:
            'Mình là sinh viên năm 3 cần tìm 1 bạn nam ở ghép đàng hoàng, sạch sẽ, không hút thuốc. Phòng có sẵn máy lạnh, gác lửng, tủ lạnh, wifi. Tiền phòng 3.2tr chia đôi mỗi người 1.6tr/tháng. Điện nước tính theo giá nhà nước.',
          rentalPrice: 1600000,
          deposit: 1600000,
          electricityPrice: 3500,
          waterPrice: 20000,
          internetPrice: 50000,
          availableFrom: new Date('2026-10-01T00:00:00.000Z'),
          status: ListingStatus.PUBLISHED,
          publishedAt: new Date(),
          priorityLevel: 0,
          vipTier: ListingPackageTier.NORMAL,
          isVerified: true,
          verifiedAt: new Date(),
          images: {
            create: [
              { imageUrl: IMG.studio_q5, isCover: true, sortOrder: 0 },
              { imageUrl: IMG.bathroom, isCover: false, sortOrder: 1 },
            ],
          },
        },
      });
      allListingIds.push(listingLong.id);
    }
    console.log(`✅ Seeded 1 active shared room listing for hybrid renter: Lê Hoàng Long (${longLe.email})`);
  }

  // 2. Trần Thị Hương: Sinh viên đã nhượng phòng xong (Tin đã EXPIRED)
  const huongTran = await prisma.user.findUnique({ where: { email: 'huong.tran@student.vn' } });
  if (huongTran) {
    let propHuong = await prisma.property.findFirst({
      where: { name: 'Phòng trọ cũ - Trần Thị Hương' },
    });
    if (!propHuong) {
      propHuong = await prisma.property.create({
        data: {
          name: 'Phòng trọ cũ - Trần Thị Hương',
          description: 'Phòng trọ sinh viên đã nhượng lại cọc thành công.',
          address: '88 Đường Sư Vạn Hạnh',
          ward: 'Phường 12',
          district: 'Quận 10',
          province: 'TP. Hồ Chí Minh',
          latitude: 10.7725,
          longitude: 106.6698,
          status: PropertyStatus.ACTIVE,
          ownerId: huongTran.id,
        },
      });
    }

    let roomHuong = await prisma.room.findFirst({
      where: { propertyId: propHuong.id },
    });
    if (!roomHuong) {
      roomHuong = await prisma.room.create({
        data: {
          propertyId: propHuong.id,
          roomNumber: 'P.201',
          floor: 2,
          area: 20.0,
          maxOccupants: 1,
          roomType: RoomType.HOUSE,
          rentalType: RentalType.PRIVATE,
          amenities: {
            connect: getAmenityConnect([wifiId, wcId, parkingId]),
          },
        },
      });
    }

    let listingHuong = await prisma.listing.findFirst({
      where: { roomId: roomHuong.id },
    });
    if (!listingHuong) {
      listingHuong = await prisma.listing.create({
        data: {
          roomId: roomHuong.id,
          posterId: huongTran.id,
          title: '[Đã nhượng] Pass lại cọc phòng trọ 20m² gần ĐH Bách Khoa Q10',
          description: 'Phòng đã có bạn nhận cọc và chuyển vào ở. Cảm ơn Trọ Mate!',
          rentalPrice: 2400000,
          deposit: 2400000,
          availableFrom: new Date('2026-08-01T00:00:00.000Z'),
          status: ListingStatus.EXPIRED,
          publishedAt: new Date(Date.now() - 60 * 86400000),
          expiredAt: new Date(Date.now() - 5 * 86400000),
          priorityLevel: 0,
          vipTier: ListingPackageTier.NORMAL,
          isVerified: false,
          images: {
            create: [
              { imageUrl: IMG.room_tanbinh, isCover: true, sortOrder: 0 },
            ],
          },
        },
      });
    }
    console.log(`✅ Seeded 1 expired sublease listing for tenant: Trần Thị Hương (${huongTran.email})`);
  }

  // 3. Lê Minh Tuấn: Chủ trọ có số dư ví 0đ (để test nạp tiền khi mua gói VIP)
  const tuanLe = await prisma.user.findUnique({ where: { email: 'le.tuan@tromate.vn' } });
  if (tuanLe) {
    await prisma.wallet.update({
      where: { userId: tuanLe.id },
      data: { balance: 0 },
    });
  }

  // ==========================================
  // 7. SEED INTERACTION & VIEWING APPOINTMENT (Lịch hẹn mẫu)
  // ==========================================
  // 7.0 Defensive Cleanup: Remove invalid self-leads and test residue
  const allExistingLeads = await prisma.lead.findMany({
    include: { listing: { select: { posterId: true } } },
  });
  const invalidSelfLeadIds = allExistingLeads
    .filter((l) => l.userId === l.listing.posterId)
    .map((l) => l.id);
  if (invalidSelfLeadIds.length > 0) {
    await prisma.lead.deleteMany({
      where: { id: { in: invalidSelfLeadIds } },
    });
    console.log(`🧹 Cleaned up ${invalidSelfLeadIds.length} invalid self-leads.`);
  }

  // Clean up any test leads where landlord testOwner was recorded as a renter
  const landlordRenterLeads = await prisma.lead.findMany({
    where: { userId: testOwner.id },
  });
  if (landlordRenterLeads.length > 0) {
    await prisma.lead.deleteMany({
      where: { id: { in: landlordRenterLeads.map((l) => l.id) } },
    });
    console.log(`🧹 Cleaned up ${landlordRenterLeads.length} test leads where landlord was marked as renter.`);
  }

  if (listing1) {
    // 7.1 Tin đã lưu (Favorite)
    await prisma.favorite.upsert({
      where: {
        userId_listingId: {
          userId: testRenter.id,
          listingId: listing1.id,
        },
      },
      update: {},
      create: {
        userId: testRenter.id,
        listingId: listing1.id,
      },
    });

    // 7.2 Khách tiềm năng (Lead) & Lịch hẹn xem phòng (ViewingAppointment)
    const lead = await prisma.lead.upsert({
      where: {
        userId_listingId: {
          userId: testRenter.id,
          listingId: listing1.id,
        },
      },
      update: {
        status: LeadStatus.NEW,
        lastInteractionAt: new Date(),
        note: 'Khách quan tâm phòng 101, muốn xem phòng vào cuối tuần.',
      },
      create: {
        userId: testRenter.id,
        listingId: listing1.id,
        label: 'Sinh viên ĐH Sư Phạm',
        note: 'Khách quan tâm phòng 101, muốn xem phòng vào cuối tuần.',
        status: LeadStatus.NEW,
      },
    });

    await prisma.viewingAppointment.deleteMany({
      where: { leadId: lead.id },
    });

    const tomorrowAfternoon = new Date();
    tomorrowAfternoon.setDate(tomorrowAfternoon.getDate() + 1);
    tomorrowAfternoon.setHours(15, 30, 0, 0);

    await prisma.viewingAppointment.create({
      data: {
        leadId: lead.id,
        scheduledAt: tomorrowAfternoon,
        status: ViewingAppointmentStatus.PENDING,
        note: 'Hẹn gặp lúc 15h30 chiều mai tại nhà xe khu trọ.',
      },
    });
    console.log(
      `✅ Seeded sample viewing appointment for Renter -> Landlord.`,
    );

    // 7.2b Seed diverse leads & appointments for Nguyễn Văn Chủ Trọ (Owner)
    const sampleLeadsConfig = [
      {
        listing: listing2,
        renterIdx: 1,
        label: 'Sinh viên ĐH Hutech',
        note: 'Muốn thuê sleepbox ở ngay đầu tháng sau.',
        status: ViewingAppointmentStatus.CONFIRMED,
        leadStatus: LeadStatus.APPOINTMENT,
        dayOffset: 1,
        hour: 9,
        minute: 30,
        apptNote: 'Chủ trọ đã xác nhận, hẹn đón ở sảnh tầng trệt lúc 09:30 ngày mai.',
      },
      {
        listing: listing3,
        renterIdx: 2,
        label: 'Chuyên viên tài chính Q1',
        note: 'Tìm căn hộ 1PN cao cấp gần trung tâm.',
        status: ViewingAppointmentStatus.COMPLETED,
        leadStatus: LeadStatus.RENTED,
        dayOffset: -2,
        hour: 14,
        minute: 0,
        apptNote: 'Khách đã xem phòng lúc 14:00 hôm kia, rất hài lòng về nội thất và đã chốt thuê phòng.',
      },
      {
        listing: listing4,
        renterIdx: 3,
        label: 'Sinh viên ĐH Quốc Gia HN',
        note: 'Phòng khép kín sạch sẽ, có máy giặt riêng.',
        status: ViewingAppointmentStatus.PENDING,
        leadStatus: LeadStatus.NEW,
        dayOffset: 2,
        hour: 16,
        minute: 0,
        apptNote: 'Hẹn xem vào lúc 16:00 chiều.',
      },
      {
        listing: listing5,
        renterIdx: 4,
        label: 'Kỹ sư phần mềm Q9 / Thủ Đức',
        note: 'Cần phòng gác lửng thoáng mát có chỗ đậu xe máy.',
        status: ViewingAppointmentStatus.CONFIRMED,
        leadStatus: LeadStatus.APPOINTMENT,
        dayOffset: 1,
        hour: 10,
        minute: 0,
        apptNote: 'Hẹn gặp lúc 10:00 sáng mai tại khu trọ Thủ Đức.',
      },
      {
        listing: listing6,
        renterIdx: 5,
        label: 'Nhân viên dịch vụ sân bay Tân Sơn Nhất',
        note: 'Tìm chỗ ở sạch sẽ, an ninh 24/7 gần Tân Bình.',
        status: ViewingAppointmentStatus.CANCELLED,
        leadStatus: LeadStatus.REJECTED,
        dayOffset: -1,
        hour: 17,
        minute: 30,
        apptNote: 'Khách bận lịch bay đột xuất nên đã báo hủy hẹn lúc 17:30 hôm qua.',
      },
      {
        listing: listing7,
        renterIdx: 6,
        label: 'Nhân viên văn phòng Quận 1',
        note: 'Chủ nhà đã gọi điện tư vấn chi tiết phòng trọ, khách hẹn cuối tuần xem lại tài chính.',
        status: null,
        leadStatus: LeadStatus.CONTACTED,
        dayOffset: 0,
        hour: 0,
        minute: 0,
        apptNote: '',
      },
    ];

    for (const item of sampleLeadsConfig) {
      if (!item.listing) continue;
      const rId = renterIds[item.renterIdx % renterIds.length];

      const ownerLead = await prisma.lead.upsert({
        where: {
          userId_listingId: {
            userId: rId,
            listingId: item.listing.id,
          },
        },
        update: {
          label: item.label,
          note: item.note,
          status: item.leadStatus,
          lastInteractionAt: new Date(),
        },
        create: {
          userId: rId,
          listingId: item.listing.id,
          label: item.label,
          note: item.note,
          status: item.leadStatus,
        },
      });

      // Ensure exactly 1 clean canonical appointment (or 0 if CONTACTED) per sample lead
      await prisma.viewingAppointment.deleteMany({
        where: { leadId: ownerLead.id },
      });

      if (item.status) {
        const apptDate = new Date();
        apptDate.setDate(apptDate.getDate() + item.dayOffset);
        apptDate.setHours(item.hour, item.minute, 0, 0);

        await prisma.viewingAppointment.create({
          data: {
            leadId: ownerLead.id,
            scheduledAt: apptDate,
            status: item.status,
            note: item.apptNote,
          },
        });
      }
    }

    // Clean up any stale test leads on testOwner's listings that aren't in canonical sample leads
    const canonicalLeadPairs = [
      { userId: testRenter.id, listingId: listing1.id },
      ...sampleLeadsConfig
        .map((c) => ({
          userId: renterIds[c.renterIdx % renterIds.length],
          listingId: c.listing?.id,
        }))
        .filter((p): p is { userId: string; listingId: string } => !!p.listingId),
    ];

    const ownerListingIds = [
      listing1.id,
      listing2?.id,
      listing3?.id,
      listing4?.id,
      listing5?.id,
      listing6?.id,
      listing7?.id,
      listing8?.id,
    ].filter((id): id is string => !!id);

    const allOwnerLeads = await prisma.lead.findMany({
      where: { listingId: { in: ownerListingIds } },
    });

    const staleLeadIds = allOwnerLeads
      .filter(
        (l) =>
          !canonicalLeadPairs.some(
            (cp) => cp.userId === l.userId && cp.listingId === l.listingId,
          ),
      )
      .map((l) => l.id);

    if (staleLeadIds.length > 0) {
      await prisma.lead.deleteMany({
        where: { id: { in: staleLeadIds } },
      });
      console.log(
        `🧹 Cleaned up ${staleLeadIds.length} non-canonical test leads on owner listings.`,
      );
    }

    console.log(`✅ Seeded ${sampleLeadsConfig.length} rich customer leads across all CRM statuses for Landlord Nguyễn Văn Chủ Trọ.`);


    // 7.3 Remaining domain samples make every read API immediately testable in Swagger.
    await prisma.userPreference.upsert({
      where: { userId: testRenter.id },
      update: {
        minPrice: 1500000,
        maxPrice: 5000000,
        preferredArea: 'Quận 5, TP.HCM',
      },
      create: {
        userId: testRenter.id,
        minPrice: 1500000,
        maxPrice: 5000000,
        preferredArea: 'Quận 5, TP.HCM',
        maxDistance: 5,
        occupants: 2,
        preferredRoomType: RoomType.STUDIO,
        preferredGender: GenderPreference.ANY,
      },
    });

    const interaction = await prisma.listingInteraction.findFirst({
      where: {
        userId: testRenter.id,
        listingId: listing1.id,
        type: InteractionType.VIEW,
      },
    });
    if (!interaction) {
      await prisma.listingInteraction.create({
        data: {
          userId: testRenter.id,
          listingId: listing1.id,
          type: InteractionType.VIEW,
          metadata: JSON.stringify({ source: 'seed' }),
        },
      });
    }

    const recommendation = await prisma.recommendation.findFirst({
      where: { userId: testRenter.id, listingId: listing1.id },
    });
    if (!recommendation) {
      await prisma.recommendation.create({
        data: {
          userId: testRenter.id,
          listingId: listing1.id,
          score: 0.95,
          reason: 'Phù hợp ngân sách và khu vực mong muốn',
          algorithmVersion: 'seed-v1',
          status: RecommendationStatus.ACTIVE,
        },
      });
    }

    const notification = await prisma.notification.findFirst({
      where: { userId: testRenter.id, referenceId: listing1.id },
    });
    if (!notification) {
      await prisma.notification.create({
        data: {
          userId: testRenter.id,
          type: NotificationType.LISTING,
          title: 'Tin đăng phù hợp với bạn',
          content: listing1.title,
          channel: NotificationChannel.IN_APP,
          referenceId: listing1.id,
        },
      });
    }

    const ownerNotification = await prisma.notification.findFirst({
      where: { userId: testOwner.id, referenceId: listing1.id },
    });
    if (!ownerNotification) {
      await prisma.notification.create({
        data: {
          userId: testOwner.id,
          type: NotificationType.LISTING,
          title: 'Khách hàng quan tâm phòng trọ của bạn',
          content: 'Có 1 khách hàng mới vừa hẹn xem phòng tại dãy trọ của bạn.',
          channel: NotificationChannel.IN_APP,
          referenceId: listing1.id,
        },
      });
    }

    const searchQuery = await prisma.searchQuery.findFirst({
      where: { userId: testRenter.id, rawQuery: 'phòng studio gần đại học' },
    });
    if (!searchQuery) {
      await prisma.searchQuery.create({
        data: {
          userId: testRenter.id,
          rawQuery: 'phòng studio gần đại học',
          searchType: 'FILTER',
          criteria: {
            create: {
              minPrice: 1500000,
              maxPrice: 5000000,
              location: 'Quận 5, TP.HCM',
              maxDistance: 5,
              minArea: 18,
              occupants: 2,
              roomType: RoomType.STUDIO,
              preferredGender: GenderPreference.ANY,
              amenities: { connect: getAmenityConnect([wifiId, acId]) },
            },
          },
        },
      });
    }

    const report = await prisma.report.findFirst({
      where: { reporterId: testRenter.id, listingId: listing1.id },
    });
    if (!report) {
      await prisma.report.create({
        data: {
          reporterId: testRenter.id,
          listingId: listing1.id,
          reason: ReportReason.WRONG_INFO,
          description: 'Dữ liệu mẫu để kiểm thử quy trình xử lý báo cáo.',
        },
      });
    }

    const premiumPackage = await prisma.membershipPackage.findFirst({
      where: { priorityLevel: 5, status: PackageStatus.ACTIVE },
    });
    if (premiumPackage) {
      const subscription = await prisma.subscription.findFirst({
        where: { userId: testOwner.id, membershipPackageId: premiumPackage.id },
      });
      if (!subscription) {
        const startAt = new Date();
        const endAt = new Date(startAt);
        endAt.setDate(endAt.getDate() + premiumPackage.durationDays);
        await prisma.subscription.create({
          data: {
            userId: testOwner.id,
            membershipPackageId: premiumPackage.id,
            startAt,
            endAt,
            status: PurchaseStatus.ACTIVE,
          },
        });
      }
    }

    const vipPackage = await prisma.listingPackage.findUnique({
      where: { code: 'VIP_GOLD' },
    });
    if (vipPackage) {
      let purchase = await prisma.listingPackagePurchase.findFirst({
        where: { listingId: listing1.id, listingPackageId: vipPackage.id },
      });
      if (!purchase) {
        const startedAt = new Date();
        const expiredAt = new Date(startedAt);
        const daysCount = 7;
        expiredAt.setDate(expiredAt.getDate() + daysCount);
        purchase = await prisma.listingPackagePurchase.create({
          data: {
            listingId: listing1.id,
            listingPackageId: vipPackage.id,
            daysCount: daysCount,
            pricePaid: Number(vipPackage.dailyPrice) * daysCount,
            startedAt,
            expiredAt,
            status: PurchaseStatus.ACTIVE,
          },
        });
      }
      const ownerWallet = await prisma.wallet.findUniqueOrThrow({
        where: { userId: testOwner.id },
      });
      await prisma.transaction.upsert({
        where: { referenceCode: 'SEED-LISTING-PACKAGE-001' },
        update: {},
        create: {
          walletId: ownerWallet.id,
          listingPackagePurchaseId: purchase.id,
          amount: purchase.pricePaid,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          referenceCode: 'SEED-LISTING-PACKAGE-001',
          providerTransactionId: 'SEED-PROVIDER-001',
          type: TransactionType.LISTING_PACKAGE_PAYMENT,
          completedAt: new Date(),
        },
      });
    }
  }

  // ==========================================
  // 8. BULK SEED — INTERACTIONS, FAVORITES,
  //    RECOMMENDATIONS, LEADS, REPORTS
  // ==========================================
  const publishedListingIds = allListingIds; // Use all collected listing IDs
  if (publishedListingIds.length > 10 && renterIds.length > 5) {
    const bulkData = generateInteractions(
      publishedListingIds.length,
      renterIds.length,
    );

    // 8.1 Bulk Favorites (~150-200)
    let favCount = 0;
    for (const fav of bulkData.favorites) {
      const userId = renterIds[fav.renterIndex % renterIds.length];
      const listingId = publishedListingIds[fav.listingIndex % publishedListingIds.length];
      const existing = await prisma.favorite.findUnique({
        where: { userId_listingId: { userId, listingId } },
      });
      if (!existing) {
        await prisma.favorite.create({ data: { userId, listingId } });
        favCount++;
      }
    }
    console.log(`✅ Seeded ${favCount} favorites.`);

    // 8.2 Bulk Interactions (~500-800 views)
    const existingInteractionsCount = await prisma.listingInteraction.count({
      where: { metadata: { contains: 'seed-bulk' } },
    });
    if (existingInteractionsCount === 0) {
      const interactionRecords = bulkData.interactions.map((int) => ({
        userId: renterIds[int.renterIndex % renterIds.length],
        listingId: publishedListingIds[int.listingIndex % publishedListingIds.length],
        type: int.type,
        metadata: JSON.stringify({ source: 'seed-bulk' }),
      }));
      const res = await prisma.listingInteraction.createMany({
        data: interactionRecords,
      });
      console.log(`✅ Seeded ${res.count} listing interactions.`);
    } else {
      console.log(`ℹ️ Listing interactions already seeded (${existingInteractionsCount} exist), skipping duplicate insertion.`);
    }

    // 8.3 Bulk Recommendations (~60-80)
    let recCount = 0;
    for (const rec of bulkData.recommendations) {
      const userId = renterIds[rec.renterIndex % renterIds.length];
      const listingId = publishedListingIds[rec.listingIndex % publishedListingIds.length];
      const existing = await prisma.recommendation.findFirst({
        where: { userId, listingId },
      });
      if (!existing) {
        await prisma.recommendation.create({
          data: {
            userId,
            listingId,
            score: rec.score,
            reason: rec.reason,
            algorithmVersion: 'seed-v2',
            status: RecommendationStatus.ACTIVE,
          },
        });
        recCount++;
      }
    }
    console.log(`✅ Seeded ${recCount} recommendations.`);

    // 8.4 Bulk Leads (~30-50)
    let leadCount = 0;
    for (const ld of bulkData.leads) {
      const userId = renterIds[ld.renterIndex % renterIds.length];
      const listingId = publishedListingIds[ld.listingIndex % publishedListingIds.length];

      // Defensive check: prevent self-leads
      const targetListing = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { posterId: true },
      });
      if (!targetListing || targetListing.posterId === userId) continue;

      const existing = await prisma.lead.findUnique({
        where: { userId_listingId: { userId, listingId } },
      });
      if (!existing) {
        await prisma.lead.create({
          data: {
            userId,
            listingId,
            label: ld.label,
            note: ld.note,
            status: LeadStatus.NEW,
          },
        });
        leadCount++;
      } else {
        // Bulk leads are uncontacted NEW inquiries; clean up any test appointments
        await prisma.viewingAppointment.deleteMany({
          where: { leadId: existing.id },
        });
        if (existing.status !== LeadStatus.NEW) {
          await prisma.lead.update({
            where: { id: existing.id },
            data: { status: LeadStatus.NEW, note: ld.note },
          });
        }
      }
    }
    console.log(`✅ Seeded ${leadCount} leads.`);

    // 8.5 Bulk Reports (~10-15)
    let reportCount = 0;
    for (const rpt of bulkData.reports) {
      const reporterId = renterIds[rpt.renterIndex % renterIds.length];
      const listingId = publishedListingIds[rpt.listingIndex % publishedListingIds.length];
      const existing = await prisma.report.findFirst({
        where: { reporterId, listingId },
      });
      if (!existing) {
        await prisma.report.create({
          data: {
            reporterId,
            listingId,
            reason: rpt.reason,
            description: rpt.description,
          },
        });
        reportCount++;
      }
    }
    // 8.6 Đảm bảo toàn bộ tài khoản Khách thuê (0 BĐS, 0 tin đăng) có số dư ví = 0 (loại trừ số dư ảo)
    await prisma.wallet.updateMany({
      where: {
        user: {
          role: UserRole.USER,
          properties: { none: {} },
          listings: { none: {} },
        },
      },
      data: { balance: 0 },
    });
    console.log('✅ Verified & reset tenant wallet balances to 0.');
  }

  console.log('🎉 Database seeding completed successfully and stably!');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
