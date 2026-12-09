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

const list = { id: 'l2', title: 'En cours' };

function setup(locale: 'fr' | 'en' = 'fr') {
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

const name = () => screen.getByLabelText('Nom') as HTMLInputElement;
const save = () => screen.getByRole('button', { name: 'Enregistrer' });
const type = (value: string) => fireEvent.change(name(), { target: { value } });
const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => {
  api.mockReset();
});

describe('RenameListDialog', () => {
  it('opens on the name, filled in and selected', () => {
    setup();
    expect(
      screen.getByRole('dialog', { name: 'Renommer la liste' }),
    ).toBeTruthy();
    expect(name().value).toBe('En cours');
    expect(document.activeElement).toBe(name());
    expect(name().selectionStart).toBe(0);
    expect(name().selectionEnd).toBe('En cours'.length);
  });

  it('selects the name only when it opens, not while typing', () => {
    setup();
    type('En revue');
    expect(name().selectionStart).toBe('En revue'.length);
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
    type('En revue');
    fireEvent.click(save());
    await screen.findByRole('alert');
    rerender(dialog(false));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('closes without sending an unchanged name', () => {
    const { onOpenChange } = setup();
    type(' En cours ');
    fireEvent.click(save());
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(api).not.toHaveBeenCalled();
  });

  it('asks for a name', () => {
    setup();
    type('   ');
    fireEvent.click(save());
    expect(screen.getByText('Le nom est obligatoire.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('allows 100 characters', () => {
    setup();
    type('x'.repeat(101));
    fireEvent.click(save());
    expect(screen.getByText('100 caractères maximum.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('saves the trimmed name on Enter, then closes', async () => {
    api.mockResolvedValue({});
    const { onOpenChange } = setup();
    type(' En revue ');
    fireEvent.submit(name());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api).toHaveBeenCalledWith('/lists/l2', {
      method: 'PATCH',
      body: { title: 'En revue' },
    });
  });

  it('sends one request on a double click', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    type('En revue');
    fireEvent.click(save());
    fireEvent.click(save());
    await act(async () => finish({}));
    expect(patches()).toHaveLength(1);
  });

  it('reports a server error in a toast, open with the name typed', async () => {
    api.mockRejectedValue(new ApiError(503, undefined));
    const { onOpenChange } = setup();
    type('En revue');
    fireEvent.click(save());
    expect((await screen.findByRole('alert')).textContent).toContain(
      'La liste n’a pas pu être renommée.',
    );
    expect(
      screen.getByRole('dialog').querySelector('[role="alert"]'),
    ).toBeNull();
    expect(name().value).toBe('En revue');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('retries from the toast, then closes', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValue({});
    const { onOpenChange } = setup();
    type('En revue');
    fireEvent.click(save());
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(patches()[1]).toEqual(patches()[0]);
  });

  it('speaks English too', () => {
    setup('en');
    expect(screen.getByRole('dialog', { name: 'Rename list' })).toBeTruthy();
    expect(screen.getByLabelText('Name')).toBeTruthy();
  });
});
