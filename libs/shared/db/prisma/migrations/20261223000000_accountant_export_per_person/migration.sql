-- CreateTable
CREATE TABLE "accountant_export_document" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "spreadsheetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accountant_export_document_pkey" PRIMARY KEY ("id")
);

-- The documents exported so far are in the Google Drive of the owners of the accounts.
INSERT INTO "accountant_export_document" ("id", "accountId", "userId", "spreadsheetId", "updatedAt")
SELECT gen_random_uuid()::text, "id", "ownerId", "spreadsheetId", CURRENT_TIMESTAMP
FROM "accountant_account"
WHERE "spreadsheetId" IS NOT NULL;

-- AlterTable
ALTER TABLE "accountant_account" DROP COLUMN "spreadsheetId";

-- CreateIndex
CREATE INDEX "accountant_export_document_userId_idx" ON "accountant_export_document"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "accountant_export_document_accountId_userId_key" ON "accountant_export_document"("accountId", "userId");

-- AddForeignKey
ALTER TABLE "accountant_export_document" ADD CONSTRAINT "accountant_export_document_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_export_document" ADD CONSTRAINT "accountant_export_document_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
