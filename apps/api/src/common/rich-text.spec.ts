import {
  richTextPlainText,
  richTextProblem,
  type RichTextDoc,
} from '@kanbase/shared';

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
    text('Bold', [{ type: 'bold' }]),
    text(' and '),
    text('link', [
      {
        type: 'link',
        attrs: {
          href: 'https://kanbase.fr',
          target: '_blank',
          rel: 'noopener noreferrer nofollow',
          class: null,
          title: null,
        },
      },
    ]),
    { type: 'hardBreak' },
    text('code', [{ type: 'code' }, { type: 'italic' }, { type: 'strike' }]),
  ),
  {
    type: 'bulletList',
    content: [{ type: 'listItem', content: [paragraph(text('Weddings'))] }],
  },
  {
    type: 'orderedList',
    attrs: { start: 1, type: null },
    content: [{ type: 'listItem', content: [paragraph(text('One'))] }],
  },
  { type: 'blockquote', content: [paragraph(text('Quote'))] },
  { type: 'codeBlock', attrs: { language: null }, content: [text('npm i')] },
  { type: 'horizontalRule' },
);

const nested = (depth: number): object =>
  depth === 0
    ? paragraph(text('deep'))
    : { type: 'blockquote', content: [nested(depth - 1)] };

describe('richTextProblem', () => {
  it('accepts what the editor writes', () => {
    expect(richTextProblem(FULL)).toBeNull();
  });

  it('accepts 10 000 characters in lines of one', () => {
    const lines = Array.from({ length: 10000 }, () => ({
      type: 'listItem',
      content: [paragraph(text('a'))],
    }));
    expect(
      richTextProblem(doc({ type: 'bulletList', content: lines })),
    ).toBeNull();
  });

  it.each([
    ['a root that is not a doc', paragraph(text('a'))],
    ['a string (Markdown)', '## Title'],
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
    // Names every object has.
    ['a node named toString', doc({ type: 'toString', content: [text('a')] })],
    [
      'a mark named hasOwnProperty',
      doc(
        paragraph(
          text('a', [{ type: 'hasOwnProperty', attrs: { href: 'x' } }]),
        ),
      ),
    ],
    [
      'an attribute named constructor',
      doc({ type: 'heading', attrs: { constructor: 1 }, content: [text('a')] }),
    ],
    ['more than 10 000 characters', doc(paragraph(text('x'.repeat(10001))))],
    ['a document without text', doc(paragraph())],
    [
      'more than 1 000 000 characters of JSON',
      doc(
        ...Array.from({ length: 9999 }, () =>
          paragraph(
            text('a', [
              { type: 'bold' },
              { type: 'italic' },
              { type: 'strike' },
            ]),
          ),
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
      'Albums\nBold and link\ncode\nWeddings\nOne\nQuote\nnpm i\n',
    );
  });

  it('gives nothing without a document', () => {
    expect(richTextPlainText(null)).toBe('');
  });
});
