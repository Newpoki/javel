-- CreateTable
CREATE TABLE "accountant_account_position" (
    "accountId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "accountant_account_position_pkey" PRIMARY KEY ("userId","accountId")
);

-- CreateIndex
CREATE INDEX "accountant_account_position_accountId_idx" ON "accountant_account_position"("accountId");

-- AddForeignKey
ALTER TABLE "accountant_account_position" ADD CONSTRAINT "accountant_account_position_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_account_position" ADD CONSTRAINT "accountant_account_position_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
