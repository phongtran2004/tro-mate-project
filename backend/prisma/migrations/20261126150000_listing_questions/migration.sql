-- Hỏi đáp tự học theo từng tin: câu hỏi tin chưa trả lời được chuyển cho chủ trọ, câu trả lời được dùng lại.
-- Chỉ tạo bảng mới, không đổi bảng đang có.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "ListingQuestionStatus" AS ENUM ('OPEN', 'ANSWERED', 'DISMISSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ListingQuestion" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "status" "ListingQuestionStatus" NOT NULL DEFAULT 'OPEN',
    "answer" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),
    "listingId" TEXT NOT NULL,
    "askerId" TEXT,
    "visitorId" TEXT,

    CONSTRAINT "ListingQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ListingFaq" (
    "id" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "posterId" TEXT NOT NULL,
    "listingId" TEXT,
    "propertyId" TEXT,

    CONSTRAINT "ListingFaq_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ListingQuestion_listingId_status_topic_idx" ON "ListingQuestion"("listingId", "status", "topic");
CREATE INDEX IF NOT EXISTS "ListingQuestion_askerId_idx" ON "ListingQuestion"("askerId");
CREATE INDEX IF NOT EXISTS "ListingFaq_posterId_idx" ON "ListingFaq"("posterId");
CREATE UNIQUE INDEX IF NOT EXISTS "ListingFaq_listingId_topic_key" ON "ListingFaq"("listingId", "topic");
CREATE UNIQUE INDEX IF NOT EXISTS "ListingFaq_propertyId_topic_key" ON "ListingFaq"("propertyId", "topic");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "ListingQuestion" ADD CONSTRAINT "ListingQuestion_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  ALTER TABLE "ListingQuestion" ADD CONSTRAINT "ListingQuestion_askerId_fkey" FOREIGN KEY ("askerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  ALTER TABLE "ListingFaq" ADD CONSTRAINT "ListingFaq_posterId_fkey" FOREIGN KEY ("posterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  ALTER TABLE "ListingFaq" ADD CONSTRAINT "ListingFaq_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  ALTER TABLE "ListingFaq" ADD CONSTRAINT "ListingFaq_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
