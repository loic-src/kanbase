import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { DeleteListDialog } from './delete-list-dialog';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const card = (archived = false) => ({ archived });
const doing = (cards: { archived: boolean }[]) => ({
  id: 'l2',
  title: 'En cours',
  cards,
});

function setup(
  cards = [card(), card(), card(true)],
  locale: 'fr' | 'en' = 'fr',
) {
  const onOpenChange = vi.fn();
  renderIntl(
    <DeleteListDialog
      boardId="b1"
      list={doing(cards)}
      open
      onOpenChange={onOpenChange}
    />,
    locale,
  );
  return { onOpenChange };
}

const text = () => {
  const id = screen.getByRole('alertdialog').getAttribute('aria-describedby');
  return id && document.getElementById(id)?.textContent;
};
const confirm = () =>
  screen.getByRole('button', { name: 'Supprimer la liste' });
const deletes = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'DELETE');

beforeEach(() => {
  api.mockReset();
});

describe('DeleteListDialog', () => {
  it('counts the cards that go with it, archived ones included', () => {
    setup();
    expect(
      screen.getByRole('alertdialog', {
        name: 'Supprimer la liste « En cours » ?',
      }),
    ).toBeTruthy();
    expect(text()).toBe(
      'Ses 3 cartes, dont 1 archivée, seront supprimées définitivement, avec leurs checklists. Pour les garder, déplacez-les d’abord dans une autre liste.',
    );
  });

  it('speaks of a single card', () => {
    setup([card()]);
    expect(text()).toBe(
      'Sa carte sera supprimée définitivement, avec sa checklist. Pour la garder, déplacez-la d’abord dans une autre liste.',
    );
  });

  it('says when every card is archived', () => {
    setup([card(true), card(true)]);
    expect(text()).toContain('Ses 2 cartes, dont 2 archivées, seront');
  });

  it('speaks English too', () => {
    setup([card(), card(true)], 'en');
    expect(
      screen.getByRole('alertdialog', { name: 'Delete list “En cours”?' }),
    ).toBeTruthy();
    expect(text()).toBe(
      'Its 2 cards, 1 of them archived, will be deleted for good, with their checklists. To keep them, move them to another list first.',
    );
  });

  it('puts the focus on Annuler', () => {
    setup();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Annuler' }),
    );
  });

  it('deletes the list, then closes', async () => {
    api.mockResolvedValue(undefined);
    const { onOpenChange } = setup();
    fireEvent.click(confirm());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/lists/l2', { method: 'DELETE' });
  });

  it('sends one request on a double click', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    fireEvent.click(confirm());
    fireEvent.click(confirm());
    await act(async () => finish(undefined));
    expect(deletes()).toHaveLength(1);
  });

  it('reports a network failure in a toast and stays open', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    const { onOpenChange } = setup();
    fireEvent.click(confirm());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'La liste n’a pas pu être supprimée.',
    );
    expect(
      screen.getByRole('alertdialog').querySelector('[role="alert"]'),
    ).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(confirm().getAttribute('aria-busy')).toBeNull();
  });

  it('counts a list already gone as deleted', async () => {
    api.mockRejectedValue(new ApiError(404, undefined));
    const { onOpenChange } = setup();
    fireEvent.click(confirm());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
