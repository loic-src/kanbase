import type { Board } from '@kanbase/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { EditBoardDialog } from './edit-board-dialog';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const accounts: Board = {
  id: 'b1',
  title: 'Accounts 2026',
  description: 'Invoices and expenses.',
  color: 'TURQUOISE',
  createdAt: '2026-11-12T10:00:00.000Z',
};

function setup(board: Board = accounts, locale: 'fr' | 'en' = 'en') {
  const onOpenChange = vi.fn();
  renderIntl(
    <EditBoardDialog board={board} open onOpenChange={onOpenChange} />,
    locale,
  );
  return { onOpenChange };
}

const title = () => screen.getByLabelText('Title') as HTMLInputElement;
const description = () =>
  screen.getByLabelText(/Description/) as HTMLTextAreaElement;
const save = () => screen.getByRole('button', { name: 'Save' });

beforeEach(() => {
  api.mockReset();
});

describe('EditBoardDialog', () => {
  it('opens on the current title and description', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Edit board' })).toBeTruthy();
    expect(title().value).toBe('Accounts 2026');
    expect(description().value).toBe('Invoices and expenses.');
    expect(screen.getByText('22 / 280')).toBeTruthy();
    expect(document.activeElement).toBe(title());
  });

  it('counts the description without its surrounding spaces', () => {
    setup();
    fireEvent.change(description(), { target: { value: '  Invoices \n' } });
    expect(screen.getByText('8 / 280')).toBeTruthy();
  });

  it('starts empty when the board has no description', () => {
    setup({ ...accounts, description: null });
    expect(description().value).toBe('');
  });

  it('speaks French too', () => {
    setup(accounts, 'fr');
    expect(
      screen.getByRole('dialog', { name: 'Modifier le tableau' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeTruthy();
  });

  it('saves the trimmed title and description, then closes', async () => {
    api.mockResolvedValue(accounts);
    const { onOpenChange } = setup();
    fireEvent.change(title(), { target: { value: ' Accounts ' } });
    fireEvent.change(description(), { target: { value: ' Invoices ' } });
    fireEvent.click(save());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/boards/b1', {
      method: 'PATCH',
      body: { title: 'Accounts', description: 'Invoices' },
    });
  });

  it('clears the description when it is emptied', async () => {
    api.mockResolvedValue(accounts);
    setup();
    fireEvent.change(description(), { target: { value: '   ' } });
    fireEvent.click(save());
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/boards/b1', {
        method: 'PATCH',
        body: { description: null },
      }),
    );
  });

  it('keeps what someone else changed since it opened', async () => {
    api.mockResolvedValue(accounts);
    const onOpenChange = vi.fn();
    const dialog = (board: Board) => (
      <EditBoardDialog board={board} open onOpenChange={onOpenChange} />
    );
    const { rerender } = renderIntl(dialog(accounts));
    rerender(dialog({ ...accounts, description: 'Theirs.', color: 'PINK' }));
    fireEvent.change(title(), { target: { value: 'Accounts' } });
    fireEvent.click(save());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/boards/b1', {
      method: 'PATCH',
      body: { title: 'Accounts' },
    });
  });

  it('closes without a request when nothing was changed', async () => {
    const { onOpenChange } = setup();
    fireEvent.click(save());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).not.toHaveBeenCalled();
  });

  it('asks for a title, without calling the API', () => {
    setup();
    fireEvent.change(title(), { target: { value: '  ' } });
    fireEvent.click(save());
    expect(screen.getByText('Enter a title.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('sends one request on a double click', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    fireEvent.change(title(), { target: { value: 'Accounts' } });
    fireEvent.click(save());
    fireEvent.click(save());
    await act(async () => finish(accounts));
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('reports a server error in a toast, the dialog open with its values', async () => {
    api.mockRejectedValue(new ApiError(500, undefined));
    const { onOpenChange } = setup();
    fireEvent.change(title(), { target: { value: 'Accounts' } });
    fireEvent.click(save());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The board couldn’t be saved.',
    );
    expect(
      screen.getByRole('dialog').querySelector('[role="alert"]'),
    ).toBeNull();
    expect(title().value).toBe('Accounts');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('shows the color of the board and saves another one', async () => {
    api.mockResolvedValue(accounts);
    setup({ ...accounts, color: 'BLUE' });
    const blue = screen.getByRole<HTMLInputElement>('radio', { name: 'Blue' });
    expect(blue.checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Pink' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/boards/b1', {
        method: 'PATCH',
        body: { color: 'PINK' },
      }),
    );
  });
});
