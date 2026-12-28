-- Whether a list's cards are finished. The column has a default, so the API
-- still online, which doesn't know it, keeps creating lists meanwhile.

-- AlterTable
ALTER TABLE "List" ADD COLUMN     "done" BOOLEAN NOT NULL DEFAULT false;

-- Backfill: the last of a new board's lists, in French or in English, unless
-- it was renamed.
UPDATE "List" SET "done" = true WHERE "title" IN ('Terminé', 'Done');
