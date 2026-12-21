-- CreateEnum
CREATE TYPE "AccountantTransactionKind" AS ENUM ('EXPENSE', 'INCOME');

-- CreateEnum
CREATE TYPE "AccountantCurrency" AS ENUM ('EUR');

-- CreateTable
CREATE TABLE "accountant_account" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "initialBalance" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accountant_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accountant_transaction" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" "AccountantTransactionKind" NOT NULL,
    "label" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" "AccountantCurrency" NOT NULL DEFAULT 'EUR',
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accountant_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accountant_account_ownerId_createdAt_idx" ON "accountant_account"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "accountant_transaction_accountId_date_idx" ON "accountant_transaction"("accountId", "date");

-- AddForeignKey
ALTER TABLE "accountant_account" ADD CONSTRAINT "accountant_account_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_transaction" ADD CONSTRAINT "accountant_transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

