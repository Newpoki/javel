-- CreateEnum
CREATE TYPE "TidyFrequencyUnit" AS ENUM ('HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR');

-- CreateTable
CREATE TABLE "tidy_room_type" (
    "id" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tidy_room_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tidy_task_preset" (
    "id" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "every" INTEGER NOT NULL,
    "unit" "TidyFrequencyUnit" NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tidy_task_preset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tidy_room" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "roomTypeId" TEXT,
    "nameFr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tidy_room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tidy_task" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "presetId" TEXT,
    "nameFr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "every" INTEGER NOT NULL,
    "unit" "TidyFrequencyUnit" NOT NULL,
    "lastDoneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tidy_task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tidy_completion" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "doneById" TEXT,
    "taskId" TEXT,
    "roomId" TEXT,
    "taskNameFr" TEXT NOT NULL,
    "taskNameEn" TEXT NOT NULL,
    "roomNameFr" TEXT NOT NULL,
    "roomNameEn" TEXT NOT NULL,
    "doneAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tidy_completion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_TidyRoomTypeToTidyTaskPreset" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_TidyRoomTypeToTidyTaskPreset_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "tidy_room_ownerId_createdAt_idx" ON "tidy_room"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "tidy_room_roomTypeId_idx" ON "tidy_room"("roomTypeId");

-- CreateIndex
CREATE INDEX "tidy_task_roomId_createdAt_idx" ON "tidy_task"("roomId", "createdAt");

-- CreateIndex
CREATE INDEX "tidy_task_presetId_idx" ON "tidy_task"("presetId");

-- CreateIndex
CREATE INDEX "tidy_completion_ownerId_doneAt_id_idx" ON "tidy_completion"("ownerId", "doneAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "tidy_completion_doneById_idx" ON "tidy_completion"("doneById");

-- CreateIndex
CREATE INDEX "tidy_completion_taskId_doneAt_idx" ON "tidy_completion"("taskId", "doneAt");

-- CreateIndex
CREATE INDEX "tidy_completion_roomId_idx" ON "tidy_completion"("roomId");

-- CreateIndex
CREATE INDEX "_TidyRoomTypeToTidyTaskPreset_B_index" ON "_TidyRoomTypeToTidyTaskPreset"("B");

-- AddForeignKey
ALTER TABLE "tidy_room" ADD CONSTRAINT "tidy_room_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_room" ADD CONSTRAINT "tidy_room_roomTypeId_fkey" FOREIGN KEY ("roomTypeId") REFERENCES "tidy_room_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_task" ADD CONSTRAINT "tidy_task_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "tidy_room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_task" ADD CONSTRAINT "tidy_task_presetId_fkey" FOREIGN KEY ("presetId") REFERENCES "tidy_task_preset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_completion" ADD CONSTRAINT "tidy_completion_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_completion" ADD CONSTRAINT "tidy_completion_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_completion" ADD CONSTRAINT "tidy_completion_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tidy_task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tidy_completion" ADD CONSTRAINT "tidy_completion_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "tidy_room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TidyRoomTypeToTidyTaskPreset" ADD CONSTRAINT "_TidyRoomTypeToTidyTaskPreset_A_fkey" FOREIGN KEY ("A") REFERENCES "tidy_room_type"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TidyRoomTypeToTidyTaskPreset" ADD CONSTRAINT "_TidyRoomTypeToTidyTaskPreset_B_fkey" FOREIGN KEY ("B") REFERENCES "tidy_task_preset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
