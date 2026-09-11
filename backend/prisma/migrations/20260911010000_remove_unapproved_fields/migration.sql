-- Remove attributes that are not part of the approved class diagram.
ALTER TABLE "Listing" DROP COLUMN "isAvailable";
ALTER TABLE "Favorite" DROP COLUMN "isFavorite";
