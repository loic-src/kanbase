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
        { type: 'text', text: 'Galerie en ' },
        { type: 'text', text: 'trois colonnes', marks: [{ type: 'bold' }] },
        { type: 'text', text: ', voir ' },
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
              content: [{ type: 'text', text: 'Mariages' }],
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
    expect(screen.getByText('trois colonnes').tagName).toBe('STRONG');
    expect(screen.getByRole('listitem').textContent).toBe('Mariages');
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
                  text: 'piège',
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
      screen.getByText('piège').closest('a')?.getAttribute('href') ?? '',
    ).not.toMatch(/javascript/);
  });
});
