import { MembershipPackage, TransactionHistory, UserWallet } from "@/types/package";

export const MOCK_MEMBERSHIP_PACKAGES: MembershipPackage[] = [
  {
    id: "pkg-basic",
    name: "Hội viên Cơ bản",
    tagline: "Phù hợp với môi giới mới hoặc chủ nhà có giỏ hàng nhỏ (1 - 5 phòng)",
    monthlyPrice: 467000,
    originalPrice: 675000,
    discountPercent: 31,
    isPopular: false,
    features: [
      "Đăng tin nhanh chóng không giới hạn",
      "Hỗ trợ viết nội dung bằng AI Trọ Mate (100 lượt)",
      "Hỗ trợ gắn vị trí chính xác trên bản đồ",
      "Dashboard quản lý dãy trọ & phòng thực tế cơ bản"
    ],
    vouchers: {
      normalListingVouchers: 15,
      pushListingVouchers: 15,
      vipListingVouchers: 0,
    },
    benefits: [
      "15 voucher giảm 35.000 đ mỗi lần đăng Tin Thường",
      "15 voucher giảm 10.000 đ mỗi lần đẩy Tin Thường",
      "Báo cáo hiệu quả tin đăng 7 ngày"
    ]
  },
  {
    id: "pkg-standard",
    name: "Hội viên Tiêu chuẩn",
    tagline: "Phù hợp với chủ nhà chuyên nghiệp có giỏ hàng từ 10 - 30 phòng trọ",
    monthlyPrice: 1267000,
    originalPrice: 1890000,
    discountPercent: 33,
    isPopular: true,
    features: [
      "Tất cả quyền lợi của gói Cơ bản",
      "Ưu tiên hiển thị trên trang danh sách tìm kiếm",
      "Huy hiệu Chủ Trọ Xác Thực (Tăng 3.5x tỷ lệ click)",
      "CRM Quản lý khách hàng tiềm năng & tự động nhắc hẹn xem phòng",
      "AI Trọ Mate không giới hạn lượt viết bài & phân tích giá thị trường"
    ],
    vouchers: {
      normalListingVouchers: 30,
      pushListingVouchers: 30,
      vipListingVouchers: 1,
    },
    benefits: [
      "30 voucher giảm 35.000 đ mỗi lần đăng Tin Thường",
      "30 voucher giảm 10.000 đ mỗi lần đẩy Tin Thường",
      "1 voucher giảm 400.000 đ mỗi lần đăng Tin VIP Vàng",
      "Hỗ trợ chăm sóc khách hàng 24/7 qua Hotline riêng"
    ]
  },
  {
    id: "pkg-premium",
    name: "Hội viên Cao cấp",
    tagline: "Phù hợp với hệ thống chuỗi căn hộ mini, KTX quy mô lớn (>30 phòng)",
    monthlyPrice: 2200000,
    originalPrice: 3590000,
    discountPercent: 39,
    isPopular: false,
    features: [
      "Tất cả quyền lợi của gói Tiêu chuẩn",
      "Top 1 đề xuất trong kết quả Trợ lý AI Trọ Mate",
      "Gắn nhãn VIP Kim Cương độc quyền nổi bật trên bản đồ",
      "Quản lý đa tòa nhà, tính toán hóa đơn điện nước tự động",
      "Chuyên viên chăm sóc tài khoản riêng 1:1"
    ],
    vouchers: {
      normalListingVouchers: 50,
      pushListingVouchers: 50,
      vipListingVouchers: 3,
    },
    benefits: [
      "50 voucher giảm 35.000 đ mỗi lần đăng Tin Thường",
      "50 voucher giảm 10.000 đ mỗi lần đẩy Tin Thường",
      "3 voucher giảm 400.000 đ mỗi lần đăng Tin VIP Kim Cương",
      "Huy hiệu Đối tác Chiến lược Trọ Mate"
    ]
  }
];

export const MOCK_WALLET: UserWallet = {
  mainBalance: 1500000,
  promoBalance: 350000,
  virtualAccountNumber: "BDSVN053183893",
};

export const MOCK_TRANSACTIONS: TransactionHistory[] = [
  {
    id: "tx-01",
    type: "DEPOSIT",
    amount: 2000000,
    description: "Nạp tiền vào tài khoản chính qua VNPay QR",
    createdAt: "2026-08-15T08:30:00.000Z",
    status: "SUCCESS"
  },
  {
    id: "tx-02",
    type: "PAY_VIP",
    amount: 350000,
    description: "Nâng cấp VIP Kim Cương tin đăng mã #46185894",
    createdAt: "2026-08-15T09:00:00.000Z",
    status: "SUCCESS"
  },
  {
    id: "tx-03",
    type: "PUSH_LISTING",
    amount: 25000,
    description: "Đẩy tin tự động x1.5 lượt xem (Tin #46185894)",
    createdAt: "2026-08-20T12:00:00.000Z",
    status: "SUCCESS"
  }
];
