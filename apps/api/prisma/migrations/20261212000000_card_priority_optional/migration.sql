-- Priority becomes optional, with no default. The API still online reads
-- null without error, but its Prisma client writes the old default itself:
-- cards it creates before the new API is deployed still get MEDIUM. A
-- later migration clears them again, before the front can choose one.

-- AlterTable
ALTER TABLE "Card" ALTER COLUMN "priority" DROP NOT NULL,
ALTER COLUMN "priority" DROP DEFAULT;

-- Backfill: MEDIUM was the default and nobody could choose it in the app,
-- so it means "no priority". HIGH and LOW were set on purpose.
UPDATE "Card" SET "priority" = NULL WHERE "priority" = 'MEDIUM';
