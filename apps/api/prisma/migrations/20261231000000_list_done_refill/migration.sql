-- The API still online while list_done was deployed created boards whose last
-- list was not marked as done: mark them once more. The front, deployed a few
-- minutes before this runs, lets people choose a status: a list with one of
-- these titles set to "Not done" in between is done again (accepted, one click
-- to put back).

-- Backfill: the last of a new board's lists, in French or in English, unless
-- it was renamed.
UPDATE "List" SET "done" = true WHERE "title" IN ('Terminé', 'Done');
