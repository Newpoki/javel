-- CreateTable
CREATE TABLE "accountant_card" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "skin" TEXT NOT NULL,
    "holderName" TEXT NOT NULL,
    "lastDigits" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accountant_card_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "accountant_card_tokenHash_key" ON "accountant_card"("tokenHash");

-- CreateIndex
CREATE INDEX "accountant_card_accountId_createdById_idx" ON "accountant_card"("accountId", "createdById");

-- CreateIndex
CREATE INDEX "accountant_card_createdById_idx" ON "accountant_card"("createdById");

-- AddForeignKey
ALTER TABLE "accountant_card" ADD CONSTRAINT "accountant_card_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_card" ADD CONSTRAINT "accountant_card_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
