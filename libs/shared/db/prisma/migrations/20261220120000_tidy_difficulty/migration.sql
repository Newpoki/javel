-- CreateEnum
CREATE TYPE "TidyDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- AlterTable
ALTER TABLE "tidy_task_preset" ADD COLUMN "difficulty" "TidyDifficulty" NOT NULL DEFAULT 'MEDIUM';

-- AlterTable
ALTER TABLE "tidy_task" ADD COLUMN "difficulty" "TidyDifficulty" NOT NULL DEFAULT 'MEDIUM';

-- AlterTable
ALTER TABLE "tidy_completion" ADD COLUMN "difficulty" "TidyDifficulty" NOT NULL DEFAULT 'MEDIUM';

-- The tasks Tidy started with; the others stay medium.
UPDATE "tidy_task_preset" SET "difficulty" = 'EASY' WHERE "id" IN (
    'clean-bedside-table',
    'clean-tv',
    'clean-bath-rugs',
    'replace-towels',
    'clean-toilet-brush',
    'clean-and-tidy-up-chairs',
    'clean-and-tidy-up-table',
    'clean-mirrors',
    'clean-oven-outside',
    'clean-microwave',
    'clean-coffee-machine',
    'clean-kettle',
    'take-out-trash',
    'clean-toaster',
    'clean-sink',
    'tidy-up-desk',
    'clean-pc',
    'tidy-up-sofa',
    'tidy-up-coffee-table',
    'water-flowers',
    'tidy-up-top-of-washing-machine',
    'water-plants',
    'dust-surfaces',
    'clean-light-switches',
    'clean-outdoor-table'
);

UPDATE "tidy_task_preset" SET "difficulty" = 'HARD' WHERE "id" IN (
    'clean-fridge',
    'clean-freezer',
    'clean-oven-inside',
    'clean-kitchen-hood',
    'clean-windows',
    'wash-curtains',
    'clean-sofa',
    'clean-car',
    'remove-leaves',
    'mow-lawn',
    'clean-barbecue',
    'clean-fence',
    'dust-ceiling-fans-light-fixtures'
);

-- The tasks of the users take the difficulty of the one they were made from.
UPDATE "tidy_task" AS task SET "difficulty" = preset."difficulty"
FROM "tidy_task_preset" AS preset
WHERE task."presetId" = preset."id";

-- What was already done takes that of its task or, once deleted, of the one of the same name in
-- the catalogue.
UPDATE "tidy_completion" AS completion SET "difficulty" = task."difficulty"
FROM "tidy_task" AS task
WHERE completion."taskId" = task."id";

UPDATE "tidy_completion" AS completion SET "difficulty" = preset."difficulty"
FROM "tidy_task_preset" AS preset
WHERE completion."taskId" IS NULL
    AND completion."taskNameFr" = preset."nameFr"
    AND completion."taskNameEn" = preset."nameEn";
