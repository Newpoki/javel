-- The money an account held when created becomes its opening transaction, an income or an expense
-- dated on the day it was created (in France), which nobody changes; the balance goes. Prisma runs
-- statements one by one: the transaction applies everything or nothing.

BEGIN;

-- AlterTable
ALTER TABLE "accountant_transaction" ADD COLUMN "opening" BOOLEAN NOT NULL DEFAULT false;

INSERT INTO "accountant_transaction" ("id", "accountId", "kind", "label", "amount", "date", "opening", "createdById", "createdAt", "updatedAt")
SELECT
    gen_random_uuid()::TEXT,
    "id",
    CASE WHEN "initialBalance" > 0 THEN 'INCOME'::"AccountantTransactionKind" ELSE 'EXPENSE'::"AccountantTransactionKind" END,
    'Solde de départ',
    ABS("initialBalance"),
    ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Paris')::DATE,
    true,
    "ownerId",
    "createdAt",
    CURRENT_TIMESTAMP
FROM "accountant_account"
WHERE "initialBalance" <> 0;

-- AlterTable
ALTER TABLE "accountant_account" DROP COLUMN "initialBalance";

COMMIT;
