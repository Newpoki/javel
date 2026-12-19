-- CreateTable
CREATE TABLE "tidy_house" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "imageId" TEXT,
    "imageType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tidy_house_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "tidy_room" ADD COLUMN "houseId" TEXT;

-- AlterTable
ALTER TABLE "tidy_completion" ADD COLUMN "houseId" TEXT,
ADD COLUMN "houseName" TEXT;

-- The rooms had no house until now: each of their owners gets one, holding all of them...
INSERT INTO "tidy_house" ("id", "ownerId", "name", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "ownerId", 'Maison', MIN("createdAt"), CURRENT_TIMESTAMP
FROM "tidy_room"
GROUP BY "ownerId";

UPDATE "tidy_room" AS room
SET "houseId" = house."id"
FROM "tidy_house" AS house
WHERE house."ownerId" = room."ownerId";

-- ...and the history of what was done there, in rooms deleted since too.
UPDATE "tidy_completion" AS completion
SET "houseId" = house."id", "houseName" = house."name"
FROM "tidy_house" AS house
WHERE house."ownerId" = completion."ownerId";

-- AlterTable
ALTER TABLE "tidy_room" ALTER COLUMN "houseId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "tidy_house_ownerId_createdAt_idx" ON "tidy_house"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "tidy_room_houseId_idx" ON "tidy_room"("houseId");

-- CreateIndex
CREATE INDEX "tidy_completion_houseId_idx" ON "tidy_completion"("houseId");

-- AddForeignKey
ALTER TABLE "tidy_house" ADD CONSTRAINT "tidy_house_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_room" ADD CONSTRAINT "tidy_room_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "tidy_house"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_completion" ADD CONSTRAINT "tidy_completion_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "tidy_house"("id") ON DELETE SET NULL ON UPDATE CASCADE;
