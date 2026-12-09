import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { CardComposer } from './card-composer';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const created = { id: 'c9', listId: 'l1', title: 'Appeler le client' };

function setup() {
  const onClose = vi.fn();
  const onAdded = vi.fn();
  renderIntl(
    <div>
      <CardComposer
        boardId="b1"
        listId="l1"
        onClose={onClose}
        onAdded={onAdded}
      />
      <button>ailleurs</button>
    </div>,
  );
  return { onClose, onAdded };
}

const field = () =>
  screen.getByRole('textbox', {
    name: 'Titre de la carte',
  }) as HTMLTextAreaElement;
const add = () => screen.getByRole('button', { name: 'Ajouter la carte' });
const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });
const enter = () => fireEvent.keyDown(field(), { key: 'Enter' });
const posts = () => api.mock.calls.filter(([path]) => path === '/cards');

beforeEach(() => {
  api.mockReset();
});

describe('CardComposer', () => {
  it('opens focused, with its placeholder and limit', () => {
    setup();
    expect(document.activeElement).toBe(field());
    expect(field().placeholder).toBe('Titre de la carte');
    expect(field().maxLength).toBe(200);
  });

  it('cannot add an empty title, spaces included', () => {
    setup();
    expect((add() as HTMLButtonElement).disabled).toBe(true);
    type('   ');
    expect((add() as HTMLButtonElement).disabled).toBe(true);
    enter();
    expect(api).not.toHaveBeenCalled();
  });

  it('adds the trimmed title on Enter', async () => {
    api.mockResolvedValue(created);
    const { onAdded } = setup();
    type('  Appeler le client ');
    enter();
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(created));
    expect(api).toHaveBeenCalledWith('/cards', {
      method: 'POST',
      body: { listId: 'l1', title: 'Appeler le client' },
    });
  });

  it('keeps a pasted title on one line', () => {
    setup();
    type('Ligne 1\n  Ligne 2\r\nLigne 3');
    expect(field().value).toBe('Ligne 1 Ligne 2 Ligne 3');
  });

  it('is busy while adding, and sends once', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    type('Appeler le client');
    enter();
    enter();
    const busy = screen.getByRole('button', { name: 'Ajout…' });
    expect(busy.getAttribute('aria-busy')).toBe('true');
    expect(field().readOnly).toBe(true);
    await act(async () => finish(created));
    expect(posts()).toHaveLength(1);
  });

  it('empties and stays open for the next card', async () => {
    api.mockResolvedValue(created);
    const { onClose } = setup();
    type('Appeler le client');
    enter();
    await waitFor(() => expect(field().value).toBe(''));
    expect(document.activeElement).toBe(field());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('reports a failure in a toast, keeping the text, nothing under the field', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    setup();
    type('Appeler le client');
    enter();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'La carte n’a pas pu être ajoutée.',
    );
    expect(field().value).toBe('Appeler le client');
    expect(field().readOnly).toBe(false);
    expect(field().getAttribute('aria-invalid')).toBeNull();
  });

  it('retries from the toast with the same title', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValue(created);
    const { onAdded } = setup();
    type('Appeler le client');
    enter();
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(posts()[1]).toEqual(posts()[0]);
  });

  it('closes on Escape and on its close button', () => {
    const { onClose } = setup();
    fireEvent.keyDown(field(), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('closes when left empty, stays open with text', () => {
    const { onClose } = setup();
    const elsewhere = screen.getByRole('button', { name: 'ailleurs' });
    fireEvent.blur(field(), { relatedTarget: elsewhere });
    expect(onClose).toHaveBeenCalledTimes(1);
    type('Appeler');
    fireEvent.blur(field(), { relatedTarget: elsewhere });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when the focus moves to its own buttons', () => {
    const { onClose } = setup();
    fireEvent.blur(field(), {
      relatedTarget: screen.getByRole('button', { name: 'Fermer' }),
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves the focus where the user went meanwhile', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    type('Appeler le client');
    enter();
    const elsewhere = screen.getByRole('button', { name: 'ailleurs' });
    elsewhere.focus();
    await act(async () => finish(created));
    expect(document.activeElement).toBe(elsewhere);
  });
});
