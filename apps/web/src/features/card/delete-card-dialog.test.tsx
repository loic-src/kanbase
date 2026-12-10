import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { DeleteCardDialog } from './delete-card-dialog';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const stay = vi.fn();
const onLeaving = vi.fn(() => stay);
const onOpenChange = vi.fn();

function setup() {
  renderIntl(
    <DeleteCardDialog
      boardId="b1"
      card={{ id: 'c1', title: 'Envoyer le devis' }}
      open
      onOpenChange={onOpenChange}
      onLeaving={onLeaving}
    />,
  );
}

const confirm = () =>
  screen.getByRole('button', { name: 'Supprimer la carte' });

beforeEach(() => {
  api.mockReset();
  onLeaving.mockClear();
  stay.mockReset();
  onOpenChange.mockReset();
});

describe('DeleteCardDialog', () => {
  it('asks first, naming the card', () => {
    setup();
    const dialog = screen.getByRole('alertdialog', {
      name: 'Supprimer la carte ?',
    });
    expect(dialog.textContent).toContain(
      '« Envoyer le devis » et sa checklist seront supprimées définitivement. Pour la retirer du tableau sans la perdre, archivez-la.',
    );
  });

  it('does not advise archiving a card already archived', () => {
    renderIntl(
      <DeleteCardDialog
        boardId="b1"
        card={{ id: 'c1', title: 'Page Tarifs', archived: true }}
        open
        onOpenChange={onOpenChange}
        onLeaving={onLeaving}
      />,
    );
    const dialog = screen.getByRole('alertdialog', {
      name: 'Supprimer la carte ?',
    });
    expect(dialog.textContent).toContain(
      '« Page Tarifs » et sa checklist seront supprimées définitivement.',
    );
    expect(dialog.textContent).not.toContain('archivez-la');
  });

  it('gives the focus where it is told once closed', async () => {
    const target = document.createElement('button');
    document.body.append(target);
    const { rerender } = renderIntl(
      <DeleteCardDialog
        boardId="b1"
        card={{ id: 'c1', title: 'Page Tarifs', archived: true }}
        open
        onOpenChange={onOpenChange}
        onLeaving={onLeaving}
        returnFocus={() => target}
      />,
    );
    rerender(
      <DeleteCardDialog
        boardId="b1"
        card={{ id: 'c1', title: 'Page Tarifs', archived: true }}
        open={false}
        onOpenChange={onOpenChange}
        onLeaving={onLeaving}
        returnFocus={() => target}
      />,
    );
    await waitFor(() => expect(document.activeElement).toBe(target));
    target.remove();
  });

  it('deletes the card, saying first that it leaves', async () => {
    api.mockResolvedValue(undefined);
    setup();
    fireEvent.click(confirm());
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', { method: 'DELETE' }),
    );
    expect(onLeaving).toHaveBeenCalledTimes(1);
  });

  it('counts a card already gone as deleted', async () => {
    api.mockRejectedValue(new ApiError(404, undefined));
    setup();
    fireEvent.click(confirm());
    await waitFor(() => expect(onLeaving).toHaveBeenCalled());
    expect(
      screen.queryByText('La carte n’a pas pu être supprimée.'),
    ).toBeNull();
  });

  it('stays open with a toast when the network fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    setup();
    fireEvent.click(confirm());
    await screen.findByText('La carte n’a pas pu être supprimée.');
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(confirm().hasAttribute('disabled')).toBe(false);
  });
});
