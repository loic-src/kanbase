-- card_description_doc copied the Markdown descriptions into the rich text,
-- but the API still online during its deploy kept writing the Markdown
-- column only. Copy them once more, before drop_card_description drops it.

-- Backfill: same as card_description_doc; cards that already have a rich
-- text keep it.
UPDATE "Card" AS card SET "description_doc" = (
  SELECT jsonb_build_object(
    'type', 'doc',
    'content', jsonb_agg(
      jsonb_build_object(
        'type', 'paragraph',
        'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', line.text))
      ) ORDER BY line.n
    )
  )
  FROM regexp_split_to_table(card."description", E'\n') WITH ORDINALITY AS line(text, n)
  WHERE btrim(line.text) <> ''
)
WHERE card."description_doc" IS NULL
  AND card."description" IS NOT NULL
  AND btrim(card."description", E' \t\n\r') <> '';
