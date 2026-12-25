-- CreateTable
CREATE TABLE "tidy_house_position" (
    "houseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "tidy_house_position_pkey" PRIMARY KEY ("userId","houseId")
);

-- CreateIndex
CREATE INDEX "tidy_house_position_houseId_idx" ON "tidy_house_position"("houseId");

-- AddForeignKey
ALTER TABLE "tidy_house_position" ADD CONSTRAINT "tidy_house_position_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "tidy_house"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_house_position" ADD CONSTRAINT "tidy_house_position_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
