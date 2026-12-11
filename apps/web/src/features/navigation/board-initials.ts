/** A word that starts with a letter (not a number or an emoji). */
const LETTER = /^\p{L}/u;
/** « de », « du », « et », « à »: one or two lower-case letters. */
const SHORT = /^\p{Ll}{1,2}$/u;

const graphemes = (text: string) =>
  Array.from(
    new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(text),
    ({ segment }) => segment,
  );

/**
 * A board's badge in the sidebar rail (design system Sidebar): the first
 * letters of its first two words, short lower-case words skipped
 * (« Lancement de la newsletter » → LN); with one word only, its first two
 * letters (« Comptabilité 2026 » → CO); upper case, accents kept.
 */
export function boardInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const named = words.filter((word) => LETTER.test(word));
  const kept = named.filter((word) => !SHORT.test(word));
  const letters =
    kept.length >= 2
      ? kept.slice(0, 2).map((word) => graphemes(word)[0])
      : graphemes(kept[0] ?? named[0] ?? title.trim()).slice(0, 2);
  return letters.join('').toLocaleUpperCase('fr');
}
