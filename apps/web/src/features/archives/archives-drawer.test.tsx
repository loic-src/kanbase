import type { BoardDetail } from '@kanbase/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { richDoc } from '../../test/rich-text';
import type { BoardCard } from '../card/find-card';
import { ArchivesDrawer } from './archives-drawer';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const card = (overrides: Partial<BoardCard>): BoardCard => ({
  id: 'c',
  listId: 'l1',
  title: 'Card',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: true,
  checklist: [],
  ...overrides,
});

const makeBoard = (cards: BoardCard[]): BoardDetail => ({
  id: 'b1',
  title: 'Studio website',
  description: null,
  color: 'TURQUOISE',
  createdAt: '2026-12-01T10:00:00.000Z',
  lists: [
    {
      id: 'l1',
      boardId: 'b1',
      title: 'To do',
      position: 1,
      color: 'TURQUOISE',
      cards: cards.filter((c) => c.listId === 'l1'),
    },
    {
      id: 'l2',
      boardId: 'b1',
      title: 'Done',
      position: 2,
      color: 'ORANGE',
      cards: cards.filter((c) => c.listId === 'l2'),
    },
  ],
});

const pricing = card({
  id: 'a',
  title: 'Pricing page, first version',
  priority: 'MEDIUM',
});
const hebergeurs = card({ id: 'b', title: 'Compare three web hosts' });
const banniere = card({
  id: 'c',
  listId: 'l2',
  title: 'Sale banner',
  priority: 'LOW',
});
const active = card({ id: 'd', title: 'Active card', archived: false });
const three = makeBoard([pricing, hebergeurs, active, banniere]);

let onOpenCard: ReturnType<typeof vi.fn<(id: string) => void>>;
let onOpenChange: ReturnType<typeof vi.fn<(open: boolean) => void>>;

function drawer(board: BoardDetail, open = true) {
  return (
    <ArchivesDrawer
      board={board}
      open={open}
      onOpenChange={onOpenChange}
      onOpenCard={onOpenCard}
    />
  );
}

const panel = () => screen.getByRole('dialog');
const rows = () =>
  within(panel())
    .getAllByRole('listitem')
    .map((row) => row.querySelector('[data-archived-card]')?.textContent);
const search = () =>
  within(panel()).getByRole<HTMLInputElement>('searchbox', {
    name: 'Search the archives',
  });
/** A click as Chrome makes it: the button takes the focus. */
function press(button: HTMLElement) {
  button.focus();
  fireEvent.click(button);
}
const restoreButtons = () =>
  within(panel()).getAllByRole<HTMLButtonElement>('button', {
    name: 'Restore',
  });

beforeEach(() => {
  api.mockReset();
  onOpenCard = vi.fn<(id: string) => void>();
  onOpenChange = vi.fn<(open: boolean) => void>();
});

describe('ArchivesDrawer', () => {
  it('names itself with its count and lists the archived cards in board order', () => {
    renderIntl(drawer(three));
    expect(panel().getAttribute('aria-labelledby')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Archives 3' })).toBeTruthy();
    expect(rows()).toEqual([
      'Pricing page, first version',
      'Compare three web hosts',
      'Sale banner',
    ]);
  });

  it('shows the list and the priority of each card', () => {
    renderIntl(drawer(three));
    const [first, , last] = within(panel()).getAllByRole('listitem');
    expect(first!.textContent).toContain('Medium');
    expect(first!.textContent).toContain('To do');
    expect(last!.textContent).toContain('Low');
    expect(last!.textContent).toContain('Done');
  });

  it('says when there is no archived card, without a search', () => {
    renderIntl(drawer(makeBoard([active])));
    expect(screen.getByRole('heading', { name: 'Archives' })).toBeTruthy();
    expect(panel().textContent).toContain('No archived card');
    expect(
      within(panel()).queryByRole('searchbox', {
        name: 'Search the archives',
      }),
    ).toBeNull();
  });

  it('searches the archived cards, marking the text found', () => {
    renderIntl(drawer(three));
    fireEvent.change(search(), { target: { value: 'PAGE' } });
    expect(rows()).toEqual(['Pricing page, first version']);
    expect(panel().querySelector('mark')?.textContent).toBe('page');
  });

  it('says when the search finds nothing', () => {
    renderIntl(drawer(three));
    fireEvent.change(search(), { target: { value: 'quote' } });
    expect(panel().textContent).toContain('No results');
    expect(panel().textContent).toContain('No archived card contains “quote”.');
  });

  it('opens a card from its title', () => {
    renderIntl(drawer(three));
    fireEvent.click(
      within(panel()).getByRole('button', {
        name: 'Compare three web hosts',
      }),
    );
    expect(onOpenCard).toHaveBeenCalledWith('b');
  });

  it('restores a card once, however many clicks', async () => {
    api.mockReturnValue(new Promise(() => {}));
    renderIntl(drawer(three));
    const button = restoreButtons()[0]!;
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(api).toHaveBeenCalled());
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith('/cards/a', {
      method: 'PATCH',
      body: { archived: false },
    });
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('true'));
  });

  it('reports a technical failure to restore, the button back', async () => {
    api.mockRejectedValue(new TypeError('offline'));
    renderIntl(drawer(three));
    const button = restoreButtons()[0]!;
    fireEvent.click(button);
    await screen.findByText('The card couldn’t be restored.');
    await waitFor(() => expect(button.disabled).toBe(false));
  });

  it('gives the focus to the next card once one is restored', async () => {
    api.mockResolvedValue({});
    const { rerender } = renderIntl(drawer(three));
    press(restoreButtons()[0]!);
    await waitFor(() => expect(api).toHaveBeenCalled());
    rerender(
      drawer(
        makeBoard([{ ...pricing, archived: false }, hebergeurs, banniere]),
      ),
    );
    await waitFor(() =>
      expect(document.activeElement?.textContent).toBe(
        'Compare three web hosts',
      ),
    );
  });

  it('gives the focus to the search once the last card found is restored', async () => {
    api.mockResolvedValue({});
    const { rerender } = renderIntl(drawer(three));
    fireEvent.change(search(), { target: { value: 'PAGE' } });
    press(restoreButtons()[0]!);
    await waitFor(() => expect(api).toHaveBeenCalled());
    rerender(
      drawer(
        makeBoard([{ ...pricing, archived: false }, hebergeurs, banniere]),
      ),
    );
    expect(panel().textContent).toContain('No results');
    await waitFor(() => expect(document.activeElement).toBe(search()));
  });

  it('lets a card leave without fuss when it changed elsewhere', () => {
    const { rerender } = renderIntl(drawer(three));
    rerender(drawer(makeBoard([pricing, banniere])));
    expect(rows()).toEqual(['Pricing page, first version', 'Sale banner']);
  });

  it('asks before deleting, without advising to archive', () => {
    renderIntl(drawer(three));
    fireEvent.click(
      within(panel()).getAllByRole('button', { name: 'Delete' })[1]!,
    );
    const dialog = screen.getByRole('alertdialog', {
      name: 'Delete the card?',
    });
    expect(dialog.textContent).toContain(
      '“Compare three web hosts” and its checklist will be deleted for good.',
    );
    expect(dialog.textContent).not.toContain('archive it');
  });

  it('closes the confirmation once the card is deleted, the focus on the next one', async () => {
    api.mockResolvedValue(undefined);
    const { rerender } = renderIntl(drawer(three));
    fireEvent.click(
      within(panel()).getAllByRole('button', { name: 'Delete' })[1]!,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete the card' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/b', { method: 'DELETE' }),
    );
    rerender(drawer(makeBoard([pricing, banniere])));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement?.textContent).toBe('Sale banner'),
    );
  });

  it('gives the focus back to Delete when the confirmation is canceled, even after a restore', async () => {
    api.mockResolvedValue({});
    const { rerender } = renderIntl(drawer(three));
    fireEvent.click(restoreButtons()[0]!);
    await waitFor(() => expect(api).toHaveBeenCalled());
    rerender(drawer(makeBoard([hebergeurs, banniere])));
    const remove = within(panel()).getAllByRole('button', {
      name: 'Delete',
    })[1]!;
    remove.focus();
    fireEvent.click(remove);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(remove));
  });

  it('clears a filled search with Escape, the archives staying open', () => {
    renderIntl(drawer(three));
    fireEvent.change(search(), { target: { value: 'PAGE' } });
    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(search().value).toBe('');
  });

  it('closes with Escape in an empty search', () => {
    renderIntl(drawer(three));
    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('wraps a long search in its “No results” message', () => {
    renderIntl(drawer(three));
    fireEvent.change(search(), { target: { value: 'x'.repeat(80) } });
    const message = within(panel()).getByText(/No archived card contains/);
    expect(message.className).toContain('wrap-anywhere');
  });

  it('keeps a restore on its way when the archives close and open again', async () => {
    api.mockReturnValue(new Promise(() => {}));
    const { rerender } = renderIntl(drawer(three));
    fireEvent.click(restoreButtons()[0]!);
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    rerender(drawer(three, false));
    rerender(drawer(three, true));
    const button = restoreButtons()[0]!;
    expect(button.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(button);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('leaves the focus where the user went while a card was restored', async () => {
    api.mockResolvedValue({});
    const { rerender } = renderIntl(drawer(three));
    fireEvent.click(restoreButtons()[0]!);
    await waitFor(() => expect(api).toHaveBeenCalled());
    search().focus();
    rerender(
      drawer(
        makeBoard([{ ...pricing, archived: false }, hebergeurs, banniere]),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).toBe(search());
  });

  it('closes the confirmation of a card already gone once confirmed', async () => {
    api.mockResolvedValue(undefined);
    const { rerender } = renderIntl(drawer(three));
    fireEvent.click(
      within(panel()).getAllByRole('button', { name: 'Delete' })[1]!,
    );
    // Gone elsewhere (another reload) before the confirmation.
    rerender(drawer(makeBoard([pricing, banniere])));
    fireEvent.click(screen.getByRole('button', { name: 'Delete the card' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/b', { method: 'DELETE' }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('shows where the description of a card holds the text searched', () => {
    renderIntl(
      drawer(
        makeBoard([
          card({
            id: 'e',
            title: 'Send the file',
            description: richDoc('Attach the signed quote'),
          }),
        ]),
      ),
    );
    fireEvent.change(search(), { target: { value: 'quote' } });
    expect(rows()).toEqual(['Send the file']);
    expect(panel().textContent).toContain('Attach the signed quote');
    expect(panel().querySelector('mark')?.textContent).toBe('quote');
  });
});
