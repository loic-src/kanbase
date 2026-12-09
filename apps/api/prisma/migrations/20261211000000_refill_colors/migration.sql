-- The front reads the stored colours from this version on. Until now it
-- showed the old rules, so lists and boards created or moved since
-- list_board_color showed another colour than the one stored. The front
-- could not choose a colour yet (only a direct call to the API could):
-- filling them in again keeps what users saw.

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
