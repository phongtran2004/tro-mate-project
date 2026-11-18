import { PrismaClient, VoucherStatus, PackageStatus, ListingPackageTier } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🚀 Bắt đầu seed voucher cho tài khoản 0358102981...');

  // 1. Tìm user theo số điện thoại
  const user = await prisma.user.findFirst({
    where: {
      phoneNumber: { number: '0358102981' },
    },
    include: {
      phoneNumber: true,
      wallet: true,
      subscriptions: {
        include: { membershipPackage: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!user) {
    throw new Error('❌ Không tìm thấy người dùng có số điện thoại 0358102981!');
  }

  console.log(`👤 Người dùng tìm thấy: ${user.fullName} (${user.email}), ID: ${user.id}`);

  // 2. Đảm bảo có Gói Hội Viên VIP Kim Cương đang hoạt động
  let activeSub = user.subscriptions.find(
    (s) => s.status === 'ACTIVE' && new Date(s.endAt) > new Date()
  );

  let diamondPkg = await prisma.membershipPackage.findFirst({
    where: { name: { contains: 'Kim Cương' } },
  });

  if (!diamondPkg) {
    diamondPkg = await prisma.membershipPackage.findFirst({
      where: { status: PackageStatus.ACTIVE },
      orderBy: { priorityLevel: 'desc' },
    });
  }

  if (!diamondPkg) {
    throw new Error('❌ Không tìm thấy gói hội viên nào trong hệ thống!');
  }

  const now = new Date();
  const futureExpiry = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000); // 60 ngày sau

  if (!activeSub) {
    console.log('📦 Đang tạo mới Subscription VIP Kim Cương hoạt động cho user...');
    activeSub = await prisma.subscription.create({
      data: {
        userId: user.id,
        membershipPackageId: diamondPkg.id,
        startAt: now,
        endAt: futureExpiry,
        status: 'ACTIVE',
        freeActivationsUsed: 0,
      },
      include: { membershipPackage: true },
    });
  } else {
    console.log(`📦 Subscription hiện tại ID: ${activeSub.id} (${activeSub.membershipPackage?.name})`);
    // Reset freeActivationsUsed về 0 và gia hạn ngày hết hạn nếu cần
    activeSub = await prisma.subscription.update({
      where: { id: activeSub.id },
      data: {
        endAt: futureExpiry,
        freeActivationsUsed: 0,
        status: 'ACTIVE',
      },
      include: { membershipPackage: true },
    });
  }

  // 3. Đảm bảo ví có số dư sẵn sàng để test thanh toán
  if (!user.wallet) {
    await prisma.wallet.create({
      data: {
        userId: user.id,
        balance: 2000000,
      },
    });
    console.log('💳 Đã tạo ví mới với số dư: 2.000.000 đ');
  } else if (Number(user.wallet.balance) < 500000) {
    await prisma.wallet.update({
      where: { id: user.wallet.id },
      data: { balance: 2000000 },
    });
    console.log('💳 Đã nạp thêm số dư ví lên: 2.000.000 đ');
  } else {
    console.log(`💳 Số dư ví hiện tại: ${Number(user.wallet.balance).toLocaleString('vi-VN')} đ`);
  }

  // 4. Danh sách các voucher cần seed
  const vouchersToCreate = [
    // --- VOUCHER ĐANG HOẠT ĐỘNG (ACTIVE) ĐA DẠNG MỆNH GIÁ ---
    { amount: 20000, status: VoucherStatus.ACTIVE, daysValid: 30, desc: 'Voucher 20.000đ (test chiết khấu nhỏ)' },
    { amount: 20000, status: VoucherStatus.ACTIVE, daysValid: 30, desc: 'Voucher 20.000đ (thẻ thứ 2)' },
    { amount: 50000, status: VoucherStatus.ACTIVE, daysValid: 30, desc: 'Voucher 50.000đ (chuẩn Gói VIP Pro - Thẻ 1)' },
    { amount: 50000, status: VoucherStatus.ACTIVE, daysValid: 30, desc: 'Voucher 50.000đ (chuẩn Gói VIP Pro - Thẻ 2)' },
    { amount: 50000, status: VoucherStatus.ACTIVE, daysValid: 30, desc: 'Voucher 50.000đ (chuẩn Gói VIP Pro - Thẻ 3)' },
    { amount: 100000, status: VoucherStatus.ACTIVE, daysValid: 45, desc: 'Voucher 100.000đ (đúng bằng 1 lượt Đẩy tin Spotlight - Thẻ 1)' },
    { amount: 100000, status: VoucherStatus.ACTIVE, daysValid: 45, desc: 'Voucher 100.000đ (đúng bằng 1 lượt Đẩy tin Spotlight - Thẻ 2)' },
    { amount: 150000, status: VoucherStatus.ACTIVE, daysValid: 60, desc: 'Voucher 150.000đ (chuẩn Gói VIP Kim Cương - Thẻ 1)' },
    { amount: 150000, status: VoucherStatus.ACTIVE, daysValid: 60, desc: 'Voucher 150.000đ (chuẩn Gói VIP Kim Cương - Thẻ 2)' },
    { amount: 200000, status: VoucherStatus.ACTIVE, daysValid: 60, desc: 'Voucher 200.000đ (thanh toán gói dài ngày)' },
    { amount: 500000, status: VoucherStatus.ACTIVE, daysValid: 90, desc: 'Voucher 500.000đ (voucher khủng VIP Đăng tin trọn gói)' },

    // --- VOUCHER HẾT HẠN (EXPIRED) ĐỂ TEST TAB HẾT HẠN ---
    { amount: 50000, status: VoucherStatus.EXPIRED, daysValid: -10, desc: 'Voucher 50.000đ (đã hết hạn 10 ngày trước)' },
    { amount: 100000, status: VoucherStatus.EXPIRED, daysValid: -3, desc: 'Voucher 100.000đ (đã hết hạn 3 ngày trước)' },
  ];

  console.log(`\n🎁 Đang chèn ${vouchersToCreate.length} voucher mới...`);

  for (const v of vouchersToCreate) {
    const expiresAt = new Date(now.getTime() + v.daysValid * 24 * 60 * 60 * 1000);
    const created = await prisma.membershipVoucher.create({
      data: {
        userId: user.id,
        subscriptionId: activeSub.id,
        amount: v.amount,
        status: v.status,
        expiresAt,
        usedAt: null,
      },
    });
    console.log(`   + [${v.status}] ${v.amount.toLocaleString('vi-VN')} đ (Hạn: ${expiresAt.toLocaleDateString('vi-VN')}) - ${v.desc}`);
  }

  // 5. Thống kê tổng hợp sau khi seed
  const allVouchers = await prisma.membershipVoucher.findMany({
    where: { userId: user.id },
    orderBy: [{ status: 'asc' }, { amount: 'desc' }],
  });

  const activeVouchers = allVouchers.filter((v) => v.status === VoucherStatus.ACTIVE && new Date(v.expiresAt) > now);
  const usedVouchers = allVouchers.filter((v) => v.status === VoucherStatus.USED);
  const expiredVouchers = allVouchers.filter((v) => v.status === VoucherStatus.EXPIRED || new Date(v.expiresAt) <= now);

  console.log('\n============================================================');
  console.log(`🎉 HOÀN TẤT SEED VOUCHER CHO SĐT 0358102981!`);
  console.log(`   - Tổng số voucher: ${allVouchers.length}`);
  console.log(`   - Đang hoạt động (ACTIVE): ${activeVouchers.length} voucher (Tổng trị giá: ${activeVouchers.reduce((s, v) => s + Number(v.amount), 0).toLocaleString('vi-VN')} đ)`);
  console.log(`     * 20.000đ : ${activeVouchers.filter(v => Number(v.amount) === 20000).length} thẻ`);
  console.log(`     * 50.000đ : ${activeVouchers.filter(v => Number(v.amount) === 50000).length} thẻ`);
  console.log(`     * 100.000đ: ${activeVouchers.filter(v => Number(v.amount) === 100000).length} thẻ (Free 1 lượt Đẩy tin Spotlight)`);
  console.log(`     * 150.000đ: ${activeVouchers.filter(v => Number(v.amount) === 150000).length} thẻ`);
  console.log(`     * 200.000đ: ${activeVouchers.filter(v => Number(v.amount) === 200000).length} thẻ`);
  console.log(`     * 500.000đ: ${activeVouchers.filter(v => Number(v.amount) === 500000).length} thẻ`);
  console.log(`   - Đã sử dụng (USED): ${usedVouchers.length} voucher`);
  console.log(`   - Hết hạn (EXPIRED): ${expiredVouchers.length} voucher`);
  console.log(`   - Vé kích hoạt VIP miễn phí (FREE_VIP_QUOTA): 30 lượt VIP Kim Cương`);
  console.log(`   - Lượt đẩy tin Spotlight miễn phí: 5 lượt (Gói VIP Kim Cương)`);
  console.log('============================================================\n');
}

main()
  .catch((e) => {
    console.error('❌ Lỗi khi seed voucher:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
