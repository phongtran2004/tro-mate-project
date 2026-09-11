import {
  PrismaClient,
  UserRole,
  UserStatus,
  WalletStatus,
  AmenityStatus,
  PackageStatus,
  PromotionStatus,
  PropertyStatus,
  RoomType,
  RentalType,
  ListingStatus,
  AuthProvider,
  MembershipBenefitType,
  ViewingAppointmentStatus,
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
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Trọ Mate database with robust foundation...');

  // ==========================================
  // 1. SEED USERS (Admin, Landlord, Renter)
  // ==========================================
  const adminPasswordHash = await bcrypt.hash('Admin@123456', 10);
  const userPasswordHash = await bcrypt.hash('User@123456', 10);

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
    update: { status: WalletStatus.ACTIVE },
    create: {
      userId: testRenter.id,
      balance: 100000,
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
  // 2. SEED 10 STANDARD AMENITIES
  // ==========================================
  const standardAmenities = [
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
  ];

  const amenityMap = new Map<string, string>();
  for (const amenity of standardAmenities) {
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
  console.log(`✅ Seeded ${standardAmenities.length} standard amenities.`);

  // ==========================================
  // 3. SEED MEMBERSHIP PACKAGES & BENEFITS
  // ==========================================
  const membershipPackages = [
    {
      name: 'Gói Chủ Trọ Cơ Bản',
      description:
        'Dành cho chủ nhà trọ nhỏ với 3 tin đăng miễn phí và chiết khấu đẩy tin',
      price: 99000,
      durationDays: 30,
      priorityLevel: 1,
      status: PackageStatus.ACTIVE,
      benefits: [
        {
          type: MembershipBenefitType.FREE_LISTING,
          value: 3,
          description: 'Được đăng 3 tin cho thuê miễn phí trong tháng',
        },
        {
          type: MembershipBenefitType.LISTING_DISCOUNT,
          value: 10,
          description: 'Giảm giá 10% khi mua các gói đẩy tin / ghim tin',
        },
      ],
    },
    {
      name: 'Gói Chủ Trọ VIP Pro',
      description:
        'Dành cho chuỗi nhà trọ chuyên nghiệp, đăng tin không giới hạn và voucher tặng ví',
      price: 299000,
      durationDays: 30,
      priorityLevel: 5,
      status: PackageStatus.ACTIVE,
      benefits: [
        {
          type: MembershipBenefitType.FREE_LISTING,
          value: 10,
          description: 'Được đăng 10 tin cho thuê phòng VIP trong tháng',
        },
        {
          type: MembershipBenefitType.LISTING_DISCOUNT,
          value: 25,
          description: 'Giảm giá 25% khi mua các gói đẩy tin / ghim tin',
        },
        {
          type: MembershipBenefitType.VOUCHER,
          value: 50000,
          description: 'Tặng voucher 50.000đ trừ trực tiếp vào giao dịch ví',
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
          },
        });
      } else {
        await prisma.membershipBenefit.create({
          data: {
            membershipPackageId: createdPkg.id,
            type: benefit.type,
            value: benefit.value,
            description: benefit.description,
          },
        });
      }
    }
  }
  console.log(
    `✅ Seeded ${membershipPackages.length} membership packages with benefits.`,
  );

  // ==========================================
  // 4. SEED LISTING PACKAGES (Đẩy tin, Ghim tin, VIP)
  // ==========================================
  const listingPackages = [
    {
      name: 'Gói Đẩy Tin Nhanh 24H',
      code: 'BOOST_24H',
      description: 'Làm mới tin và đẩy lên trang đầu tìm kiếm trong 24 giờ',
      price: 15000,
      durationDays: 1,
      priorityLevel: 1,
      status: PackageStatus.ACTIVE,
    },
    {
      name: 'Gói Ghim Tin Nổi Bật 7 Ngày',
      code: 'STICKY_7D',
      description:
        'Ghim cố định tin đăng ở nhóm đầu danh sách quận/huyện trong 7 ngày',
      price: 79000,
      durationDays: 7,
      priorityLevel: 3,
      status: PackageStatus.ACTIVE,
    },
    {
      name: 'Gói VIP Toàn Diện 30 Ngày',
      code: 'VIP_BANNER_30D',
      description:
        'Ghim đầu trang chủ, gắn huy hiệu VIP và ưu tiên hiển thị gợi ý AI',
      price: 249000,
      durationDays: 30,
      priorityLevel: 5,
      status: PackageStatus.ACTIVE,
    },
  ];

  for (const lPkg of listingPackages) {
    await prisma.listingPackage.upsert({
      where: { code: lPkg.code },
      update: lPkg,
      create: lPkg,
    });
  }
  console.log(`✅ Seeded ${listingPackages.length} listing packages.`);

  // ==========================================
  // 5. SEED PROMOTION CODES
  // ==========================================
  const promotions = [
    {
      code: 'TROMATE2026',
      discountPercent: 20,
      maxDiscountPercent: 50000,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T23:59:59.000Z'),
      usageLimit: 1000,
      status: PromotionStatus.ACTIVE,
    },
    {
      code: 'CHAOBANMOI',
      discountPercent: 50,
      maxDiscountPercent: 100000,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T23:59:59.000Z'),
      usageLimit: 500,
      status: PromotionStatus.ACTIVE,
    },
  ];

  for (const promo of promotions) {
    await prisma.promotion.upsert({
      where: { code: promo.code },
      update: promo,
      create: promo,
    });
  }
  console.log(`✅ Seeded ${promotions.length} promotion codes.`);

  // ==========================================
  // 6. SEED REALISTIC PROPERTIES, ROOMS & LISTINGS
  // ==========================================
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

  // Helper lấy ID tiện ích an toàn
  const getAmenityConnect = (ids: (string | undefined)[]) => {
    return ids.filter((id): id is string => !!id).map((id) => ({ id }));
  };

  // --- Property 1: Quận 5, TP.HCM (Gần ĐH Sư Phạm, ĐH Sài Gòn) ---
  let prop1 = await prisma.property.findFirst({
    where: { name: 'Trọ Xanh Sài Gòn 01' },
  });
  if (!prop1) {
    prop1 = await prisma.property.create({
      data: {
        name: 'Trọ Xanh Sài Gòn 01',
        description:
          'Khu trọ an ninh sinh viên, giờ giấc tự do, ngay gần ĐH Sư Phạm và ĐH Sài Gòn.',
        address: '123/45 Đường Nguyễn Tri Phương',
        ward: 'Phường 7',
        district: 'Quận 5',
        province: 'Hồ Chí Minh',
        latitude: 10.7554,
        longitude: 106.6661,
        status: PropertyStatus.ACTIVE,
        ownerId: testOwner.id,
      },
    });
  }

  // Room 101 & Listing (Studio Q5)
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
            wifiId,
            acId,
            wcId,
            mezzanineId,
            parkingId,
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
          'Phòng mới sơn sửa, đầy đủ máy lạnh, wifi tốc độ cao, có gác lửng và ban công thoáng mát.',
        rentalPrice: 3800000,
        deposit: 3800000,
        availableFrom: new Date('2026-09-15T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        isFeatured: true,
        images: {
          create: [
            {
              imageUrl:
                'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
              isCover: true,
              sortOrder: 0,
            },
            {
              imageUrl:
                'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
              isCover: false,
              sortOrder: 1,
            },
          ],
        },
      },
    });
  }

  // --- Property 2: Bình Thạnh, TP.HCM (Gần ĐH Hutech, ĐH Ngoại Thương) ---
  let prop2 = await prisma.property.findFirst({
    where: { name: 'The Youth Hub Bình Thạnh' },
  });
  if (!prop2) {
    prop2 = await prisma.property.create({
      data: {
        name: 'The Youth Hub Bình Thạnh',
        description:
          'Ký túc xá cao cấp & Sleepbox riêng tư cho sinh viên Hutech, Giao Thông Vận Tải, Ngoại Thương.',
        address: '475/24 Đường Điện Biên Phủ',
        ward: 'Phường 25',
        district: 'Quận Bình Thạnh',
        province: 'Hồ Chí Minh',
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
            wifiId,
            acId,
            smartLockId,
            washerId,
            camId,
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
          'Mô hình box riêng tư, khóa từ, bao trọn gói điện nước wifi máy giặt. Rất phù hợp sinh viên.',
        rentalPrice: 1800000,
        deposit: 1000000,
        availableFrom: new Date('2026-09-12T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        isFeatured: true,
        images: {
          create: [
            {
              imageUrl:
                'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
              isCover: true,
              sortOrder: 0,
            },
          ],
        },
      },
    });
  }

  // --- Property 3: Quận 1, TP.HCM (Căn hộ mini trung tâm Bùi Viện) ---
  let prop3 = await prisma.property.findFirst({
    where: { name: 'Bùi Viện Central Apartments' },
  });
  if (!prop3) {
    prop3 = await prisma.property.create({
      data: {
        name: 'Bùi Viện Central Apartments',
        description:
          'Tòa nhà căn hộ dịch vụ cao cấp ngay trung tâm Quận 1, thang máy, bảo vệ 24/24.',
        address: '185/12 Đường Bùi Viện',
        ward: 'Phường Phạm Ngũ Lão',
        district: 'Quận 1',
        province: 'Hồ Chí Minh',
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
            wifiId,
            acId,
            wcId,
            elevatorId,
            fridgeId,
            smartLockId,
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
        title: 'Căn hộ mini 1 phòng ngủ cao cấp Quận 1 có ban công ngắm phố',
        description:
          'Trang bị tivi, tủ lạnh, bếp riêng, thang máy, máy giặt riêng. Khu dân trí cao, an ninh tuyệt đối.',
        rentalPrice: 6500000,
        deposit: 6500000,
        availableFrom: new Date('2026-09-20T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        isFeatured: true,
        images: {
          create: [
            {
              imageUrl:
                'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
              isCover: true,
              sortOrder: 0,
            },
          ],
        },
      },
    });
  }

  // --- Property 4: Cầu Giấy, Hà Nội (Gần ĐH Quốc Gia HN, Sư Phạm) ---
  let prop4 = await prisma.property.findFirst({
    where: { name: 'Nhà trọ Sinh viên Cầu Giấy' },
  });
  if (!prop4) {
    prop4 = await prisma.property.create({
      data: {
        name: 'Nhà trọ Sinh viên Cầu Giấy',
        description:
          'Phòng trọ giá tốt ngõ rộng ô tô vào, gần ĐH Quốc Gia Hà Nội và ĐH Thương Mại.',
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
        title: 'Phòng trọ khép kín Xuân Thủy Cầu Giấy giá rẻ cho sinh viên',
        description:
          'Vệ sinh khép kín, có điều hòa, bình nóng lạnh, camera an ninh, không chung chủ.',
        rentalPrice: 3200000,
        deposit: 3200000,
        availableFrom: new Date('2026-09-18T00:00:00.000Z'),
        status: ListingStatus.PUBLISHED,
        publishedAt: new Date(),
        isFeatured: false,
        images: {
          create: [
            {
              imageUrl:
                'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80',
              isCover: true,
              sortOrder: 0,
            },
          ],
        },
      },
    });
  }

  console.log(
    `✅ Seeded 4 diverse properties & listings across HCM and Hanoi.`,
  );

  // ==========================================
  // 7. SEED INTERACTION & VIEWING APPOINTMENT (Lịch hẹn mẫu)
  // ==========================================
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
        lastInteractionAt: new Date(),
        note: 'Khách quan tâm phòng 101, muốn xem phòng vào cuối tuần.',
      },
      create: {
        userId: testRenter.id,
        listingId: listing1.id,
        label: 'Sinh viên ĐH Sư Phạm',
        note: 'Khách quan tâm phòng 101, muốn xem phòng vào cuối tuần.',
      },
    });

    const existingAppointment = await prisma.viewingAppointment.findFirst({
      where: { leadId: lead.id },
    });

    if (!existingAppointment) {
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
    }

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
      where: { code: 'STICKY_7D' },
    });
    if (vipPackage) {
      let purchase = await prisma.listingPackagePurchase.findFirst({
        where: { listingId: listing1.id, listingPackageId: vipPackage.id },
      });
      if (!purchase) {
        const startedAt = new Date();
        const expiredAt = new Date(startedAt);
        expiredAt.setDate(expiredAt.getDate() + vipPackage.durationDays);
        purchase = await prisma.listingPackagePurchase.create({
          data: {
            listingId: listing1.id,
            listingPackageId: vipPackage.id,
            pricePaid: vipPackage.price,
            startedAt,
            expiredAt,
            status: PurchaseStatus.ACTIVE,
          },
        });
      }
      const ownerWallet = await prisma.wallet.findUniqueOrThrow({
        where: { userId: testOwner.id },
      });
      const promotion = await prisma.promotion.findUnique({
        where: { code: 'TROMATE2026' },
      });
      await prisma.transaction.upsert({
        where: { referenceCode: 'SEED-LISTING-PACKAGE-001' },
        update: {},
        create: {
          walletId: ownerWallet.id,
          listingPackagePurchaseId: purchase.id,
          promotionId: promotion?.id,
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
