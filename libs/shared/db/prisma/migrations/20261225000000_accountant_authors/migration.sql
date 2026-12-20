-- AlterTable
ALTER TABLE "accountant_recurrence" ADD COLUMN     "createdById" TEXT;

-- AlterTable
ALTER TABLE "accountant_transaction" ADD COLUMN     "createdById" TEXT;

-- What exists so far was added by the owners of the accounts.
UPDATE "accountant_recurrence" AS r
SET "createdById" = a."ownerId"
FROM "accountant_account" AS a
WHERE a."id" = r."accountId";

UPDATE "accountant_transaction" AS t
SET "createdById" = a."ownerId"
FROM "accountant_account" AS a
WHERE a."id" = t."accountId";

-- CreateIndex
CREATE INDEX "accountant_recurrence_createdById_idx" ON "accountant_recurrence"("createdById");

-- CreateIndex
CREATE INDEX "accountant_transaction_createdById_idx" ON "accountant_transaction"("createdById");

-- AddForeignKey
ALTER TABLE "accountant_transaction" ADD CONSTRAINT "accountant_transaction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_recurrence" ADD CONSTRAINT "accountant_recurrence_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
