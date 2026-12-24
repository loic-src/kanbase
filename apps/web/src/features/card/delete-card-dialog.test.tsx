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
      card={{ id: 'c1', title: 'Send the quote' }}
      open
      onOpenChange={onOpenChange}
      onLeaving={onLeaving}
    />,
  );
}

const confirm = () => screen.getByRole('button', { name: 'Delete the card' });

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
      name: 'Delete the card?',
    });
    expect(dialog.textContent).toContain(
      '“Send the quote” and its checklist will be deleted for good. To take it off the board without losing it, archive it.',
    );
  });

  it('does not advise archiving a card already archived', () => {
    renderIntl(
      <DeleteCardDialog
        boardId="b1"
        card={{ id: 'c1', title: 'Pricing page', archived: true }}
        open
        onOpenChange={onOpenChange}
        onLeaving={onLeaving}
      />,
    );
    const dialog = screen.getByRole('alertdialog', {
      name: 'Delete the card?',
    });
    expect(dialog.textContent).toContain(
      '“Pricing page” and its checklist will be deleted for good.',
    );
    expect(dialog.textContent).not.toContain('archive it');
  });

  it('gives the focus where it is told once closed', async () => {
    const target = document.createElement('button');
    document.body.append(target);
    const { rerender } = renderIntl(
      <DeleteCardDialog
        boardId="b1"
        card={{ id: 'c1', title: 'Pricing page', archived: true }}
        open
        onOpenChange={onOpenChange}
        onLeaving={onLeaving}
        returnFocus={() => target}
      />,
    );
    rerender(
      <DeleteCardDialog
        boardId="b1"
        card={{ id: 'c1', title: 'Pricing page', archived: true }}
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
    expect(screen.queryByText('The card couldn’t be deleted.')).toBeNull();
  });

  it('stays open with a toast when the network fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    setup();
    fireEvent.click(confirm());
    await screen.findByText('The card couldn’t be deleted.');
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(confirm().hasAttribute('disabled')).toBe(false);
  });
});
