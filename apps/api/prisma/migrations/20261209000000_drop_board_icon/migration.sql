-- Boards have no icon (#26). The API stopped reading this column before
-- this migration, so the version online keeps working while it runs.

-- AlterTable
ALTER TABLE "Board" DROP COLUMN "icon";
