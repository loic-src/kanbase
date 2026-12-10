import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { richDoc } from '../../test/rich-text';
import { DescriptionMatch } from './description-match';

const shown = (description: ReturnType<typeof richDoc> | null, query: string) =>
  render(<DescriptionMatch description={description} query={query} />)
    .container;

describe('DescriptionMatch', () => {
  it('shows nothing without a search', () => {
    expect(shown(richDoc('Joindre le devis signé'), '  ').textContent).toBe('');
  });

  it('shows nothing when the description does not hold the text', () => {
    expect(shown(richDoc('Joindre le dossier'), 'devis').textContent).toBe('');
    expect(shown(null, 'devis').textContent).toBe('');
  });

  it('shows the description with the text found marked, case and accents ignored', () => {
    const container = shown(richDoc('Joindre le DÉVIS signé'), 'devis');
    expect(container.textContent).toBe('Joindre le DÉVIS signé');
    expect(container.querySelector('mark')?.textContent).toBe('DÉVIS');
  });

  it('joins its paragraphs into one line of text', () => {
    expect(
      shown(richDoc('Joindre le devis', 'et les conditions'), 'devis')
        .textContent,
    ).toBe('Joindre le devis et les conditions');
  });

  it('starts a few words before a match found far in it', () => {
    const long = `${'Un long préambule sans rapport avec la recherche, '.repeat(3)}puis le devis signé.`;
    const text = shown(richDoc(long), 'devis').textContent ?? '';
    expect(text.startsWith('…')).toBe(true);
    expect(text).toContain('le devis signé.');
    expect(text.length).toBeLessThan(long.length);
  });
});
