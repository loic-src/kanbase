import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { RenameListDialog } from './rename-list-dialog';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const list = { id: 'l2', title: 'In progress' };

function setup(locale: 'fr' | 'en' = 'en') {
  const onOpenChange = vi.fn();
  renderIntl(
    <RenameListDialog
      boardId="b1"
      list={list}
      open
      onOpenChange={onOpenChange}
    />,
    locale,
  );
  return { onOpenChange };
}

const name = () => screen.getByLabelText('Name') as HTMLInputElement;
const save = () => screen.getByRole('button', { name: 'Save' });
const type = (value: string) => fireEvent.change(name(), { target: { value } });
const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => {
  api.mockReset();
});

describe('RenameListDialog', () => {
  it('opens on the name, filled in and selected', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Rename list' })).toBeTruthy();
    expect(name().value).toBe('In progress');
    expect(document.activeElement).toBe(name());
    expect(name().selectionStart).toBe(0);
    expect(name().selectionEnd).toBe('In progress'.length);
  });

  it('selects the name only when it opens, not while typing', () => {
    setup();
    type('In review');
    expect(name().selectionStart).toBe('In review'.length);
  });

  it('takes its toast away once closed', async () => {
    api.mockRejectedValue(new ApiError(503, undefined));
    const dialog = (open: boolean) => (
      <RenameListDialog
        boardId="b1"
        list={list}
        open={open}
        onOpenChange={() => {}}
      />
    );
    const { rerender } = renderIntl(dialog(true));
    type('In review');
    fireEvent.click(save());
    await screen.findByRole('alert');
    rerender(dialog(false));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('closes without sending an unchanged name', () => {
    const { onOpenChange } = setup();
    type(' In progress ');
    fireEvent.click(save());
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(api).not.toHaveBeenCalled();
  });

  it('asks for a name', () => {
    setup();
    type('   ');
    fireEvent.click(save());
    expect(screen.getByText('Name is required.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('allows 100 characters', () => {
    setup();
    type('x'.repeat(101));
    fireEvent.click(save());
    expect(screen.getByText('100 characters maximum.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('saves the trimmed name on Enter, then closes', async () => {
    api.mockResolvedValue({});
    const { onOpenChange } = setup();
    type(' In review ');
    fireEvent.submit(name());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/lists/l2', {
      method: 'PATCH',
      body: { title: 'In review' },
    });
  });

  it('sends one request on a double click', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    type('In review');
    fireEvent.click(save());
    fireEvent.click(save());
    await act(async () => finish({}));
    expect(patches()).toHaveLength(1);
  });

  it('reports a server error in a toast, open with the name typed', async () => {
    api.mockRejectedValue(new ApiError(503, undefined));
    const { onOpenChange } = setup();
    type('In review');
    fireEvent.click(save());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The list couldn’t be renamed.',
    );
    expect(
      screen.getByRole('dialog').querySelector('[role="alert"]'),
    ).toBeNull();
    expect(name().value).toBe('In review');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('retries from the toast, then closes', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValue({});
    const { onOpenChange } = setup();
    type('In review');
    fireEvent.click(save());
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(patches()[1]).toEqual(patches()[0]);
  });

  it('speaks French too', () => {
    setup('fr');
    expect(
      screen.getByRole('dialog', { name: 'Renommer la liste' }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Nom')).toBeTruthy();
  });
});
