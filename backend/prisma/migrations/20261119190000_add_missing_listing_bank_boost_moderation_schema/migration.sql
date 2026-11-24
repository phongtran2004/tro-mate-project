-- Brings the migration history in line with schema.prisma.
-- These objects were previously created only with `prisma db push`, so a database built
-- from migrations alone was missing them. Every statement is guarded (IF NOT EXISTS /
-- duplicate_object) so the migration also applies cleanly to databases that already
-- contain part of these objects.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "VerificationStatus" AS ENUM ('NONE', 'PENDING', 'VERIFIED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable: Listing (AI moderation result, spotlight boost, verification dossier, video)
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "aiFlags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "aiSummary" TEXT;
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "aiTrustScore" INTEGER DEFAULT 85;
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "boostCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "spotlightExpiresAt" TIMESTAMP(3);
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "verificationNote" TEXT;
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "verificationRejectionReason" TEXT;
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'NONE';
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "verificationSubmittedAt" TIMESTAMP(3);
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "videoThumbnail" TEXT;
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "videoUrl" TEXT;

-- AlterTable: User (bank account receiving withdrawals)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bankAccountHolder" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bankAccountNumber" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bankAutoQr" BOOLEAN DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bankCode" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bankName" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ListingModerationHistory" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "moderatorId" TEXT,
    "action" TEXT NOT NULL,
    "oldStatus" "ListingStatus",
    "newStatus" "ListingStatus",
    "reason" TEXT,
    "aiTrustScore" INTEGER,
    "aiFlags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingModerationHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ListingBoostHistory" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "cost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "isFree" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingBoostHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ListingModerationHistory_listingId_idx" ON "ListingModerationHistory"("listingId");
CREATE INDEX IF NOT EXISTS "ListingModerationHistory_moderatorId_idx" ON "ListingModerationHistory"("moderatorId");
CREATE INDEX IF NOT EXISTS "ListingModerationHistory_createdAt_idx" ON "ListingModerationHistory"("createdAt");
CREATE INDEX IF NOT EXISTS "ListingBoostHistory_listingId_idx" ON "ListingBoostHistory"("listingId");
CREATE INDEX IF NOT EXISTS "ListingBoostHistory_userId_idx" ON "ListingBoostHistory"("userId");
CREATE INDEX IF NOT EXISTS "ListingBoostHistory_createdAt_idx" ON "ListingBoostHistory"("createdAt");
CREATE INDEX IF NOT EXISTS "Listing_verificationStatus_idx" ON "Listing"("verificationStatus");
CREATE INDEX IF NOT EXISTS "Listing_spotlightExpiresAt_idx" ON "Listing"("spotlightExpiresAt");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "ListingModerationHistory" ADD CONSTRAINT "ListingModerationHistory_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ListingModerationHistory" ADD CONSTRAINT "ListingModerationHistory_moderatorId_fkey" FOREIGN KEY ("moderatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ListingBoostHistory" ADD CONSTRAINT "ListingBoostHistory_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ListingBoostHistory" ADD CONSTRAINT "ListingBoostHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
