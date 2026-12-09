-- Lists and boards get a stored colour (palette of 8, in the order of the
-- enum). The columns have a default, so the API still online, which doesn't
-- know them, keeps creating lists and boards while this migration runs.

-- CreateEnum
CREATE TYPE "Color" AS ENUM ('TURQUOISE', 'RED', 'ORANGE', 'VIOLET', 'BLUE', 'GREEN', 'PINK', 'GRAY');

-- AlterTable
ALTER TABLE "Board" ADD COLUMN     "color" "Color" NOT NULL DEFAULT 'TURQUOISE';

-- AlterTable
ALTER TABLE "List" ADD COLUMN     "color" "Color" NOT NULL DEFAULT 'TURQUOISE';

-- Backfill: the colours shown until now. A list took its board's position
-- rank: turquoise, red, orange, again (ties broken by id). A board took the
-- sum of its id's character codes, modulo 8.
UPDATE "List" AS l
SET "color" = (ARRAY['TURQUOISE', 'RED', 'ORANGE']::"Color"[])[((r.rank - 1) % 3) + 1]
FROM (
  SELECT "id", row_number() OVER (PARTITION BY "boardId" ORDER BY "position", "id") AS rank
  FROM "List"
) AS r
WHERE l."id" = r."id";

UPDATE "Board" AS b
SET "color" = (ARRAY['TURQUOISE', 'RED', 'ORANGE', 'VIOLET', 'BLUE', 'GREEN', 'PINK', 'GRAY']::"Color"[])[
  ((SELECT sum(ascii(substr(b."id"::text, i, 1))) FROM generate_series(1, 36) AS i) % 8) + 1
];
