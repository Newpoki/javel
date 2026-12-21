-- CreateTable
CREATE TABLE "accountant_activity" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "actorId" TEXT,
    "kind" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accountant_activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accountant_activity_accountId_createdAt_id_idx" ON "accountant_activity"("accountId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "accountant_activity_actorId_idx" ON "accountant_activity"("actorId");

-- AddForeignKey
ALTER TABLE "accountant_activity" ADD CONSTRAINT "accountant_activity_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accountant_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_activity" ADD CONSTRAINT "accountant_activity_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
