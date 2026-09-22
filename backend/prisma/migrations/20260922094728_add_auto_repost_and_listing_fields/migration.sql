-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "autoRepostEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "contactName" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "electricityPrice" DECIMAL(14,2),
ADD COLUMN     "internetPrice" DECIMAL(14,2),
ADD COLUMN     "lastRepostedAt" TIMESTAMP(3),
ADD COLUMN     "waterPrice" DECIMAL(14,2);
