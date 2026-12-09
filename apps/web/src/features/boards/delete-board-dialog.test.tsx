import type { Board } from '@kanbase/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { DeleteBoardDialog } from './delete-board-dialog';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const compta: Board = {
  id: 'b1',
  title: 'Comptabilité 2026',
  description: null,
  color: 'TURQUOISE',
  createdAt: '2026-11-12T10:00:00.000Z',
};

function setup(locale: 'fr' | 'en' = 'fr') {
  const onOpenChange = vi.fn();
  const view = renderIntl(
    <DeleteBoardDialog board={compta} open onOpenChange={onOpenChange} />,
    locale,
  );
  return { onOpenChange, ...view };
}

const confirm = () =>
  screen.getByRole('button', { name: 'Supprimer le tableau' });

beforeEach(() => {
  api.mockReset();
});

describe('DeleteBoardDialog', () => {
  it('asks before deleting, naming the board', () => {
    setup();
    const dialog = screen.getByRole('alertdialog', {
      name: 'Supprimer le tableau ?',
    });
    const id = dialog.getAttribute('aria-describedby');
    expect(id && document.getElementById(id)?.textContent).toBe(
      '«\u00a0Comptabilité 2026\u00a0» sera supprimé avec toutes ses listes et ses cartes, archivées comprises. Impossible de revenir en arrière.',
    );
    expect(api).not.toHaveBeenCalled();
  });

  it('puts the focus on Annuler, not on the dangerous button', () => {
    setup();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Annuler' }),
    );
  });

  it('speaks English too', () => {
    setup('en');
    expect(
      screen.getByRole('alertdialog', { name: 'Delete board?' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete board' })).toBeTruthy();
    expect(
      screen.getByText(/“Comptabilité 2026” will be deleted/),
    ).toBeTruthy();
  });

  it('closes on Annuler without deleting', () => {
    const { onOpenChange } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(api).not.toHaveBeenCalled();
  });

  it('deletes the board, waiting for the API before closing', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    api.mockResolvedValue([]);
    const { onOpenChange } = setup();
    fireEvent.click(confirm());
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/boards/b1', { method: 'DELETE' }),
    );
    expect(confirm().getAttribute('aria-busy')).toBe('true');
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => finish(undefined));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('sends one request on a double click', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    fireEvent.click(confirm());
    fireEvent.click(confirm());
    await act(async () => finish(undefined));
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('reports a network failure in a toast and stays open', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    const { onOpenChange } = setup();
    fireEvent.click(confirm());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Le tableau n’a pas pu être supprimé.',
    );
    expect(
      screen.getByRole('alertdialog').querySelector('[role="alert"]'),
    ).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(confirm().getAttribute('aria-busy')).toBeNull();
  });

  it('retries from the toast', async () => {
    api.mockRejectedValueOnce(new ApiError(500, undefined));
    api.mockResolvedValue(undefined);
    const { onOpenChange } = setup();
    fireEvent.click(confirm());
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledTimes(2);
  });

  it('takes its toast away once closed', async () => {
    api.mockRejectedValue(new ApiError(500, undefined));
    const { onOpenChange, rerender } = setup();
    fireEvent.click(confirm());
    await screen.findByRole('alert');
    rerender(
      <DeleteBoardDialog
        board={compta}
        open={false}
        onOpenChange={onOpenChange}
      />,
    );
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('tells once the board is deleted, not before', async () => {
    let finish = () => {};
    api.mockReturnValue(
      new Promise<undefined>((resolve) => {
        finish = () => resolve(undefined);
      }),
    );
    const onDeleted = vi.fn();
    renderIntl(
      <DeleteBoardDialog
        board={compta}
        open
        onOpenChange={() => {}}
        onDeleted={onDeleted}
      />,
    );
    fireEvent.click(confirm());
    await waitFor(() => expect(api).toHaveBeenCalled());
    expect(onDeleted).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('does not tell a failed deletion', async () => {
    api.mockRejectedValue(new ApiError(500, undefined));
    const onDeleted = vi.fn();
    renderIntl(
      <DeleteBoardDialog
        board={compta}
        open
        onOpenChange={() => {}}
        onDeleted={onDeleted}
      />,
    );
    fireEvent.click(confirm());
    await screen.findByRole('alert');
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
