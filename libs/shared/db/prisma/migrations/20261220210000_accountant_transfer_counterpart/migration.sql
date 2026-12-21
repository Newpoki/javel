-- AlterTable
ALTER TABLE "accountant_transaction" ADD COLUMN     "counterpartId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "accountant_transaction_counterpartId_key" ON "accountant_transaction"("counterpartId");

-- AddForeignKey
ALTER TABLE "accountant_transaction" ADD CONSTRAINT "accountant_transaction_counterpartId_fkey" FOREIGN KEY ("counterpartId") REFERENCES "accountant_transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
