import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { Checklist } from './checklist';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const item = (id: string, text: string, done = false) => ({
  id,
  cardId: 'c1',
  text,
  done,
  position: Number(id.slice(1)),
});
const card = (checklist: ReturnType<typeof item>[]) => ({
  id: 'c1',
  listId: 'l1',
  title: 'Galerie',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
  checklist,
});

const two = [item('i1', 'Choisir la grille', true), item('i2', 'Maquette')];

function show(checklist = two) {
  return renderIntl(<Checklist boardId="b1" card={card(checklist)} />);
}

const box = (name: string) =>
  screen.getByRole('checkbox', { name }) as HTMLInputElement;
const calls = (method: string) =>
  api.mock.calls.filter(([, init]) => init?.method === method);

beforeEach(() => {
  api.mockReset();
  api.mockResolvedValue({});
});

describe('Checklist', () => {
  it('shows the items, checked or not, and how many are done', () => {
    show();
    const section = screen.getByRole('region', { name: 'Checklist' });
    expect(section.textContent).toContain('1/2');
    expect(section.textContent).toContain('1 faits sur 2');
    expect(box('Choisir la grille').checked).toBe(true);
    expect(box('Maquette').checked).toBe(false);
  });

  it('always shows each item’s handle and bin, big enough for a finger', () => {
    // A phone has no hover: what shows only on hover is out of sight there.
    show();
    for (const name of ['Déplacer « Maquette »', 'Supprimer « Maquette »']) {
      const button = screen.getByRole('button', { name });
      expect(button.closest('[class*="opacity-0"]')).toBeNull();
      expect(button.className).toMatch(/\bh-9\b/);
      expect(button.className).toMatch(/\bw-9\b/);
    }
  });

  it('shows no count and only « Ajouter un élément » without items', () => {
    show([]);
    const section = screen.getByRole('region', { name: 'Checklist' });
    expect(section.textContent).not.toMatch(/\d\/\d/);
    expect(within(section).queryAllByRole('checkbox')).toHaveLength(0);
    expect(
      screen.getByRole('button', { name: 'Ajouter un élément' }),
    ).toBeDefined();
  });

  it('checks and unchecks an item', async () => {
    show();
    fireEvent.click(box('Maquette'));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/checklist/i2', {
        method: 'PATCH',
        body: { done: true },
      }),
    );
    fireEvent.click(box('Choisir la grille'));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/checklist/i1', {
        method: 'PATCH',
        body: { done: false },
      }),
    );
  });

  it('shows the box checked on the click itself, before any answer', () => {
    api.mockReturnValue(new Promise(() => {}));
    show();
    fireEvent.click(box('Maquette'));
    expect(box('Maquette').checked).toBe(true);
  });

  it('puts the box back once a check fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show();
    fireEvent.click(box('Maquette'));
    await screen.findByText('L’élément n’a pas pu être coché ou décoché.');
    expect(box('Maquette').checked).toBe(false);
  });

  it('says so in a toast when a check fails, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show();
    fireEvent.click(box('Maquette'));
    await screen.findByText('L’élément n’a pas pu être coché ou décoché.');
    api.mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(calls('PATCH')).toHaveLength(2));
    expect(calls('PATCH')[1]![1]).toEqual({
      method: 'PATCH',
      body: { done: true },
    });
  });

  it('renames an item in place: Enter saves the trimmed text', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Maquette' }));
    const field = screen.getByRole('textbox', {
      name: 'Texte de l’élément',
    }) as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(field.maxLength).toBe(500);
    fireEvent.change(field, { target: { value: '  Maquette mobile ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/checklist/i2', {
        method: 'PATCH',
        body: { text: 'Maquette mobile' },
      }),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Maquette' }),
      ),
    );
  });

  it('leaves the focus where it went while a rename was being saved', async () => {
    let saved!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (saved = resolve)));
    renderIntl(
      <>
        <Checklist boardId="b1" card={card(two)} />
        <input aria-label="Ailleurs" />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Maquette' }));
    const field = screen.getByRole('textbox', { name: 'Texte de l’élément' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    fireEvent.change(field, { target: { value: 'Autre' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
    const elsewhere = screen.getByRole('textbox', { name: 'Ailleurs' });
    elsewhere.focus();
    saved({});
    await waitFor(() =>
      expect(
        screen.queryByRole('textbox', { name: 'Texte de l’élément' }),
      ).toBeNull(),
    );
    expect(document.activeElement).toBe(elsewhere);
    expect(calls('PATCH')).toHaveLength(1);
  });

  it('saves a rename when the field is left', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Maquette' }));
    const field = screen.getByRole('textbox', { name: 'Texte de l’élément' });
    fireEvent.change(field, { target: { value: 'Autre' } });
    fireEvent.blur(field);
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
  });

  it('cancels a rename on Escape, kept from the modal, focus back on the text', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Maquette' }));
    const field = screen.getByRole('textbox', { name: 'Texte de l’élément' });
    expect(field.hasAttribute('data-own-escape')).toBe(true);
    fireEvent.change(field, { target: { value: 'Autre' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Maquette' }),
      ),
    );
    expect(calls('PATCH')).toHaveLength(0);
  });

  it('sends nothing for an empty or unchanged text', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Maquette' }));
    fireEvent.keyDown(
      screen.getByRole('textbox', { name: 'Texte de l’élément' }),
      { key: 'Enter' },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Maquette' }));
    const field = screen.getByRole('textbox', { name: 'Texte de l’élément' });
    fireEvent.change(field, { target: { value: '  ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Maquette' })).toBeDefined(),
    );
    expect(calls('PATCH')).toHaveLength(0);
  });

  it('deletes an item at once', async () => {
    show();
    fireEvent.click(
      screen.getByRole('button', { name: 'Supprimer « Maquette »' }),
    );
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/checklist/i2', { method: 'DELETE' }),
    );
  });

  it('gives the focus to « Ajouter un élément » at once as an item is deleted', () => {
    api.mockReturnValue(new Promise(() => {}));
    show();
    const remove = screen.getByRole('button', {
      name: 'Supprimer « Maquette »',
    });
    remove.focus();
    fireEvent.click(remove);
    expect(document.activeElement?.textContent).toBe('Ajouter un élément');
  });

  it('says so in a toast when a deletion fails, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show();
    fireEvent.click(
      screen.getByRole('button', { name: 'Supprimer « Maquette »' }),
    );
    await screen.findByText('L’élément n’a pas pu être supprimé.');
  });

  it('adds items at the end: Enter adds and keeps the field open', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un élément' }));
    const field = screen.getByRole('textbox', { name: 'Nouvel élément' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    fireEvent.change(field, { target: { value: 'Visionneuse' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1/checklist', {
        method: 'POST',
        body: { text: 'Visionneuse' },
      }),
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole('textbox', {
            name: 'Nouvel élément',
          }) as HTMLInputElement
        ).value,
      ).toBe(''),
    );
  });
});

describe('Checklist, reordering', () => {
  const three = [
    item('i1', 'Choisir la grille'),
    item('i2', 'Maquette'),
    item('i3', 'Recette'),
  ];
  const handle = (text: string) =>
    screen.getByRole('button', { name: `Déplacer « ${text} »` });
  const announced = () =>
    screen
      .getAllByRole('status', { hidden: true })
      .find((region) => region.tagName === 'OUTPUT')?.textContent;

  it('has a handle per item, before its Delete', () => {
    show(three);
    const row = handle('Maquette').closest('li')!;
    const buttons = within(row).getAllByRole('button');
    expect(buttons.at(-2)).toBe(handle('Maquette'));
    expect(buttons.at(-1)!.getAttribute('aria-label')).toBe(
      'Supprimer « Maquette »',
    );
  });

  it('moves an item down with Alt+ArrowDown, and says where it is now', async () => {
    show(three);
    handle('Choisir la grille').focus();
    fireEvent.keyDown(handle('Choisir la grille'), {
      key: 'ArrowDown',
      altKey: true,
    });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
    expect(calls('PATCH')[0]).toEqual([
      '/checklist/i1',
      { method: 'PATCH', body: { position: 2.5 } },
    ]);
    expect(announced()).toBe('Choisir la grille : position 2 sur 3');
    expect(document.activeElement).toBe(handle('Choisir la grille'));
  });

  it('moves again from where it was moved, before the board shows it', async () => {
    show(three);
    const grip = handle('Choisir la grille');
    fireEvent.keyDown(grip, { key: 'ArrowDown', altKey: true });
    fireEvent.keyDown(grip, { key: 'ArrowUp', altKey: true });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(2));
    expect(calls('PATCH')[1]![1]).toEqual({
      method: 'PATCH',
      body: { position: 1 },
    });
  });

  it('moves an item up with Alt+ArrowUp', async () => {
    show(three);
    fireEvent.keyDown(handle('Recette'), { key: 'ArrowUp', altKey: true });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
    expect(calls('PATCH')[0]![1]).toEqual({
      method: 'PATCH',
      body: { position: 1.5 },
    });
  });

  it('sends nothing past the ends, nor for an arrow without Alt', async () => {
    show(three);
    fireEvent.keyDown(handle('Choisir la grille'), {
      key: 'ArrowUp',
      altKey: true,
    });
    fireEvent.keyDown(handle('Recette'), { key: 'ArrowDown', altKey: true });
    fireEvent.keyDown(handle('Maquette'), { key: 'ArrowDown' });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls('PATCH')).toHaveLength(0);
  });

  it('says so in a toast when a move fails, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show(three);
    fireEvent.keyDown(handle('Maquette'), { key: 'ArrowDown', altKey: true });
    await screen.findByText('L’élément n’a pas pu être déplacé.');
    api.mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(calls('PATCH')).toHaveLength(2));
    expect(calls('PATCH')[1]![1]).toEqual({
      method: 'PATCH',
      body: { position: 4 },
    });
  });
});
