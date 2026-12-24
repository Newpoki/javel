-- When the bank debited a transaction, or credited it. Those already there are taken as debited on
-- their own day, once it has come (in France); internal transfers are at once, whatever their day.
-- Prisma runs statements one by one: the transaction applies everything or nothing.

BEGIN;

-- AlterTable
ALTER TABLE "accountant_transaction" ADD COLUMN "debitedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "accountant_recurrence" ADD COLUMN "debitedAt" TIMESTAMP(3);

UPDATE "accountant_transaction"
SET "debitedAt" = "date"::TIMESTAMP(3)
WHERE "date" <= (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Paris')::DATE
    OR "counterpartId" IS NOT NULL
    OR "opening";

UPDATE "accountant_recurrence" SET "debitedAt" = "createdAt" WHERE "kind" = 'TRANSFER';

COMMIT;
