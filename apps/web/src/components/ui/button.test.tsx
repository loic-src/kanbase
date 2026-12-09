import { render, screen } from '@testing-library/react';
import { Plus } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Button, buttonVariants } from './button';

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

describe('buttonVariants', () => {
  // A link styled as a button takes these classes as they are: the variant's
  // background and text must replace the base ones, whatever the CSS order.
  it('lets the variant override the base background and text', () => {
    const classes = buttonVariants({ variant: 'primary' }).split(' ');
    expect(classes).toContain('bg-brand');
    expect(classes).not.toContain('bg-transparent');
    expect(classes).toContain('text-primary-foreground');
    expect(classes).not.toContain('text-ink');
  });

  it('lets a className override the variant', () => {
    const classes = buttonVariants({
      variant: 'ghost',
      className: 'text-ink',
    }).split(' ');
    expect(classes).toContain('text-ink');
    expect(classes).not.toContain('text-ink-muted');
  });

  // A link is never :enabled: hover and press must not depend on it.
  it.each(['primary', 'secondary', 'ghost', 'danger', 'danger-solid'] as const)(
    'gives a %s link its hover and press effects',
    (variant) => {
      expect(buttonVariants({ variant })).not.toContain('enabled:');
    },
  );
});
