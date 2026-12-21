-- Tags belong to an account from now on, instead of a user. Each tag is copied into every account
-- that uses it, through a transaction or a recurrence, both sides of a recurring transfer alike; a
-- tag used nowhere is copied into every account of its owner. The copies take over the links, then
-- the tags of users go.
--
-- Prisma runs the statements of a migration one by one: the transaction keeps the temporary table
-- until the end, and applies everything or nothing. A first version without it stopped after
-- the first two statements, hence their IF EXISTS and IF NOT EXISTS.

BEGIN;

DROP INDEX IF EXISTS "accountant_tag_ownerId_name_key";
ALTER TABLE "accountant_tag" ADD COLUMN IF NOT EXISTS "accountId" TEXT;

CREATE TEMPORARY TABLE "accountant_tag_copy" ON COMMIT DROP AS
WITH "used" AS (
    SELECT "link"."tagId", "transaction"."accountId"
    FROM "accountant_transaction_tag" AS "link"
    JOIN "accountant_transaction" AS "transaction" ON "transaction"."id" = "link"."transactionId"
    UNION
    SELECT "link"."tagId", "recurrence"."accountId"
    FROM "accountant_recurrence_tag" AS "link"
    JOIN "accountant_recurrence" AS "recurrence" ON "recurrence"."id" = "link"."recurrenceId"
    UNION
    SELECT "link"."tagId", "recurrence"."destinationAccountId"
    FROM "accountant_recurrence_tag" AS "link"
    JOIN "accountant_recurrence" AS "recurrence" ON "recurrence"."id" = "link"."recurrenceId"
    WHERE "recurrence"."destinationAccountId" IS NOT NULL
),
"unused" AS (
    SELECT "tag"."id" AS "tagId", "account"."id" AS "accountId"
    FROM "accountant_tag" AS "tag"
    JOIN "accountant_account" AS "account" ON "account"."ownerId" = "tag"."ownerId"
    WHERE NOT EXISTS (SELECT 1 FROM "used" WHERE "used"."tagId" = "tag"."id")
)
SELECT "pair"."tagId", "pair"."accountId", gen_random_uuid()::TEXT AS "copyId"
FROM (SELECT * FROM "used" UNION SELECT * FROM "unused") AS "pair";

INSERT INTO "accountant_tag" ("id", "ownerId", "accountId", "name", "color", "createdAt", "updatedAt")
SELECT "copy"."copyId", "tag"."ownerId", "copy"."accountId", "tag"."name", "tag"."color", "tag"."createdAt", "tag"."updatedAt"
FROM "accountant_tag_copy" AS "copy"
JOIN "accountant_tag" AS "tag" ON "tag"."id" = "copy"."tagId";

UPDATE "accountant_transaction_tag" AS "link"
SET "tagId" = "copy"."copyId"
FROM "accountant_tag_copy" AS "copy", "accountant_transaction" AS "transaction"
WHERE "transaction"."id" = "link"."transactionId"
  AND "copy"."tagId" = "link"."tagId"
  AND "copy"."accountId" = "transaction"."accountId";

UPDATE "accountant_recurrence_tag" AS "link"
SET "tagId" = "copy"."copyId"
FROM "accountant_tag_copy" AS "copy", "accountant_recurrence" AS "recurrence"
WHERE "recurrence"."id" = "link"."recurrenceId"
  AND "copy"."tagId" = "link"."tagId"
  AND "copy"."accountId" = "recurrence"."accountId";

-- Every link now points to a copy.
DELETE FROM "accountant_tag" WHERE "accountId" IS NULL;

ALTER TABLE "accountant_tag" DROP CONSTRAINT "accountant_tag_ownerId_fkey";
ALTER TABLE "accountant_tag" DROP COLUMN "ownerId";
ALTER TABLE "accountant_tag" ALTER COLUMN "accountId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "accountant_tag_accountId_name_key" ON "accountant_tag"("accountId", "name");

-- AddForeignKey
ALTER TABLE "accountant_tag" ADD CONSTRAINT "accountant_tag_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
