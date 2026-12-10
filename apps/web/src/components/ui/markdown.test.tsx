import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown } from './markdown';

describe('Markdown', () => {
  it('renders headings, lists, emphasis and code', () => {
    const { container } = render(
      <Markdown source={'### Albums\n\n- **Mariages**\n- `Portraits`'} />,
    );
    expect(screen.getByRole('heading', { name: 'Albums' })).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(container.querySelector('strong')?.textContent).toBe('Mariages');
    expect(container.querySelector('code')?.textContent).toBe('Portraits');
  });

  it('renders struck text (GitHub flavour)', () => {
    const { container } = render(<Markdown source={'~~ancien~~'} />);
    expect(container.querySelector('del')?.textContent).toBe('ancien');
  });

  it('opens links in a new tab, without handing over the page', () => {
    render(<Markdown source={'[dossier](https://exemple.fr/d)'} />);
    const link = screen.getByRole('link', { name: 'dossier' });
    expect(link.getAttribute('href')).toBe('https://exemple.fr/d');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('shows raw HTML as text, never as elements', () => {
    const { container } = render(
      <Markdown source={'<img src=x onerror="alert(1)"> <b>gras</b>'} />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
  });

  it('drops javascript: links', () => {
    render(<Markdown source={'[piège](javascript:alert(1))'} />);
    expect(
      screen.getByText('piège').closest('a')?.getAttribute('href') ?? '',
    ).not.toContain('javascript');
  });
});
