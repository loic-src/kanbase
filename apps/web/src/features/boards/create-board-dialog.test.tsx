import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { CreateBoardDialog } from './create-board-dialog';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

function setup(locale: 'fr' | 'en' = 'fr') {
  const onOpenChange = vi.fn();
  renderIntl(<CreateBoardDialog open onOpenChange={onOpenChange} />, locale);
  return { onOpenChange };
}

const title = () => screen.getByLabelText('Titre du tableau');
const description = () => screen.getByLabelText(/Description/);
const create = () => screen.getByRole('button', { name: 'Créer le tableau' });

beforeEach(() => {
  api.mockReset();
});

describe('CreateBoardDialog', () => {
  it('opens on the title', () => {
    setup();
    expect(
      screen.getByRole('dialog', { name: 'Nouveau tableau' }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(title());
    expect(screen.getByText(/Il commence avec trois listes/)).toBeTruthy();
  });

  it('asks for a title, without calling the API', () => {
    setup();
    fireEvent.change(title(), { target: { value: '   ' } });
    fireEvent.click(create());
    expect(screen.getByText('Indiquez un titre.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('counts the description characters', () => {
    setup();
    expect(screen.getByText('0 / 280')).toBeTruthy();
    fireEvent.change(description(), { target: { value: 'Factures' } });
    expect(screen.getByText('8 / 280')).toBeTruthy();
  });

  it('creates the board in the language shown, with its icon', async () => {
    api.mockResolvedValue({});
    const { onOpenChange } = setup('en');
    fireEvent.click(screen.getByRole('button', { name: /Icon: Board/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Invoice' }));
    fireEvent.change(screen.getByLabelText('Board title'), {
      target: { value: ' Compta ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create board' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/boards', {
      method: 'POST',
      body: { title: 'Compta', icon: 'receipt', locale: 'en' },
    });
  });

  it('sends the description when there is one', async () => {
    api.mockResolvedValue({});
    setup();
    fireEvent.change(title(), { target: { value: 'Compta' } });
    fireEvent.change(description(), { target: { value: ' Factures ' } });
    fireEvent.submit(title());
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/boards', {
        method: 'POST',
        body: {
          title: 'Compta',
          description: 'Factures',
          icon: 'board',
          locale: 'fr',
        },
      }),
    );
  });

  it('sends one request on a double click', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    fireEvent.change(title(), { target: { value: 'Compta' } });
    fireEvent.click(create());
    fireEvent.click(create());
    await act(async () => finish({}));
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('keeps the values and explains a failure', async () => {
    api.mockRejectedValue(new ApiError(500, undefined));
    const { onOpenChange } = setup();
    fireEvent.change(title(), { target: { value: 'Compta' } });
    fireEvent.click(create());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Kanbase ne répond pas',
    );
    expect((title() as HTMLInputElement).value).toBe('Compta');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('closes only the icon picker on Escape', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /Icône : Tableau/ }));
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Facture' }), {
      key: 'Escape',
    });
    expect(screen.queryByRole('radio')).toBeNull();
    expect(
      screen.getByRole('dialog', { name: 'Nouveau tableau' }),
    ).toBeTruthy();
  });
});
