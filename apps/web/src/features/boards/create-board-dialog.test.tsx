import type { Board } from '@kanbase/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { CreateBoardDialog } from './create-board-dialog';
import { BOARDS_KEY } from './queries';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

function setup(locale: 'fr' | 'en' = 'fr', boards?: Board[]) {
  const onOpenChange = vi.fn();
  renderIntl(
    <CreateBoardDialog open onOpenChange={onOpenChange} />,
    locale,
    {},
    (client) => {
      if (boards) client.setQueryData(BOARDS_KEY, boards);
    },
  );
  return { onOpenChange };
}

const title = () => screen.getByLabelText('Titre');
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

  it('describes what it creates to assistive technologies', () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: 'Nouveau tableau' });
    const id = dialog.getAttribute('aria-describedby');
    expect(id && document.getElementById(id)?.textContent).toContain(
      'trois listes',
    );
  });

  it('keeps its form while it fades out', () => {
    // Radix keeps a closing dialog on screen while its exit animation runs.
    const styles = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
      const style = styles(element);
      return new Proxy(style, {
        get: (target, key) =>
          key === 'animationName'
            ? element.getAttribute('data-state') === 'closed'
              ? 'exit'
              : 'enter'
            : Reflect.get(target, key, target),
      });
    });
    const onOpenChange = vi.fn();
    const { rerender } = renderIntl(
      <CreateBoardDialog open onOpenChange={onOpenChange} />,
    );
    rerender(<CreateBoardDialog open={false} onOpenChange={onOpenChange} />);
    expect(screen.getByLabelText('Titre')).toBeTruthy();
  });

  it('starts afresh each time it opens', () => {
    const onOpenChange = vi.fn();
    const { rerender } = renderIntl(
      <CreateBoardDialog open onOpenChange={onOpenChange} />,
    );
    fireEvent.change(title(), { target: { value: 'Brouillon' } });
    rerender(<CreateBoardDialog open={false} onOpenChange={onOpenChange} />);
    rerender(<CreateBoardDialog open onOpenChange={onOpenChange} />);
    expect((title() as HTMLInputElement).value).toBe('');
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

  it('offers a title and a description, no icon', () => {
    setup();
    expect(screen.queryByRole('button', { name: /Icône/ })).toBeNull();
    expect(screen.queryByText(/Icône/)).toBeNull();
  });

  it('creates the board in the language shown', async () => {
    api.mockResolvedValue({});
    const { onOpenChange } = setup('en');
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: ' Compta ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create board' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/boards', {
      method: 'POST',
      body: { title: 'Compta', locale: 'en', color: 'TURQUOISE' },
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
          locale: 'fr',
          color: 'TURQUOISE',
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

  it('reports a network failure in a toast, the dialog open with its values', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    const { onOpenChange } = setup();
    fireEvent.change(title(), { target: { value: 'Compta' } });
    fireEvent.change(description(), { target: { value: 'Factures' } });
    fireEvent.click(create());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Le tableau n’a pas pu être créé.',
    );
    expect(
      screen.getByRole('dialog').querySelector('[role="alert"]'),
    ).toBeNull();
    expect((title() as HTMLInputElement).value).toBe('Compta');
    expect((description() as HTMLTextAreaElement).value).toBe('Factures');
    expect(create().getAttribute('aria-busy')).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('retries from the toast, then closes', async () => {
    api.mockRejectedValueOnce(new ApiError(503, undefined));
    api.mockResolvedValue({});
    const { onOpenChange } = setup();
    fireEvent.change(title(), { target: { value: 'Compta' } });
    fireEvent.click(create());
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api.mock.calls[1]).toEqual(api.mock.calls[0]);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('explains a refusal in the dialog', async () => {
    api.mockRejectedValue(new ApiError(400, undefined));
    setup();
    fireEvent.change(title(), { target: { value: 'Compta' } });
    fireEvent.click(create());
    const alert = await screen.findByRole('alert');
    expect(screen.getByRole('dialog').contains(alert)).toBe(true);
  });

  it('offers turquoise when no board is known', () => {
    setup();
    const turquoise = screen.getByRole<HTMLInputElement>('radio', {
      name: 'Turquoise',
    });
    expect(turquoise.checked).toBe(true);
  });

  it("offers the colour after the newest board's, and sends the one chosen", async () => {
    api.mockResolvedValue({ id: 'b2' });
    setup('fr', [
      {
        id: 'b1',
        title: 'Compta',
        description: null,
        color: 'BLUE',
        createdAt: '2026-11-12T10:00:00.000Z',
      },
    ]);
    const green = screen.getByRole<HTMLInputElement>('radio', { name: 'Vert' });
    expect(green.checked).toBe(true);
    fireEvent.change(title(), { target: { value: 'Site' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Rose' }));
    fireEvent.click(create());
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/boards', {
        method: 'POST',
        body: { title: 'Site', locale: 'fr', color: 'PINK' },
      }),
    );
  });

  describe('opened while the boards load', () => {
    const blue: Board = {
      id: 'b1',
      title: 'Compta',
      description: null,
      color: 'BLUE',
      createdAt: '2026-11-12T10:00:00.000Z',
    };
    const radio = (name: string) =>
      screen.getByRole<HTMLInputElement>('radio', { name });

    it('offers the colour after the newest board once they arrive', async () => {
      const { queryClient } = renderIntl(
        <CreateBoardDialog open onOpenChange={() => {}} />,
      );
      expect(radio('Turquoise').checked).toBe(true);
      act(() => {
        queryClient.setQueryData(BOARDS_KEY, [blue]);
      });
      await waitFor(() => expect(radio('Vert').checked).toBe(true));
    });

    it('keeps the colour chosen meanwhile', async () => {
      const { queryClient } = renderIntl(
        <CreateBoardDialog open onOpenChange={() => {}} />,
      );
      fireEvent.click(radio('Rose'));
      act(() => {
        queryClient.setQueryData(BOARDS_KEY, [blue]);
      });
      // Long enough for the boards to reach the form.
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(radio('Rose').checked).toBe(true);
    });
  });
});
