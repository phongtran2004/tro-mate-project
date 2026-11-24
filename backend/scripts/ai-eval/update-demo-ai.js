/**
 * CẢNH BÁO: script này GHI ĐÈ điểm tin cậy / tóm tắt AI của các tin đăng bằng giá trị đặt sẵn,
 * không phải kết quả kiểm duyệt thật. Chỉ dùng để dựng dữ liệu minh họa trên máy cá nhân;
 * không chạy trên cơ sở dữ liệu dùng để demo, đo đạc hay báo cáo số liệu kiểm duyệt.
 */
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const listings = await prisma.$queryRawUnsafe(`
    SELECT id, title, status FROM "Listing" LIMIT 10;
  `);
  console.log('Current listings:', listings);

  // Set AI moderation fields for all listings
  await prisma.$executeRawUnsafe(`
    UPDATE "Listing"
    SET "aiTrustScore" = 92,
        "aiSummary" = 'Nội dung phòng trọ đầy đủ tiện nghi, vị trí an ninh, giá cả phù hợp thị trường khu vực.',
        "aiFlags" = ARRAY['Đầy đủ nội thất']
    WHERE "aiTrustScore" IS NULL OR "aiTrustScore" = 85;
  `);

  if (listings.length > 0) {
    await prisma.$executeRawUnsafe(`
      UPDATE "Listing"
      SET "status" = 'PENDING',
          "aiTrustScore" = 62,
          "aiSummary" = 'Cần lưu ý: Giá thuê có chênh lệch so với mặt bằng chung, cần xác minh địa chỉ thực tế.',
          "aiFlags" = ARRAY['Giá bất thường', 'Mô tả cần xác minh']
      WHERE "id" = '${listings[0].id}';
    `);
    console.log(`Updated listing ${listings[0].id} as PENDING with AI score 62.`);
  }

  if (listings.length > 1) {
    await prisma.$executeRawUnsafe(`
      UPDATE "Listing"
      SET "status" = 'PENDING',
          "aiTrustScore" = 94,
          "aiSummary" = 'Thông tin chuẩn mực, hình ảnh thực tế chất lượng cao, an toàn phê duyệt ngay.',
          "aiFlags" = ARRAY['Đạt chuẩn Tro-Mate']
      WHERE "id" = '${listings[1].id}';
    `);
    console.log(`Updated listing ${listings[1].id} as PENDING with AI score 94.`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
