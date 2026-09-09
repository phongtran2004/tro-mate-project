import { RoomListing } from "@/types/listing";

export const MOCK_LISTINGS: RoomListing[] = [
  {
    id: "tro-101",
    slug: "ktx-cao-cap-quan-go-vap-dh-cong-nghiep-iuha",
    title: "KTX Quận Gò Vấp dành cho Sinh Viên Đại Học Công Nghiệp an toàn & tiện nghi",
    description: `Ký túc xá cao cấp mô hình Sleepbox và giường tầng hiện đại ngay sát Đại học Công nghiệp TP.HCM (IUH) và Đại học Văn Lang CS3.

✨ TIỆN ÍCH NỔI BẬT:
+ Mỗi bạn 1 box riêng tư có rèm che, đèn học, ổ cắm, tủ quần áo có khóa riêng.
+ Đã bao gồm trọn gói: Điều hòa 24/24, máy giặt, máy sấy, tủ lạnh lớn, bình lọc nước uống nóng lạnh.
+ Bếp nấu ăn rộng rãi, trang bị đầy đủ bếp từ, lò vi sóng, nồi chiên không dầu.
+ Khóa cửa vân tay bảo mật cao, camera an ninh 24/7, có người dọn dẹp vệ sinh khu công cộng hàng ngày.
+ Giờ giấc tự do 100%, không chung chủ, bạn bè đến chơi thoải mái.

📍 VỊ TRÍ:
+ 60/18A Đường Huỳnh Khương An, Phường 5, Quận Gò Vấp, TP.HCM.
+ Cách ĐH Công Nghiệp TP.HCM 300m (đi bộ 3 phút), gần chợ Gò Vấp, siêu thị Emart Phan Văn Trị.

💰 CHI PHÍ RÕ RÀNG:
+ Giá thuê: 1.400.000 đ/tháng/người (Bao trọn gói điện, nước, wifi tốc độ cao, rác, máy giặt, không phát sinh).
+ Cọc: 1 tháng tiền phòng. Hợp đồng linh hoạt 3 - 6 - 12 tháng.`,
    category: "KTX_SLEEPBOX",
    price: {
      monthly: 1400000,
      deposit: 1400000,
      electricity: 0,
      water: 0,
      internet: 0,
      serviceFee: 0,
    },
    area: 15,
    capacity: 1,
    bedroomsCount: 1,
    bathroomsCount: 2,
    images: [
      "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận Gò Vấp",
      ward: "Phường 5",
      street: "60/18A Huỳnh Khương An",
      fullAddress: "60/18A Huỳnh Khương An, Phường 5, Quận Gò Vấp, TP. Hồ Chí Minh",
      coordinates: {
        lat: 10.8275,
        lng: 106.6894,
      },
      nearbyLandmarks: ["Đại học Công Nghiệp (IUH)", "Đại học Văn Lang", "Chợ Gò Vấp", "Emart"],
    },
    amenities: ["dieu-hoa", "tu-lanh", "may-giat", "wc-rieng", "nong-lanh", "khong-chung-chu", "tu-do-gio-giac", "khoa-van-tay", "cho-de-xe"],
    vipTier: "VIP_DIAMOND",
    isVerified: true,
    isDirectOwner: true,
    status: "ACTIVE",
    createdAt: "2026-08-20T10:00:00.000Z",
    updatedAt: "2026-08-24T14:30:00.000Z",
    expiresAt: "2026-09-20T10:00:00.000Z",
    autoRenew: true,
    landlord: {
      id: "landlord-01",
      name: "Lữ Phước Linh",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0974188679",
      zaloNumber: "0974188679",
      isVerified: true,
      joinDate: "2023-04-15",
      activeListingsCount: 11,
      responseRate: 98,
    },
    performance: {
      views: 1420,
      leadsCount: 38,
      savedCount: 94,
      rankPosition: 1,
      rankTotal: 120,
    },
  },
  {
    id: "tro-102",
    slug: "can-ho-studio-quan-1-full-noi-that-gan-thao-cam-vien",
    title: "Căn hộ Studio Quận 1 - full nội thất mới, gần Thảo Cầm Viên & ĐH Khoa Học Xã Hội Nhân Văn",
    description: `Cho thuê Căn hộ Studio cao cấp Quận 1 ngập tràn ánh sáng tự nhiên với ban công cây xanh thoáng mát.

🌟 THIẾT KẾ & TIỆN NGHI:
- Phòng rộng 40m², có ban công đón nắng gió tự nhiên, view thành phố lung linh.
- Full nội thất cao cấp: Giường nệm lò xo túi 1m8, sofa bed thông minh, tủ quần áo âm tường, Smart TV 55 inch 4K, tủ lạnh inverter 2 cánh, máy giặt riêng trong phòng.
- Khu bếp hiện đại có máy hút mùi, bếp từ đôi, bàn ăn gỗ sồi.
- Tòa nhà có thang máy tốc độ cao, hệ thống PCCC đạt chuẩn kiểm duyệt mới 2026.

📍 VỊ TRÍ:
- Đường Nguyễn Bỉnh Khiêm, Phường Đa Kao, Quận 1, TP.HCM.
- 5 phút sang Quận 3, Bình Thạnh, Phú Nhuận. Gần ĐH KHXH&NV, ĐH Y Dược, Thảo Cầm Viên.`,
    category: "CAN_HO_MINI",
    price: {
      monthly: 7000000,
      deposit: 7000000,
      electricity: 3800,
      water: 100000,
      internet: 100000,
      serviceFee: 150000,
    },
    area: 40,
    capacity: 2,
    bedroomsCount: 1,
    bathroomsCount: 1,
    images: [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận 1",
      ward: "Phường Đa Kao",
      street: "Nguyễn Bỉnh Khiêm",
      fullAddress: "Nguyễn Bỉnh Khiêm, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh",
      coordinates: {
        lat: 10.7891,
        lng: 106.7032,
      },
      nearbyLandmarks: ["Thảo Cầm Viên", "ĐH KHXH&NV", "Đài Truyền Hình HTV"],
    },
    amenities: ["dieu-hoa", "tu-lanh", "may-giat", "wc-rieng", "nong-lanh", "khong-chung-chu", "tu-do-gio-giac", "thang-may", "ban-cong", "bep-rieng", "khoa-van-tay"],
    vipTier: "VIP_DIAMOND",
    isVerified: true,
    isDirectOwner: true,
    status: "ACTIVE",
    createdAt: "2026-08-22T08:00:00.000Z",
    updatedAt: "2026-08-24T12:00:00.000Z",
    expiresAt: "2026-09-22T08:00:00.000Z",
    landlord: {
      id: "landlord-02",
      name: "Trần Phong",
      avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0336329220",
      zaloNumber: "0336329220",
      isVerified: true,
      joinDate: "2022-09-10",
      activeListingsCount: 8,
      responseRate: 100,
    },
    performance: {
      views: 890,
      leadsCount: 19,
      savedCount: 52,
      rankPosition: 2,
      rankTotal: 120,
    },
  },
  {
    id: "tro-103",
    slug: "phong-tro-gac-lung-tan-phu-le-trong-tan-2pn-30m2",
    title: "Cho thuê nhà trọ 2PN, 2WC, 30m2 tại Lê Trọng Tấn, Phú Trung, giá thỏa thuận",
    description: `Nơi này là căn nhà trọ 2 tầng, nằm ngay tại Số 140, đường Lê Trọng Tấn, phường Tây Thạnh / Sơn Kỳ, quận Tân Phú, Hồ Chí Minh.

+ Thiết kế gác lửng đúc kiên cố cao 1m8 đứng không đụng đầu.
+ Có 2 phòng ngủ riêng biệt, 2 WC khép kín thuận tiện cho nhóm bạn 3-4 người hoặc gia đình trẻ.
+ Hướng cửa chính Đông Bắc thoáng mát cả ngày, ban công phơi đồ rộng.
+ Nội thất gồm: Điều hòa, tủ lạnh, giường đệm, bàn ghế làm việc.
+ Khu vực an ninh cao, gần Đại học Công Thương TP.HCM (HUIT), siêu thị Aeon Mall Tân Phú.`,
    category: "PHONG_TRO",
    price: {
      monthly: 3500000,
      deposit: 3500000,
      electricity: 3500,
      water: 80000,
      internet: 80000,
      serviceFee: 50000,
    },
    area: 30,
    capacity: 4,
    bedroomsCount: 2,
    bathroomsCount: 2,
    images: [
      "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1540518614846-7ede433c4550?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận Tân Phú",
      ward: "Phường Tây Thạnh",
      street: "140 Lê Trọng Tấn",
      fullAddress: "140 Lê Trọng Tấn, Phường Tây Thạnh, Quận Tân Phú, TP. Hồ Chí Minh",
      coordinates: {
        lat: 10.8062,
        lng: 106.6318,
      },
      nearbyLandmarks: ["Đại học Công Thương (HUIT)", "Aeon Mall Tân Phú", "Công viên Celadon"],
    },
    amenities: ["gac-lung", "dieu-hoa", "tu-lanh", "wc-rieng", "khong-chung-chu", "tu-do-gio-giac", "cho-de-xe", "ban-cong"],
    vipTier: "VIP_GOLD",
    isVerified: true,
    isDirectOwner: true,
    status: "ACTIVE",
    createdAt: "2026-08-15T09:00:00.000Z",
    updatedAt: "2026-08-24T10:00:00.000Z",
    expiresAt: "2026-08-30T09:00:00.000Z",
    landlord: {
      id: "landlord-02",
      name: "Trần Phong",
      avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0336329220",
      zaloNumber: "0336329220",
      isVerified: true,
      joinDate: "2022-09-10",
      activeListingsCount: 8,
      responseRate: 100,
    },
    performance: {
      views: 654,
      leadsCount: 12,
      savedCount: 28,
      rankPosition: 4,
      rankTotal: 120,
    },
  },
  {
    id: "tro-104",
    slug: "phong-tro-sinh-vien-cau-giay-ha-noi-dh-quoc-gia-su-pham",
    title: "Phòng trọ khép kín Cầu Giấy, ngõ nông, gần ĐH Quốc Gia, ĐH Sư Phạm Hà Nội",
    description: `Cho thuê phòng trọ khép kín giá sinh viên ngõ 20 Hồ Tùng Mậu / Xuân Thủy, Cầu Giấy, Hà Nội.

- Diện tích 22m2 có gác xép để ngủ, đồ đạc gọn gàng.
- Đầy đủ nóng lạnh, điều hòa, quạt trần, kệ bếp nấu ăn, bồn rửa.
- Phòng tầng 2 trong nhà 5 tầng sạch sẽ, có chỗ để xe tầng 1 miễn phí, camera an ninh, cổng khóa vân tay.
- Gần chợ nhà Xanh, cách ĐH Quốc Gia HN và ĐH Sư Phạm 400m, đi bộ đi học rất tiện lợi.`,
    category: "PHONG_TRO",
    price: {
      monthly: 2800000,
      deposit: 2800000,
      electricity: 4000,
      water: 100000,
      internet: 100000,
      serviceFee: 50000,
    },
    area: 22,
    capacity: 2,
    bedroomsCount: 1,
    bathroomsCount: 1,
    images: [
      "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "Hà Nội",
      district: "Quận Cầu Giấy",
      ward: "Phường Dịch Vọng Hậu",
      street: "Ngõ 20 Hồ Tùng Mậu",
      fullAddress: "Ngõ 20 Hồ Tùng Mậu, Phường Dịch Vọng Hậu, Quận Cầu Giấy, Hà Nội",
      coordinates: {
        lat: 21.0368,
        lng: 105.7825,
      },
      nearbyLandmarks: ["Đại học Quốc Gia Hà Nội", "Đại học Sư Phạm Hà Nội", "Chợ Nhà Xanh"],
    },
    amenities: ["gac-lung", "dieu-hoa", "wc-rieng", "nong-lanh", "khong-chung-chu", "tu-do-gio-giac", "cho-de-xe", "khoa-van-tay"],
    vipTier: "VIP_GOLD",
    isVerified: true,
    isDirectOwner: true,
    status: "ACTIVE",
    createdAt: "2026-08-18T11:00:00.000Z",
    updatedAt: "2026-08-24T09:00:00.000Z",
    expiresAt: "2026-09-18T11:00:00.000Z",
    landlord: {
      id: "landlord-03",
      name: "Nguyễn Văn Hùng",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0912345678",
      zaloNumber: "0912345678",
      isVerified: true,
      joinDate: "2021-03-20",
      activeListingsCount: 5,
      responseRate: 95,
    },
    performance: {
      views: 920,
      leadsCount: 22,
      savedCount: 65,
      rankPosition: 3,
      rankTotal: 120,
    },
  },
  {
    id: "tro-105",
    slug: "can-ho-mini-hai-ba-trung-ha-noi-gan-bach-kinh-xay",
    title: "Căn hộ mini Full đồ Đống Đa / Hai Bà Trưng gần Bách Kinh Xây, tự do giờ giấc",
    description: `Cho thuê phòng studio cao cấp tại ngõ Tự Do / Trần Đại Nghĩa, Hai Bà Trưng, Hà Nội.

- Phòng đẹp 28m2 cửa sổ lớn đón ánh sáng tự nhiên.
- Trang bị sẵn giường đệm cao su, tủ áo, bàn học, điều hòa Inverter 2 chiều, nóng lạnh, tủ lạnh, bếp từ, máy giặt chung sân phơi rộng rãi.
- Tòa nhà trang bị thang máy, hệ thống camera từng tầng, cửa vân tay 2 lớp.
- Vị trí trung tâm: Cực kỳ gần Đại học Bách Khoa, ĐH Kinh Tế Quốc Dân, ĐH Xây Dựng (chỉ 500m).`,
    category: "CAN_HO_MINI",
    price: {
      monthly: 4200000,
      deposit: 4200000,
      electricity: 3800,
      water: 35000,
      internet: 100000,
      serviceFee: 120000,
    },
    area: 28,
    capacity: 2,
    bedroomsCount: 1,
    bathroomsCount: 1,
    images: [
      "https://images.unsplash.com/photo-1502672023488-70e25813eb80?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1560448204-603b3fc33ddc?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "Hà Nội",
      district: "Quận Hai Bà Trưng",
      ward: "Phường Đồng Tâm",
      street: "Trần Đại Nghĩa",
      fullAddress: "Trần Đại Nghĩa, Phường Đồng Tâm, Quận Hai Bà Trưng, Hà Nội",
      coordinates: {
        lat: 21.0022,
        lng: 105.8456,
      },
      nearbyLandmarks: ["ĐH Bách Khoa HN", "ĐH Kinh Tế Quốc Dân", "ĐH Xây Dựng"],
    },
    amenities: ["dieu-hoa", "tu-lanh", "may-giat", "wc-rieng", "nong-lanh", "khong-chung-chu", "tu-do-gio-giac", "thang-may", "ban-cong", "bep-rieng", "khoa-van-tay"],
    vipTier: "VIP_SILVER",
    isVerified: true,
    isDirectOwner: true,
    status: "ACTIVE",
    createdAt: "2026-08-19T14:00:00.000Z",
    updatedAt: "2026-08-24T08:00:00.000Z",
    expiresAt: "2026-09-19T14:00:00.000Z",
    landlord: {
      id: "landlord-04",
      name: "Cô Mai Hương",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0988776655",
      zaloNumber: "0988776655",
      isVerified: true,
      joinDate: "2020-11-05",
      activeListingsCount: 15,
      responseRate: 99,
    },
    performance: {
      views: 780,
      leadsCount: 15,
      savedCount: 44,
      rankPosition: 5,
      rankTotal: 120,
    },
  },
  {
    id: "tro-106",
    slug: "tim-ban-nu-o-ghep-phong-chung-cu-quan-7-gan-ton-duc-thang-rmit",
    title: "Tìm 1 bạn nữ ở ghép Căn hộ chung cư Quận 7, view sông, gần ĐH Tôn Đức Thắng & RMIT",
    description: `Cần tìm thêm 1 bạn nữ sinh viên hoặc đã đi làm văn minh, sạch sẽ ở ghép căn hộ 2PN2WC tại KDC Him Lam, Quận 7.

- Căn hộ tầng cao, ban công view sông thoáng mát, lộng gió.
- Phòng ngủ đã có giường đệm riêng, tủ quần áo riêng, bàn học.
- Đầy đủ tiện ích chung cư: Hồ bơi tràn bờ, phòng Gym, siêu thị Winmart ngay sảnh, bảo vệ 24/7 an toàn tuyệt đối.
- Tiền phòng chia đều: 2.200.000 đ/người/tháng.
- Cách ĐH Tôn Đức Thắng 5 phút đi xe máy, gần RMIT, ĐH Cảnh Sát Nhân Dân.`,
    category: "O_GHEP",
    price: {
      monthly: 2200000,
      deposit: 2200000,
      electricity: 3000,
      water: 50000,
      internet: 50000,
      serviceFee: 70000,
    },
    area: 75,
    capacity: 1,
    bedroomsCount: 2,
    bathroomsCount: 2,
    images: [
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận 7",
      ward: "Phường Tân Hưng",
      street: "Đường D1 KDC Him Lam",
      fullAddress: "Đường D1 KDC Him Lam, Phường Tân Hưng, Quận 7, TP. Hồ Chí Minh",
      coordinates: {
        lat: 10.7431,
        lng: 106.6989,
      },
      nearbyLandmarks: ["ĐH Tôn Đức Thắng", "ĐH RMIT", "Lotte Mart Quận 7"],
    },
    amenities: ["dieu-hoa", "tu-lanh", "may-giat", "wc-rieng", "nong-lanh", "khong-chung-chu", "tu-do-gio-giac", "thang-may", "ban-cong", "bep-rieng", "cho-de-xe"],
    vipTier: "NORMAL",
    isVerified: true,
    isDirectOwner: false,
    status: "ACTIVE",
    createdAt: "2026-08-23T16:00:00.000Z",
    updatedAt: "2026-08-24T07:00:00.000Z",
    expiresAt: "2026-09-23T16:00:00.000Z",
    landlord: {
      id: "landlord-05",
      name: "Thảo My (Bạn cùng phòng)",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0933112233",
      zaloNumber: "0933112233",
      isVerified: true,
      joinDate: "2024-02-14",
      activeListingsCount: 1,
      responseRate: 100,
    },
    performance: {
      views: 310,
      leadsCount: 8,
      savedCount: 21,
      rankPosition: 12,
      rankTotal: 120,
    },
  },
  {
    id: "tro-107",
    slug: "phong-tro-da-nang-hai-chau-gan-dh-kinh-te-dh-ngoai-ngu",
    title: "Phòng trọ khép kín hiện đại Quận Hải Châu - Đà Nẵng, gần ĐH Ngoại Ngữ & ĐH Sư Phạm Kỹ Thuật",
    description: `Phòng trọ mới xây 100% tại trung tâm Quận Hải Châu, TP. Đà Nẵng.

- Diện tích 25m2 gác lửng đúc bê tông ốp gỗ sang trọng.
- Trang bị: Điều hòa Panasonic Inverter, tủ lạnh, bếp đá hoa cương, quạt thông gió, máy giặt dùng chung, giàn phơi đồ thông minh.
- Nhà để xe rộng rãi có camera an ninh, cửa vân tay bảo mật, giờ giấc tự do không chung chủ.
- Vị trí trung tâm: Gần các trường ĐH Ngoại Ngữ Đà Nẵng, ĐH Kiến Trúc, ĐH Đông Á, chợ Mới Hải Châu.`,
    category: "PHONG_TRO",
    price: {
      monthly: 2600000,
      deposit: 2600000,
      electricity: 3500,
      water: 50000,
      internet: 70000,
      serviceFee: 30000,
    },
    area: 25,
    capacity: 2,
    bedroomsCount: 1,
    bathroomsCount: 1,
    images: [
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "Đà Nẵng",
      district: "Quận Hải Châu",
      ward: "Phường Hòa Thuận Tây",
      street: "Đường Trưng Nữ Vương",
      fullAddress: "Đường Trưng Nữ Vương, Phường Hòa Thuận Tây, Quận Hải Châu, Đà Nẵng",
      coordinates: {
        lat: 16.0544,
        lng: 108.2145,
      },
      nearbyLandmarks: ["ĐH Ngoại Ngữ Đà Nẵng", "ĐH Kiến Trúc Đà Nẵng", "Cầu Rồng"],
    },
    amenities: ["gac-lung", "dieu-hoa", "tu-lanh", "wc-rieng", "nong-lanh", "khong-chung-chu", "tu-do-gio-giac", "cho-de-xe", "khoa-van-tay"],
    vipTier: "VIP_SILVER",
    isVerified: true,
    isDirectOwner: true,
    status: "ACTIVE",
    createdAt: "2026-08-21T10:00:00.000Z",
    updatedAt: "2026-08-24T11:00:00.000Z",
    expiresAt: "2026-09-21T10:00:00.000Z",
    landlord: {
      id: "landlord-06",
      name: "Chú Tuấn Đà Nẵng",
      avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0905123456",
      zaloNumber: "0905123456",
      isVerified: true,
      joinDate: "2022-05-18",
      activeListingsCount: 6,
      responseRate: 96,
    },
    performance: {
      views: 540,
      leadsCount: 11,
      savedCount: 33,
      rankPosition: 6,
      rankTotal: 120,
    },
  },
  {
    id: "tro-108",
    slug: "nha-nguyen-can-chia-phong-binh-thanh-gan-nga-tu-hang-xanh",
    title: "Nhà nguyên căn 4 tầng chia phòng đường D2 / Nguyễn Gia Trí, Bình Thạnh - Tiện ở nhóm",
    description: `Cho thuê phòng trong nhà nguyên căn 4 tầng tại đường Nguyễn Gia Trí (D2 cũ), Phường 25, Quận Bình Thạnh.

- Mỗi phòng có diện tích 28m2 - 35m2 rộng rãi, có cửa sổ ban công sáng sủa.
- Nhà có sân thượng phơi đồ cực chill, bếp tầng trệt lớn đầy đủ dụng cụ nấu nướng.
- Tự quản lý, không chung chủ, camera an ninh 24/7, chỗ để xe rộng rãi miễn phí.
- Vị trí đắc địa: Đi bộ ra ĐH HUTECH, ĐH Ngoại Thương CS2, ĐH Giao Thông Vận Tải chỉ 2-5 phút.`,
    category: "NHA_NGUYEN_CAN",
    price: {
      monthly: 3800000,
      deposit: 3800000,
      electricity: 3500,
      water: 70000,
      internet: 70000,
      serviceFee: 50000,
    },
    area: 32,
    capacity: 3,
    bedroomsCount: 1,
    bathroomsCount: 1,
    images: [
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1540518614846-7ede433c4550?auto=format&fit=crop&w=1000&q=80",
    ],
    location: {
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Thạnh",
      ward: "Phường 25",
      street: "Nguyễn Gia Trí (D2)",
      fullAddress: "Nguyễn Gia Trí, Phường 25, Quận Bình Thạnh, TP. Hồ Chí Minh",
      coordinates: {
        lat: 10.8015,
        lng: 106.7142,
      },
      nearbyLandmarks: ["Đại học HUTECH", "ĐH Ngoại Thương CS2", "Ngã Tư Hàng Xanh", "Landmark 81"],
    },
    amenities: ["dieu-hoa", "tu-lanh", "may-giat", "wc-rieng", "nong-lanh", "khong-chung-chu", "tu-do-gio-giac", "cho-de-xe", "ban-cong", "bep-rieng"],
    vipTier: "VIP_GOLD",
    isVerified: true,
    isDirectOwner: true,
    status: "ACTIVE",
    createdAt: "2026-08-20T15:00:00.000Z",
    updatedAt: "2026-08-24T15:00:00.000Z",
    expiresAt: "2026-09-20T15:00:00.000Z",
    landlord: {
      id: "landlord-01",
      name: "Lữ Phước Linh",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
      phoneNumber: "0974188679",
      zaloNumber: "0974188679",
      isVerified: true,
      joinDate: "2023-04-15",
      activeListingsCount: 11,
      responseRate: 98,
    },
    performance: {
      views: 1150,
      leadsCount: 26,
      savedCount: 78,
      rankPosition: 4,
      rankTotal: 120,
    },
  }
];
