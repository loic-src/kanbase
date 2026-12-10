import { richTextPlainText, type RichTextDoc } from '@kanbase/shared';
import { richTextProblem } from './rich-text.js';

const text = (value: string, marks?: RichTextDoc['marks']) => ({
  type: 'text',
  text: value,
  ...(marks && { marks }),
});
const paragraph = (...content: object[]) => ({ type: 'paragraph', content });
const doc = (...content: object[]) => ({ type: 'doc', content });

/** Everything the editor's toolbar writes. */
const FULL = doc(
  { type: 'heading', attrs: { level: 3 }, content: [text('Albums')] },
  paragraph(
    text('Gras', [{ type: 'bold' }]),
    text(' et '),
    text('lien', [
      {
        type: 'link',
        attrs: {
          href: 'https://kanbase.fr',
          target: '_blank',
          rel: 'noopener noreferrer nofollow',
          class: null,
        },
      },
    ]),
    { type: 'hardBreak' },
    text('code', [{ type: 'code' }, { type: 'italic' }, { type: 'strike' }]),
  ),
  {
    type: 'bulletList',
    content: [{ type: 'listItem', content: [paragraph(text('Mariages'))] }],
  },
  {
    type: 'orderedList',
    attrs: { start: 1, type: null },
    content: [{ type: 'listItem', content: [paragraph(text('Un'))] }],
  },
  { type: 'blockquote', content: [paragraph(text('Citation'))] },
  { type: 'codeBlock', attrs: { language: null }, content: [text('npm i')] },
  { type: 'horizontalRule' },
);

const nested = (depth: number): object =>
  depth === 0
    ? paragraph(text('fond'))
    : { type: 'blockquote', content: [nested(depth - 1)] };

describe('richTextProblem', () => {
  it('accepts what the editor writes', () => {
    expect(richTextProblem(FULL)).toBeNull();
  });

  it.each([
    ['a root that is not a doc', paragraph(text('a'))],
    ['a string (Markdown)', '## Titre'],
    ['an image', doc({ type: 'image', attrs: { src: 'https://x.fr/a.png' } })],
    ['an underline', doc(paragraph(text('a', [{ type: 'underline' }])))],
    [
      'a heading of level 7',
      doc({ type: 'heading', attrs: { level: 7 }, content: [text('a')] }),
    ],
    ['an unknown key', { ...doc(paragraph(text('a'))), foo: 1 }],
    ['an empty text', doc(paragraph(text('')))],
    [
      'a javascript: link',
      doc(
        paragraph(
          text('a', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]),
        ),
      ),
    ],
    ['a document 21 levels deep', doc(nested(20))],
    ['more than 10 000 characters', doc(paragraph(text('x'.repeat(10001))))],
    ['a document without text', doc(paragraph())],
    [
      'more than 100 000 characters of JSON',
      doc(
        ...Array.from({ length: 4000 }, () =>
          paragraph(text('a', [{ type: 'bold' }, { type: 'italic' }])),
        ),
      ),
    ],
  ])('refuses %s', (_, value) => {
    expect(richTextProblem(value)).toEqual(expect.any(String));
  });
});

describe('richTextPlainText', () => {
  it('gives the text, one line per block', () => {
    expect(richTextPlainText(FULL as RichTextDoc)).toBe(
      'Albums\nGras et lien\ncode\nMariages\nUn\nCitation\nnpm i\n',
    );
  });

  it('gives nothing without a document', () => {
    expect(richTextPlainText(null)).toBe('');
  });
});
