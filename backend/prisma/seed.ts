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
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database foundation...');

  // 1. Seed System Admin & Test Users with real bcrypt hashes
  const adminPasswordHash = await bcrypt.hash('Admin@123456', 10);
  const userPasswordHash = await bcrypt.hash('User@123456', 10);

  // 1.1 Admin (admin@tromate.vn / 0901234567 / Admin@123456)
  let admin = await prisma.user.findFirst({
    where: {
      OR: [{ email: 'admin@tromate.vn' }, { phoneNumber: { number: '0901234567' } }],
    },
    include: { phoneNumber: true },
  });

  if (admin) {
    admin = await prisma.user.update({
      where: { id: admin.id },
      data: {
        email: 'admin@tromate.vn',
        fullName: 'Trọ Mate Administrator',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        phoneVerified: true,
      },
      include: { phoneNumber: true },
    });
  } else {
    admin = await prisma.user.create({
      data: {
        email: 'admin@tromate.vn',
        fullName: 'Trọ Mate Administrator',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        phoneVerified: true,
        phoneNumber: {
          create: { number: '0901234567' },
        },
        wallet: {
          create: { balance: 0, status: WalletStatus.ACTIVE },
        },
      },
      include: { phoneNumber: true },
    });
  }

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
  console.log(`✅ Admin user seeded: ${admin.email} (0901234567 / Admin@123456)`);

  // 1.2 Landlord / Owner (chutro.nguyen@tromate.vn / 0912345678 / User@123456)
  let testOwner = await prisma.user.findFirst({
    where: {
      OR: [
        { email: 'chutro.nguyen@tromate.vn' },
        { email: 'owner@tromate.vn' },
        { phoneNumber: { number: '0912345678' } },
      ],
    },
    include: { phoneNumber: true },
  });

  if (testOwner) {
    testOwner = await prisma.user.update({
      where: { id: testOwner.id },
      data: {
        email: 'chutro.nguyen@tromate.vn',
        fullName: 'Nguyễn Văn Chủ Trọ',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        phoneVerified: true,
      },
      include: { phoneNumber: true },
    });
  } else {
    testOwner = await prisma.user.create({
      data: {
        email: 'chutro.nguyen@tromate.vn',
        fullName: 'Nguyễn Văn Chủ Trọ',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        phoneVerified: true,
        phoneNumber: {
          create: { number: '0912345678' },
        },
        wallet: {
          create: { balance: 500000, status: WalletStatus.ACTIVE },
        },
        preference: {
          create: {
            preferredArea: 'Quận 1, TP. Hồ Chí Minh',
            preferredRoomType: RoomType.APARTMENT,
          },
        },
      },
      include: { phoneNumber: true },
    });
  }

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
  console.log(`✅ Test landlord seeded: ${testOwner.email} (0912345678 / User@123456)`);

  // 1.3 Renter (nguoithue.tran@tromate.vn / 0923456789 / User@123456)
  let testRenter = await prisma.user.findFirst({
    where: {
      OR: [
        { email: 'nguoithue.tran@tromate.vn' },
        { phoneNumber: { number: '0923456789' } },
      ],
    },
    include: { phoneNumber: true },
  });

  if (testRenter) {
    testRenter = await prisma.user.update({
      where: { id: testRenter.id },
      data: {
        email: 'nguoithue.tran@tromate.vn',
        fullName: 'Trần Thị Thuê Trọ',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        phoneVerified: true,
      },
      include: { phoneNumber: true },
    });
  } else {
    testRenter = await prisma.user.create({
      data: {
        email: 'nguoithue.tran@tromate.vn',
        fullName: 'Trần Thị Thuê Trọ',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        phoneVerified: true,
        phoneNumber: {
          create: { number: '0923456789' },
        },
        wallet: {
          create: { balance: 100000, status: WalletStatus.ACTIVE },
        },
      },
      include: { phoneNumber: true },
    });
  }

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
  console.log(`✅ Test renter seeded: ${testRenter.email} (0923456789 / User@123456)`);

  // 2. Seed Standard Amenities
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

  for (const amenity of standardAmenities) {
    await prisma.amenity.upsert({
      where: { name: amenity.name },
      update: {},
      create: {
        name: amenity.name,
        iconUrl: amenity.iconUrl,
        status: AmenityStatus.ACTIVE,
      },
    });
  }
  console.log(`✅ Seeded ${standardAmenities.length} standard amenities.`);

  // 3. Seed Membership Packages & Benefits
  const membershipPackages = [
    {
      name: 'Gói Chủ Trọ Cơ Bản',
      description: 'Dành cho chủ nhà trọ nhỏ với 3 tin đăng miễn phí và chiết khấu đẩy tin',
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
      description: 'Dành cho chuỗi nhà trọ chuyên nghiệp, đăng tin không giới hạn và voucher tặng ví',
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

      if (!existingBenefit) {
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
  console.log(`✅ Seeded ${membershipPackages.length} membership packages with benefits.`);

  // 3.1 Seed Listing Packages (Đẩy tin, Ghim tin, VIP Badge)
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
      description: 'Ghim cố định tin đăng ở nhóm đầu danh sách quận/huyện trong 7 ngày',
      price: 79000,
      durationDays: 7,
      priorityLevel: 3,
      status: PackageStatus.ACTIVE,
    },
    {
      name: 'Gói VIP Toàn Diện 30 Ngày',
      code: 'VIP_BANNER_30D',
      description: 'Ghim đầu trang chủ, gắn huy hiệu VIP và ưu tiên hiển thị gợi ý AI',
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

  // 4. Seed Promotion Code
  const promo = await prisma.promotion.upsert({
    where: { code: 'TROMATE2026' },
    update: {},
    create: {
      code: 'TROMATE2026',
      discountPercent: 20,
      maxDiscountPercent: 50000,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T23:59:59.000Z'),
      usageLimit: 1000,
      status: PromotionStatus.ACTIVE,
    },
  });
  console.log(`✅ Seeded promotion code: ${promo.code}`);

  // 5. Seed Sample Property, Room & Listing
  const wifiAmenity = await prisma.amenity.findUnique({ where: { name: 'Wifi tốc độ cao' } });
  const acAmenity = await prisma.amenity.findUnique({ where: { name: 'Điều hòa / Máy lạnh' } });

  const existingProperty = await prisma.property.findFirst({
    where: { name: 'Trọ Xanh Sài Gòn 01' },
  });

  if (!existingProperty) {
    const property = await prisma.property.create({
    data: {
      name: 'Trọ Xanh Sài Gòn 01',
      description: 'Khu trọ an ninh, gần các trường đại học lớn, giờ giấc tự do.',
      address: '123/45 Đường Nguyễn Tri Phương',
      ward: 'Phường 7',
      district: 'Quận 5',
      province: 'Hồ Chí Minh',
      latitude: 10.7554,
      longitude: 106.6661,
      status: PropertyStatus.ACTIVE,
      ownerId: testOwner.id,
      rooms: {
        create: {
          roomNumber: '101',
          floor: 1,
          area: 25.5,
          maxOccupants: 2,
          roomType: RoomType.STUDIO,
          rentalType: RentalType.PRIVATE,
          amenities: {
            connect: [
              ...(wifiAmenity ? [{ id: wifiAmenity.id }] : []),
              ...(acAmenity ? [{ id: acAmenity.id }] : []),
            ],
          },
          listings: {
            create: {
              title: 'Phòng studio full nội thất Quận 5 gần ĐH Sư Phạm, ĐH Sài Gòn',
              description: 'Phòng mới sơn sửa, đầy đủ máy lạnh, wifi tốc độ cao, có gác lửng và ban công thoáng mát.',
              rentalPrice: 3800000,
              deposit: 3800000,
              availableFrom: new Date('2026-09-15T00:00:00.000Z'),
              status: ListingStatus.PUBLISHED,
              publishedAt: new Date(),
              isFeatured: true,
              posterId: testOwner.id,
              images: {
                create: [
                  {
                    imageUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267',
                    isCover: true,
                    sortOrder: 0,
                  },
                ],
              },
            },
          },
        },
      },
    },
  });
    console.log(`✅ Sample property, room, and listing seeded: ${property.name}`);
  } else {
    console.log(`ℹ️ Sample property already exists: ${existingProperty.name}`);
  }
  console.log('🎉 Seed database completed successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
