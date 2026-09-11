-- Align persisted attributes with the class diagram.
ALTER TABLE "Listing"
ADD COLUMN "isAvailable" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Favorite"
ADD COLUMN "isFavorite" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
