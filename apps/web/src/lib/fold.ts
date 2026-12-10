/** Lower case, without accents: « Comptabilité » → « comptabilite ». */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * Whether one of the texts contains the query, case and accents ignored.
 * A blank query matches everything; null texts are skipped.
 */
export function matches(query: string, ...texts: (string | null)[]): boolean {
  const wanted = fold(query.trim());
  if (!wanted) return true;
  return texts.some((text) => text !== null && fold(text).includes(wanted));
}

/**
 * Where the trimmed query shows in the text, case and accents ignored, as
 * [start, end) places in the text itself, one after the other. An accent
 * written apart (a combining mark) stays with its letter.
 */
export function highlights(text: string, query: string): [number, number][] {
  const wanted = fold(query.trim());
  if (!wanted) return [];
  // The folded text, and for each of its characters the place in the text
  // of the character it comes from.
  let folded = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  for (const char of text) {
    const part = fold(char);
    for (let i = 0; i < part.length; i++) {
      starts.push(at);
      ends.push(at + char.length);
    }
    folded += part;
    at += char.length;
    // A combining mark folds to nothing: it ends the letter before it.
    if (!part && ends.length) ends[ends.length - 1] = at;
  }
  const found: [number, number][] = [];
  for (
    let from = folded.indexOf(wanted);
    from >= 0;
    from = folded.indexOf(wanted, from + wanted.length)
  ) {
    found.push([starts[from]!, ends[from + wanted.length - 1]!]);
  }
  return found;
}

/**
 * The text from a few words before the first place the query shows, after
 * « … », when that place comes after `lead` characters (a clamped text
 * would hide it); otherwise the whole text.
 */
export function excerpt(
  text: string,
  query: string,
  { lead = 60, before = 30 }: { lead?: number; before?: number } = {},
): string {
  const start = highlights(text, query)[0]?.[0];
  if (start === undefined || start <= lead) return text;
  // The first word that begins in the `before` characters ahead of it.
  const from = start - before;
  const space = text.slice(from - 1, start).search(/\s/);
  return space < 0 ? `…${text.slice(start)}` : `… ${text.slice(from + space)}`;
}
