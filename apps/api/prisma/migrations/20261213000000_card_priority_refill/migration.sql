-- card_priority_optional cleared MEDIUM, but the API still online during
-- its deploy kept writing it (its Prisma client set the old default
-- itself). The front can choose a priority from this version on: clear the
-- MEDIUM priorities once more, before anyone can choose one.

-- Backfill: MEDIUM written since card_priority_optional means "no priority".
UPDATE "Card" SET "priority" = NULL WHERE "priority" = 'MEDIUM';
