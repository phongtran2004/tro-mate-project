-- Tình trạng cho thuê của phòng (trống / đang cho thuê). Chỉ thêm kiểu và cột mới có giá trị mặc định,
-- không đổi dữ liệu đang có: mọi phòng hiện tại được coi là trống cho tới khi chủ trọ ghi nhận cho thuê.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "RoomStatus" AS ENUM ('VACANT', 'OCCUPIED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "Room" ADD COLUMN IF NOT EXISTS "status" "RoomStatus" NOT NULL DEFAULT 'VACANT';
ALTER TABLE "Room" ADD COLUMN IF NOT EXISTS "occupiedAt" TIMESTAMP(3);
