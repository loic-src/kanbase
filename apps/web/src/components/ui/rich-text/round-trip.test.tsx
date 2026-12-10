import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Markdown } from '../markdown';
import { normalizeMarkdown } from './extensions';
import { SAFE_SOURCES } from './samples';

const html = (source: string) =>
  renderToStaticMarkup(<Markdown source={source} />);

describe('normalizeMarkdown', () => {
  it.each(SAFE_SOURCES)(
    'renders %j the same after the Texte mode',
    (source) => {
      expect(html(normalizeMarkdown(source))).toBe(html(source));
    },
  );
});
