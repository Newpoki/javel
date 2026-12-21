-- CreateTable
CREATE TABLE "accountant_account_share" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accountant_account_share_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accountant_account_share_email_idx" ON "accountant_account_share"("email");

-- CreateIndex
CREATE UNIQUE INDEX "accountant_account_share_accountId_email_key" ON "accountant_account_share"("accountId", "email");

-- AddForeignKey
ALTER TABLE "accountant_account_share" ADD CONSTRAINT "accountant_account_share_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
