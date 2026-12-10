import { describe, expect, it } from 'vitest';
import { isRichTextSafe } from './markdown-support';
import { SAFE_SOURCES } from './samples';

describe('isRichTextSafe', () => {
  it.each(SAFE_SOURCES)(
    'accepts what the Texte mode can edit: %j',
    (source) => {
      expect(isRichTextSafe(source)).toBe(true);
    },
  );

  it.each([
    '![i](https://x.fr/a.png)',
    '<b>x</b>',
    'a[^1]\n\n[^1]: n',
    '[a][r]\n\n[r]: https://x.fr',
  ])('refuses what it would lose: %j', (source) => {
    expect(isRichTextSafe(source)).toBe(false);
  });
});
