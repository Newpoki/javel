-- Presets keep their names: the colours of the existing tags stay.
ALTER TABLE "accountant_tag" ALTER COLUMN "color" TYPE TEXT USING "color"::TEXT;

-- DropEnum
DROP TYPE "AccountantTagColor";
