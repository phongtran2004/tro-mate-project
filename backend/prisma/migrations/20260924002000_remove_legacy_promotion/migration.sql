-- DropForeignKey
ALTER TABLE "Transaction" DROP CONSTRAINT IF EXISTS "Transaction_promotionId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "Transaction_promotionId_idx";

-- AlterTable
ALTER TABLE "Transaction" DROP COLUMN IF EXISTS "promotionId";

-- DropTable
DROP TABLE IF EXISTS "Promotion";

-- DropEnum
DROP TYPE IF EXISTS "PromotionStatus";
