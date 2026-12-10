import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { DueDateField } from './due-date-field';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const card = (dueDate: string | null) => ({
  id: 'c1',
  listId: 'l1',
  title: 'Envoyer le devis',
  description: null,
  priority: null,
  dueDate,
  position: 1,
  archived: false,
});

function show(dueDate: string | null, locale: 'fr' | 'en' = 'fr') {
  renderIntl(<DueDateField boardId="b1" card={card(dueDate)} />, locale);
  return screen.getByRole('button', { name: /^(Échéance|Due date)/ });
}

function open(dueDate: string | null, locale: 'fr' | 'en' = 'fr') {
  const trigger = show(dueDate, locale);
  fireEvent.click(trigger);
  return { trigger, grid: screen.getByRole('grid') };
}

const day = (grid: HTMLElement, n: number) =>
  within(grid)
    .getAllByRole('button')
    .find((button) => button.textContent === String(n))!;

beforeEach(() => {
  api.mockReset();
  api.mockResolvedValue({});
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DueDateField', () => {
  it('shows the due date', () => {
    expect(show('2026-12-18T12:00:00.000Z').textContent).toContain(
      '18 déc. 2026',
    );
  });

  it('shows « Aucune échéance » without one, and no Clear button', () => {
    expect(show(null).textContent).toContain('Aucune échéance');
    expect(
      screen.queryByRole('button', { name: 'Effacer l’échéance' }),
    ).toBeNull();
  });

  it('opens on the due date’s month, weeks starting on Monday in French', () => {
    const { grid } = open('2027-03-04T12:00:00.000Z');
    expect(grid.getAttribute('aria-label')).toBe('mars 2027');
    expect(grid.querySelector('th')?.textContent).toBe('lu');
  });

  it('starts the weeks on Sunday in English', () => {
    const { grid } = open(null, 'en');
    expect(grid.getAttribute('aria-label')).toBe('December 2026');
    expect(grid.querySelector('th')?.textContent).toBe('Su');
  });

  it('saves the chosen day at noon UTC and closes', async () => {
    const { grid } = open(null);
    fireEvent.click(day(grid, 21));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { dueDate: '2026-12-21T12:00:00.000Z' },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('grid')).toBeNull());
  });

  it('jumps to another month and year from the caption', async () => {
    const { grid } = open('2026-12-18T12:00:00.000Z');
    fireEvent.change(screen.getByRole('combobox', { name: /année/i }), {
      target: { value: '2029' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: /mois/i }), {
      target: { value: '2' },
    });
    const march = screen.getByRole('grid');
    expect(march.getAttribute('aria-label')).toBe('mars 2029');
    fireEvent.click(day(march, 5));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { dueDate: '2029-03-05T12:00:00.000Z' },
      }),
    );
    expect(grid).toBeDefined();
  });

  it('offers last year to ten years ahead, and the due date’s year', () => {
    open('2041-06-01T12:00:00.000Z');
    const years = within(screen.getByRole('combobox', { name: /année/i }))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(years[0]).toBe('2025');
    expect(years.at(-1)).toBe('2051');
  });

  it('clears the due date', async () => {
    show('2026-12-18T12:00:00.000Z');
    fireEvent.click(screen.getByRole('button', { name: 'Effacer l’échéance' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { dueDate: null },
      }),
    );
  });

  it('closes on Escape, giving the focus back to the field', async () => {
    const { trigger } = open(null);
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('grid')).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it('says so in a toast when the network fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    const { grid } = open(null);
    fireEvent.click(day(grid, 21));
    await screen.findByText('L’échéance de la carte n’a pas pu être changée.');
  });

  it('puts the focus on the due day, else on today', async () => {
    const { grid } = open('2026-12-18T12:00:00.000Z');
    await waitFor(() => expect(document.activeElement).toBe(day(grid, 18)));
  });

  it('puts the focus on today without a due date', async () => {
    const { grid } = open(null);
    await waitFor(() => expect(document.activeElement).toBe(day(grid, 10)));
  });

  it('stays usable while a change is sent (shown at once)', () => {
    api.mockReturnValue(new Promise(() => {}));
    const { trigger, grid } = open(null);
    fireEvent.click(day(grid, 18));
    expect((trigger as HTMLButtonElement).disabled).toBe(false);
  });
});
