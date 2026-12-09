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
