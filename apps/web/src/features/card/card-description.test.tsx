import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { CardDescription } from './card-description';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const card = (description: string | null) => ({
  id: 'c1',
  listId: 'l1',
  title: 'Galerie',
  description,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
});

function show(description: string | null) {
  return renderIntl(<CardDescription boardId="b1" card={card(description)} />);
}

const editor = () =>
  screen.getByRole('textbox', { name: 'Description' }) as HTMLTextAreaElement;
const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => {
  api.mockReset();
  api.mockResolvedValue({});
});

describe('CardDescription', () => {
  it('shows the description rendered, with Edit', () => {
    show('### Albums\n\n- Mariages');
    expect(screen.getByRole('heading', { name: 'Albums' })).toBeDefined();
    expect(screen.getByRole('listitem').textContent).toBe('Mariages');
    expect(screen.getByRole('button', { name: 'Modifier' })).toBeDefined();
  });

  it('offers « Ajouter une description… » without one, which opens the editor', async () => {
    show(null);
    expect(screen.queryByRole('button', { name: 'Modifier' })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter une description…' }),
    );
    await waitFor(() => expect(document.activeElement).toBe(editor()));
    expect(editor().value).toBe('');
  });

  it('edits the Markdown source, 10 000 characters at most, with the syntax hint', async () => {
    show('**Grille** en trois colonnes');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    await waitFor(() => expect(document.activeElement).toBe(editor()));
    expect(editor().value).toBe('**Grille** en trois colonnes');
    expect(editor().maxLength).toBe(10000);
    expect(screen.getByText(/\*\*gras\*\*/)).toBeDefined();
    expect(
      screen.getByText(
        'Ctrl + Entrée pour enregistrer · 10 000 caractères max',
      ),
    ).toBeDefined();
  });

  it('saves the trimmed text, then shows it', async () => {
    show('Ancienne');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(editor(), { target: { value: '  Nouvelle\n' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { description: 'Nouvelle' },
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull(),
    );
  });

  it('saves with Ctrl + Enter (or Cmd + Enter)', async () => {
    show('Ancienne');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(editor(), { target: { value: 'Nouvelle' } });
    fireEvent.keyDown(editor(), { key: 'Enter', metaKey: true });
    await waitFor(() => expect(patches()).toHaveLength(1));
  });

  it('clears the description with null once emptied', async () => {
    show('Ancienne');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(editor(), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { description: null },
      }),
    );
  });

  it('sends nothing for an unchanged text, and closes', async () => {
    show('Ancienne');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull(),
    );
    expect(patches()).toHaveLength(0);
  });

  it('cancels on Escape (kept from the modal) or Annuler, focus back on Edit', async () => {
    show('Ancienne');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(editor(), { target: { value: 'Autre' } });
    expect(editor().hasAttribute('data-own-escape')).toBe(true);
    fireEvent.keyDown(editor(), { key: 'Escape' });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Modifier' }),
      ),
    );
    expect(screen.getByText('Ancienne')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull();
    expect(patches()).toHaveLength(0);
  });

  it('keeps the editor and its text when the network fails, with a toast', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show('Ancienne');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(editor(), { target: { value: 'Nouvelle' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await screen.findByText('La description n’a pas pu être enregistrée.');
    expect(editor().value).toBe('Nouvelle');
  });
});
