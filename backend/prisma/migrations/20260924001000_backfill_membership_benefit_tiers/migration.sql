-- Backfill the configured VIP tier for existing FREE_LISTING benefits.
-- New installations receive the same values from seed data; this migration
-- makes the entitlement feature safe for databases that already have packages.
UPDATE "MembershipBenefit" AS benefit
SET "allowedTier" = CASE
  WHEN package."priorityLevel" >= 10 THEN 'VIP_DIAMOND'::"ListingPackageTier"
  WHEN package."priorityLevel" >= 5 THEN 'VIP_GOLD'::"ListingPackageTier"
  ELSE 'VIP_SILVER'::"ListingPackageTier"
END
FROM "MembershipPackage" AS package
WHERE benefit."membershipPackageId" = package.id
  AND benefit.type = 'FREE_LISTING'
  AND benefit."allowedTier" IS NULL;
