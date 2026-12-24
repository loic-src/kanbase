import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { richDoc } from '../../test/rich-text';
import { DescriptionMatch } from './description-match';

const shown = (description: ReturnType<typeof richDoc> | null, query: string) =>
  render(<DescriptionMatch description={description} query={query} />)
    .container;

describe('DescriptionMatch', () => {
  it('shows nothing without a search', () => {
    expect(shown(richDoc('Attach the signed quote'), '  ').textContent).toBe(
      '',
    );
  });

  it('shows nothing when the description does not hold the text', () => {
    expect(shown(richDoc('Attach the file'), 'quote').textContent).toBe('');
    expect(shown(null, 'quote').textContent).toBe('');
  });

  it('shows the description with the text found marked, case and accents ignored', () => {
    const container = shown(richDoc('Attach the signed RÉSUMÉ'), 'resume');
    expect(container.textContent).toBe('Attach the signed RÉSUMÉ');
    expect(container.querySelector('mark')?.textContent).toBe('RÉSUMÉ');
  });

  it('joins its paragraphs into one line of text', () => {
    expect(
      shown(richDoc('Attach the quote', 'and the terms'), 'quote').textContent,
    ).toBe('Attach the quote and the terms');
  });

  it('starts a few words before a match found far in it', () => {
    const long = `${'A long preamble unrelated to the search, '.repeat(3)}then the signed quote.`;
    const text = shown(richDoc(long), 'quote').textContent ?? '';
    expect(text.startsWith('…')).toBe(true);
    expect(text).toContain('the signed quote.');
    expect(text.length).toBeLessThan(long.length);
  });
});
