-- AlterTable
ALTER TABLE "accountant_transaction" ADD COLUMN     "cardId" TEXT;

-- CreateIndex
CREATE INDEX "accountant_transaction_cardId_createdAt_idx" ON "accountant_transaction"("cardId", "createdAt");

-- AddForeignKey
ALTER TABLE "accountant_transaction" ADD CONSTRAINT "accountant_transaction_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "accountant_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

