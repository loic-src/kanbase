-- The Markdown description of before the rich text (#38). The API online
-- stopped reading it with card_description_doc, and card_description_refill
-- has just copied what the API of before wrote during that deploy.

-- AlterTable
ALTER TABLE "Card" DROP COLUMN "description";
