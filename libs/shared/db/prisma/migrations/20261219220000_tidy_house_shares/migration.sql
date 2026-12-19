-- CreateTable
CREATE TABLE "tidy_house_share" (
    "id" TEXT NOT NULL,
    "houseId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tidy_house_share_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tidy_house_share_email_idx" ON "tidy_house_share"("email");

-- CreateIndex
CREATE UNIQUE INDEX "tidy_house_share_houseId_email_key" ON "tidy_house_share"("houseId", "email");

-- DropIndex
DROP INDEX "tidy_completion_houseId_idx";

-- CreateIndex
CREATE INDEX "tidy_completion_houseId_doneAt_id_idx" ON "tidy_completion"("houseId", "doneAt" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "tidy_house_share" ADD CONSTRAINT "tidy_house_share_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "tidy_house"("id") ON DELETE CASCADE ON UPDATE CASCADE;
