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

const compta: Board = {
  id: 'b1',
  title: 'Comptabilité 2026',
  description: 'Factures et notes de frais.',
  color: 'TURQUOISE',
  createdAt: '2026-11-12T10:00:00.000Z',
};

function setup(board: Board = compta, locale: 'fr' | 'en' = 'fr') {
  const onOpenChange = vi.fn();
  renderIntl(
    <EditBoardDialog board={board} open onOpenChange={onOpenChange} />,
    locale,
  );
  return { onOpenChange };
}

const title = () => screen.getByLabelText('Titre') as HTMLInputElement;
const description = () =>
  screen.getByLabelText(/Description/) as HTMLTextAreaElement;
const save = () => screen.getByRole('button', { name: 'Enregistrer' });

beforeEach(() => {
  api.mockReset();
});

describe('EditBoardDialog', () => {
  it('opens on the current title and description', () => {
    setup();
    expect(
      screen.getByRole('dialog', { name: 'Modifier le tableau' }),
    ).toBeTruthy();
    expect(title().value).toBe('Comptabilité 2026');
    expect(description().value).toBe('Factures et notes de frais.');
    expect(screen.getByText('27 / 280')).toBeTruthy();
    expect(document.activeElement).toBe(title());
  });

  it('counts the description without its surrounding spaces', () => {
    setup();
    fireEvent.change(description(), { target: { value: '  Factures \n' } });
    expect(screen.getByText('8 / 280')).toBeTruthy();
  });

  it('starts empty when the board has no description', () => {
    setup({ ...compta, description: null });
    expect(description().value).toBe('');
  });

  it('speaks English too', () => {
    setup(compta, 'en');
    expect(screen.getByRole('dialog', { name: 'Edit board' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('saves the trimmed title and description, then closes', async () => {
    api.mockResolvedValue(compta);
    const { onOpenChange } = setup();
    fireEvent.change(title(), { target: { value: ' Compta ' } });
    fireEvent.change(description(), { target: { value: ' Factures ' } });
    fireEvent.click(save());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/boards/b1', {
      method: 'PATCH',
      body: { title: 'Compta', description: 'Factures', color: 'TURQUOISE' },
    });
  });

  it('clears the description when it is emptied', async () => {
    api.mockResolvedValue(compta);
    setup();
    fireEvent.change(description(), { target: { value: '   ' } });
    fireEvent.click(save());
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/boards/b1', {
        method: 'PATCH',
        body: {
          title: 'Comptabilité 2026',
          description: null,
          color: 'TURQUOISE',
        },
      }),
    );
  });

  it('asks for a title, without calling the API', () => {
    setup();
    fireEvent.change(title(), { target: { value: '  ' } });
    fireEvent.click(save());
    expect(screen.getByText('Indiquez un titre.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('sends one request on a double click', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    fireEvent.click(save());
    fireEvent.click(save());
    await act(async () => finish(compta));
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('reports a server error in a toast, the dialog open with its values', async () => {
    api.mockRejectedValue(new ApiError(500, undefined));
    const { onOpenChange } = setup();
    fireEvent.change(title(), { target: { value: 'Compta' } });
    fireEvent.click(save());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Le tableau n’a pas pu être modifié.',
    );
    expect(
      screen.getByRole('dialog').querySelector('[role="alert"]'),
    ).toBeNull();
    expect(title().value).toBe('Compta');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('shows the colour of the board and saves another one', async () => {
    api.mockResolvedValue(compta);
    setup({ ...compta, color: 'BLUE' });
    const blue = screen.getByRole<HTMLInputElement>('radio', { name: 'Bleu' });
    expect(blue.checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Rose' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/boards/b1', {
        method: 'PATCH',
        body: {
          title: 'Comptabilité 2026',
          description: 'Factures et notes de frais.',
          color: 'PINK',
        },
      }),
    );
  });
});
