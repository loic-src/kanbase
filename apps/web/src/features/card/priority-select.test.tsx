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
  title: 'Send the quote',
  description: null,
  priority,
  dueDate: null,
  position: 1,
  archived: false,
});

function show(priority: Priority | null) {
  renderIntl(<PrioritySelect boardId="b1" card={card(priority)} />);
  return screen.getByRole('button', { name: /^Priority/ });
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
  it('shows “No priority” when the card has none', () => {
    expect(show(null).textContent).toContain('No priority');
  });

  it('shows the priority as a badge', () => {
    expect(show('HIGH').textContent).toContain('High');
  });

  it('offers None, then High, Medium, Low, the current one checked', () => {
    open('MEDIUM');
    expect(
      screen.getAllByRole('menuitemradio').map((item) => item.textContent),
    ).toEqual(['None', 'High', 'Medium', 'Low']);
    expect(option('Medium').getAttribute('aria-checked')).toBe('true');
  });

  it('saves the chosen priority', async () => {
    open(null);
    fireEvent.click(option('High'));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { priority: 'HIGH' },
      }),
    );
  });

  it('takes the priority away with Aucune', async () => {
    open('HIGH');
    fireEvent.click(option('None'));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { priority: null },
      }),
    );
  });

  it('sends nothing for the current priority', () => {
    open('LOW');
    fireEvent.click(option('Low'));
    expect(patches()).toHaveLength(0);
  });

  it('says so in a toast when the network fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    open(null);
    fireEvent.click(option('Low'));
    await screen.findByText('The card’s priority couldn’t be changed.');
  });

  it('stays open to another choice while the first is sent (shown at once)', () => {
    api.mockReturnValue(new Promise(() => {}));
    const button = open(null);
    fireEvent.click(option('High'));
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });
});
