import type { Priority } from '@kanbase/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { PrioritySelect } from './priority-select';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const card = (priority: Priority | null) => ({
  id: 'c1',
  listId: 'l1',
  title: 'Envoyer le devis',
  description: null,
  priority,
  dueDate: null,
  position: 1,
  archived: false,
});

function show(priority: Priority | null) {
  renderIntl(<PrioritySelect boardId="b1" card={card(priority)} />);
  return screen.getByRole('button', { name: /^Priorité/ });
}

function open(priority: Priority | null) {
  const button = show(priority);
  fireEvent.keyDown(button, { key: 'Enter' });
  return button;
}

const option = (name: string) => screen.getByRole('menuitemradio', { name });
const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => {
  api.mockReset();
  api.mockResolvedValue({});
});

describe('PrioritySelect', () => {
  it('shows « Aucune priorité » when the card has none', () => {
    expect(show(null).textContent).toContain('Aucune priorité');
  });

  it('shows the priority as a badge', () => {
    expect(show('HIGH').textContent).toContain('Haute');
  });

  it('offers Aucune, then Haute, Moyenne, Basse, the current one checked', () => {
    open('MEDIUM');
    expect(
      screen.getAllByRole('menuitemradio').map((item) => item.textContent),
    ).toEqual(['Aucune', 'Haute', 'Moyenne', 'Basse']);
    expect(option('Moyenne').getAttribute('aria-checked')).toBe('true');
  });

  it('saves the chosen priority', async () => {
    open(null);
    fireEvent.click(option('Haute'));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { priority: 'HIGH' },
      }),
    );
  });

  it('takes the priority away with Aucune', async () => {
    open('HIGH');
    fireEvent.click(option('Aucune'));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { priority: null },
      }),
    );
  });

  it('sends nothing for the current priority', () => {
    open('LOW');
    fireEvent.click(option('Basse'));
    expect(patches()).toHaveLength(0);
  });

  it('says so in a toast when the network fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    open(null);
    fireEvent.click(option('Basse'));
    await screen.findByText('La priorité de la carte n’a pas pu être changée.');
  });

  it('stays open to another choice while the first is sent (shown at once)', () => {
    api.mockReturnValue(new Promise(() => {}));
    const button = open(null);
    fireEvent.click(option('Haute'));
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });
});
