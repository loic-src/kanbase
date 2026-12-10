/** Markdown the Texte mode edits without loss (tests). */
export const SAFE_SOURCES = [
  '',
  '**a** _b_ ~~c~~ `d`',
  '### T\n\n- a\n- b\n\n1. c',
  '- [ ] a\n- [x] b',
  'a  \nb',
  '> q',
  '| a | b |\n| - | - |\n| 1 | 2 |',
  '[l](https://x.fr)',
  '```\ncode\n```',
  '---',
  // Text that only looks like a block: kept as text.
  '1\\. pas une liste',
  '2\\) pas une liste',
  '\\- a',
  '\\+ a',
  '\\# a',
  'x\n\n\\---',
  'a\n\\- b',
  'a\n\\===',
];
