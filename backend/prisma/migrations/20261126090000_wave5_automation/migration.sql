-- Đợt 5: tự động hóa lịch hẹn, kiểm tra còn phòng, thông báo tin mới phù hợp.
-- Chỉ thêm cột cho phép NULL nên chạy lại nhiều lần vẫn an toàn và không khóa bảng lâu.

-- AlterTable
ALTER TABLE "ViewingAppointment" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "availabilityConfirmedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "availabilityAskedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "matchAlertSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "category" TEXT,
ADD COLUMN IF NOT EXISTS "actionUrl" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Notification_userId_category_createdAt_idx" ON "Notification"("userId", "category", "createdAt");

-- Tin có sẵn trước khi có tính năng: coi như vừa được xác nhận còn phòng, để chu kỳ hỏi bắt đầu từ lúc
-- triển khai thay vì hỏi (rồi ẩn) hàng loạt tin cũ cùng một lúc. Tin cũ cũng không gửi thông báo "tin mới".
UPDATE "Listing" SET "availabilityConfirmedAt" = CURRENT_TIMESTAMP WHERE "availabilityConfirmedAt" IS NULL;
UPDATE "Listing" SET "matchAlertSentAt" = CURRENT_TIMESTAMP WHERE "matchAlertSentAt" IS NULL AND "status" <> 'DRAFT' AND "status" <> 'PENDING';
