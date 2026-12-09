-- Priority becomes optional, with no default. The API still online sends
-- none (the default was in the database), so it creates cards without a
-- priority too, and reads null without error.

-- AlterTable
ALTER TABLE "Card" ALTER COLUMN "priority" DROP NOT NULL,
ALTER COLUMN "priority" DROP DEFAULT;

-- Backfill: MEDIUM was the default and nobody could choose it in the app,
-- so it means "no priority". HIGH and LOW were set on purpose.
UPDATE "Card" SET "priority" = NULL WHERE "priority" = 'MEDIUM';
