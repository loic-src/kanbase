import { render, screen } from '@testing-library/react';
import { Plus } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('is a plain button by default, not a submit', () => {
    render(<Button>Annuler</Button>);
    const button = screen.getByRole('button', { name: 'Annuler' });
    expect(button.getAttribute('type')).toBe('button');
  });

  it('lets the type be set', () => {
    render(<Button type="submit">Envoyer</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('submit');
  });

  it('is disabled and announced busy while busy, and keeps its label', () => {
    render(
      <Button busy>
        <Plus aria-hidden />
        Connexion…
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Connexion…' });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows a spinner in place of its icon while busy', () => {
    const { container } = render(
      <Button busy>
        <Plus aria-hidden data-testid="plus" />
        Créer
      </Button>,
    );
    expect(screen.queryByTestId('plus')).toBeNull();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('is not busy by default', () => {
    render(<Button>OK</Button>);
    expect(screen.getByRole('button').getAttribute('aria-busy')).toBeNull();
  });
});
