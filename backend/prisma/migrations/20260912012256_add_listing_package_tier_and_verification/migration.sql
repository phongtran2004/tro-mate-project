/*
  Warnings:

  - You are about to drop the column `durationDays` on the `ListingPackage` table. All the data in the column will be lost.
  - You are about to drop the column `price` on the `ListingPackage` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "ListingPackageTier" AS ENUM ('NORMAL', 'VIP_SILVER', 'VIP_GOLD', 'VIP_DIAMOND');

-- AlterTable
ALTER TABLE "Favorite" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ListingPackage" DROP COLUMN "durationDays",
DROP COLUMN "price",
ADD COLUMN     "dailyPrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "tier" "ListingPackageTier" NOT NULL DEFAULT 'NORMAL';

-- AlterTable
ALTER TABLE "ListingPackagePurchase" ADD COLUMN     "daysCount" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE INDEX "Listing_isVerified_idx" ON "Listing"("isVerified");

-- CreateIndex
CREATE INDEX "ListingPackage_tier_idx" ON "ListingPackage"("tier");
