-- AlterTable
ALTER TABLE "Listing" DROP COLUMN IF EXISTS "isFeatured",
ADD COLUMN IF NOT EXISTS "packageExpiredAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "priorityLevel" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "vipTier" "ListingPackageTier" NOT NULL DEFAULT 'NORMAL';

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Listing_status_priorityLevel_isVerified_publishedAt_idx" ON "Listing"("status", "priorityLevel" DESC, "isVerified" DESC, "publishedAt" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Listing_priorityLevel_idx" ON "Listing"("priorityLevel");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Listing_vipTier_idx" ON "Listing"("vipTier");
