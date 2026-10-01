-- Migration: Membership Entitlement System

-- 1. VoucherStatus enum
CREATE TYPE "VoucherStatus" AS ENUM ('ACTIVE', 'USED', 'EXPIRED');

-- 2. Add allowedTier to MembershipBenefit
ALTER TABLE "MembershipBenefit" ADD COLUMN "allowedTier" "ListingPackageTier";

-- 3. Add freeActivationsUsed to Subscription
ALTER TABLE "Subscription" ADD COLUMN "freeActivationsUsed" INTEGER NOT NULL DEFAULT 0;

-- 4. Create MembershipVoucher table
CREATE TABLE "MembershipVoucher" (
  "id"                       TEXT NOT NULL,
  "amount"                   DECIMAL(14,2) NOT NULL,
  "status"                   "VoucherStatus" NOT NULL DEFAULT 'ACTIVE',
  "expiresAt"                TIMESTAMP(3) NOT NULL,
  "usedAt"                   TIMESTAMP(3),
  "createdAt"                TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "userId"                   TEXT NOT NULL,
  "subscriptionId"           TEXT NOT NULL,
  "listingPackagePurchaseId" TEXT,
  CONSTRAINT "MembershipVoucher_pkey" PRIMARY KEY ("id")
);

-- 5. Foreign keys
ALTER TABLE "MembershipVoucher" ADD CONSTRAINT "MembershipVoucher_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MembershipVoucher" ADD CONSTRAINT "MembershipVoucher_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MembershipVoucher" ADD CONSTRAINT "MembershipVoucher_listingPackagePurchaseId_fkey" FOREIGN KEY ("listingPackagePurchaseId") REFERENCES "ListingPackagePurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. Indexes
CREATE INDEX "MembershipVoucher_userId_idx" ON "MembershipVoucher"("userId");
CREATE INDEX "MembershipVoucher_subscriptionId_idx" ON "MembershipVoucher"("subscriptionId");
CREATE INDEX "MembershipVoucher_status_idx" ON "MembershipVoucher"("status");
CREATE INDEX "MembershipVoucher_expiresAt_idx" ON "MembershipVoucher"("expiresAt");
