-- The card's description becomes a rich text (Tiptap JSON) in its own
-- column. The Markdown column stays for the API still online during the
-- deploy, which reads and writes it; a later migration drops it.
ALTER TABLE "Card" ADD COLUMN "description_doc" JSONB;

-- Backfill: each non-blank Markdown line becomes a paragraph of plain text
-- (its Markdown signs stay as characters).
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
