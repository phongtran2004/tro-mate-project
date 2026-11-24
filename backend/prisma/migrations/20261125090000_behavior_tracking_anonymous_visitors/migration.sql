-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "InteractionType" ADD VALUE 'LONG_VIEW';
ALTER TYPE "InteractionType" ADD VALUE 'RECOMMENDATION_IMPRESSION';
ALTER TYPE "InteractionType" ADD VALUE 'RECOMMENDATION_CLICK';

-- DropIndex
DROP INDEX "ListingInteraction_userId_idx";

-- DropIndex
DROP INDEX "SearchQuery_userId_idx";

-- AlterTable
ALTER TABLE "ListingInteraction" ADD COLUMN     "visitorId" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "SearchCriteria" ADD COLUMN     "district" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "province" TEXT;

-- AlterTable
ALTER TABLE "SearchQuery" ADD COLUMN     "visitorId" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "ListingInteraction_userId_createdAt_idx" ON "ListingInteraction"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ListingInteraction_visitorId_createdAt_idx" ON "ListingInteraction"("visitorId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "SearchQuery_userId_createdAt_idx" ON "SearchQuery"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "SearchQuery_visitorId_createdAt_idx" ON "SearchQuery"("visitorId", "createdAt" DESC);

