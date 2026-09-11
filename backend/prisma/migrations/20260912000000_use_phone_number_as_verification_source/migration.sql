-- PhoneNumber existence is the single source of truth for phone verification.
ALTER TABLE "User" DROP COLUMN "phoneVerified";
