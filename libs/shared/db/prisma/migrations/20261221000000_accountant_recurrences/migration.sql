-- CreateEnum
CREATE TYPE "AccountantRecurrenceKind" AS ENUM ('EXPENSE', 'INCOME', 'TRANSFER');

-- AlterTable
ALTER TABLE "accountant_transaction" ADD COLUMN     "occurrence" TEXT,
ADD COLUMN     "recurrenceId" TEXT;

-- CreateTable
CREATE TABLE "accountant_recurrence" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" "AccountantRecurrenceKind" NOT NULL,
    "destinationAccountId" TEXT,
    "label" TEXT NOT NULL,
    "incomeLabel" TEXT,
    "amount" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "firstMonth" TEXT NOT NULL,
    "lastMonth" TEXT,
    "generatedThrough" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accountant_recurrence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accountant_recurrence_tag" (
    "recurrenceId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "accountant_recurrence_tag_pkey" PRIMARY KEY ("recurrenceId","tagId")
);

-- CreateIndex
CREATE INDEX "accountant_recurrence_accountId_idx" ON "accountant_recurrence"("accountId");

-- CreateIndex
CREATE INDEX "accountant_recurrence_destinationAccountId_idx" ON "accountant_recurrence"("destinationAccountId");

-- CreateIndex
CREATE INDEX "accountant_recurrence_tag_tagId_idx" ON "accountant_recurrence_tag"("tagId");

-- CreateIndex
CREATE UNIQUE INDEX "accountant_transaction_recurrenceId_occurrence_accountId_key" ON "accountant_transaction"("recurrenceId", "occurrence", "accountId");

-- AddForeignKey
ALTER TABLE "accountant_transaction" ADD CONSTRAINT "accountant_transaction_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "accountant_recurrence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_recurrence" ADD CONSTRAINT "accountant_recurrence_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_recurrence" ADD CONSTRAINT "accountant_recurrence_destinationAccountId_fkey" FOREIGN KEY ("destinationAccountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_recurrence_tag" ADD CONSTRAINT "accountant_recurrence_tag_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "accountant_recurrence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_recurrence_tag" ADD CONSTRAINT "accountant_recurrence_tag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "accountant_tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

