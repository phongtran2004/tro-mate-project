-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN "orderCode" BIGINT;

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_orderCode_key" ON "Transaction"("orderCode");

-- CreateIndex
CREATE INDEX "Transaction_orderCode_idx" ON "Transaction"("orderCode");
