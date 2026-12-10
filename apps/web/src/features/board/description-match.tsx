import { richTextPlainText, type RichTextDoc } from '@kanbase/shared';
import { Highlighted } from '../../components/ui/highlighted';
import { excerpt, highlights } from '../../lib/fold';

/**
 * Under a card's title while searching: its description, as one line of
 * plain text, when it holds the text searched (else nothing), from a few
 * words before the first place it shows, that text marked. It says why a
 * card whose title does not hold the text was found.
 */
export function DescriptionMatch({
  description,
  query,
}: {
  description: RichTextDoc | null;
  query: string;
}) {
  const text = richTextPlainText(description).replace(/\s+/g, ' ').trim();
  if (highlights(text, query).length === 0) return null;
  return (
    <p className="m-0 line-clamp-2 text-[13px]/[18px] text-ink-muted wrap-anywhere">
      <Highlighted text={excerpt(text, query)} query={query} />
    </p>
  );
}
