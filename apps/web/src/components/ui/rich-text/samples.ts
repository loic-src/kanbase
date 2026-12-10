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
];
