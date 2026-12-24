import type { RichTextDoc } from '@kanbase/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RichText } from './rich-text';

const DOC: RichTextDoc = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: 'Albums' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Gallery in ' },
        { type: 'text', text: 'three columns', marks: [{ type: 'bold' }] },
        { type: 'text', text: ', see ' },
        {
          type: 'text',
          text: 'plan',
          marks: [{ type: 'link', attrs: { href: 'https://x.fr/plan' } }],
        },
      ],
    },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Weddings' }],
            },
          ],
        },
      ],
    },
  ],
};

describe('RichText', () => {
  it('shows the document, its headings under the section title', () => {
    render(<RichText doc={DOC} />);
    expect(
      screen.getByRole('heading', { level: 4, name: 'Albums' }),
    ).toBeDefined();
    expect(screen.getByText('three columns').tagName).toBe('STRONG');
    expect(screen.getByRole('listitem').textContent).toBe('Weddings');
  });

  it('opens links in a new tab, without a hold on the page', () => {
    render(<RichText doc={DOC} />);
    const link = screen.getByRole('link', { name: 'plan' });
    expect(link.getAttribute('href')).toBe('https://x.fr/plan');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('never makes an unsafe link clickable', () => {
    render(
      <RichText
        doc={{
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'trap',
                  marks: [
                    { type: 'link', attrs: { href: 'javascript:alert(1)' } },
                  ],
                },
              ],
            },
          ],
        }}
      />,
    );
    expect(
      screen.getByText('trap').closest('a')?.getAttribute('href') ?? '',
    ).not.toMatch(/javascript/);
  });

  const one = (...content: RichTextDoc['content'] & object) =>
    render(<RichText doc={{ type: 'doc', content }} />).container;
  const text = (value: string, ...marks: { type: string }[]) => ({
    type: 'text',
    text: value,
    ...(marks.length ? { marks } : {}),
  });

  it('marks text bold, italic, struck through and as code, nested', () => {
    const shown = one({
      type: 'paragraph',
      content: [
        text('bold', { type: 'bold' }),
        text('slanted', { type: 'italic' }),
        text('struck', { type: 'strike' }),
        text('npm', { type: 'code' }),
        text('both', { type: 'bold' }, { type: 'italic' }),
      ],
    });
    expect(shown.querySelector('strong')?.textContent).toBe('bold');
    expect(shown.querySelector('em')?.textContent).toBe('slanted');
    expect(shown.querySelector('s')?.textContent).toBe('struck');
    expect(shown.querySelector('code')?.textContent).toBe('npm');
    expect(screen.getByText('both').closest('strong')).not.toBeNull();
    expect(screen.getByText('both').closest('em')).not.toBeNull();
  });

  it('shows numbered lists from their start, quotes, code blocks, rules and line breaks', () => {
    const shown = one(
      {
        type: 'orderedList',
        attrs: { start: 3 },
        content: [
          {
            type: 'listItem',
            content: [{ type: 'paragraph', content: [text('Three')] }],
          },
        ],
      },
      {
        type: 'blockquote',
        content: [{ type: 'paragraph', content: [text('Quoted')] }],
      },
      {
        type: 'codeBlock',
        attrs: { language: null },
        content: [text('npm run dev')],
      },
      { type: 'horizontalRule' },
      {
        type: 'paragraph',
        content: [text('before'), { type: 'hardBreak' }, text('after')],
      },
    );
    expect(shown.querySelector('ol')?.getAttribute('start')).toBe('3');
    expect(shown.querySelector('blockquote')?.textContent).toBe('Quoted');
    expect(shown.querySelector('pre > code')?.textContent).toBe('npm run dev');
    expect(shown.querySelector('hr')).not.toBeNull();
    expect(shown.querySelector('p br')).not.toBeNull();
  });

  it('shows an empty paragraph as an empty line', () => {
    const shown = one({ type: 'paragraph' });
    expect(shown.querySelectorAll('p')).toHaveLength(1);
  });
});
