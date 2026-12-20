-- AlterTable
ALTER TABLE "tidy_completion" ADD COLUMN "points" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "earnedAt" TIMESTAMP(3);

-- What was done before the points could be refused earned them all.
UPDATE "tidy_completion" SET
    "points" = CASE "difficulty" WHEN 'EASY' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END,
    "earnedAt" = "doneAt";
