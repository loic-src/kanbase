import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { CardDescription } from './card-description';
import { DESCRIPTION_MODE_KEY } from './use-description-mode';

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
  localStorage.clear();
});

describe('CardDescription in Markdown mode', () => {
  beforeEach(() => {
    localStorage.setItem(DESCRIPTION_MODE_KEY, 'markdown');
  });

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

const richText = () => screen.getByRole('textbox', { name: 'Description' });
const mode = (name: 'Texte' | 'Markdown') =>
  within(screen.getByRole('group', { name: 'Mode d’édition' })).getByRole(
    'button',
    { name },
  ) as HTMLButtonElement;

async function editRichText(description: string | null) {
  show(description);
  fireEvent.click(
    screen.getByRole('button', {
      name: description === null ? 'Ajouter une description…' : 'Modifier',
    }),
  );
  await waitFor(() =>
    expect(richText().getAttribute('contenteditable')).toBe('true'),
  );
}

describe('CardDescription in Texte mode', () => {
  it('opens the rich text editor by default, with its toolbar', async () => {
    await editRichText('**Grille**');
    expect(screen.getByRole('toolbar')).toBeDefined();
    expect(mode('Texte').getAttribute('aria-pressed')).toBe('true');
    expect(richText().querySelector('strong')?.textContent).toBe('Grille');
    await waitFor(() => expect(document.activeElement).toBe(richText()));
  });

  it('sends nothing when saved untouched, even if Tiptap rewrites the Markdown', async () => {
    await editRichText('* a\n* b');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
    expect(patches()).toHaveLength(0);
  });

  it('saves the change as Markdown', async () => {
    await editRichText('Devis');
    fireEvent.click(screen.getByRole('button', { name: 'Liste à puces' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { description: '- Devis' },
      }),
    );
  });

  it('saves with Ctrl + Enter and cancels with Escape', async () => {
    await editRichText('Devis');
    fireEvent.click(screen.getByRole('button', { name: 'Liste à puces' }));
    fireEvent.keyDown(richText(), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
    expect(patches()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    await waitFor(() => expect(screen.getByRole('toolbar')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Liste à puces' }));
    fireEvent.keyDown(richText(), { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(patches()).toHaveLength(1));
  });

  it('refuses more than 10 000 characters, in the form', async () => {
    await editRichText('a'.repeat(9999));
    fireEvent.click(screen.getByRole('button', { name: 'Liste à puces' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(
      (await screen.findByRole('alert')).textContent?.replace(/\s/g, ' '),
    ).toBe('La description dépasse 10 000 caractères (10 001).');
    expect(patches()).toHaveLength(0);
    expect(screen.getByRole('toolbar')).toBeDefined();
  });

  it('opens in Markdown what the Texte mode would lose, and says why', async () => {
    show('![plan](https://x.fr/plan.png)');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    expect(editor().value).toBe('![plan](https://x.fr/plan.png)');
    expect(mode('Texte').disabled).toBe(true);
    expect(
      screen.getByText(/que le mode Texte ne sait pas afficher/),
    ).toBeDefined();
    expect(localStorage.getItem(DESCRIPTION_MODE_KEY)).toBeNull();
  });

  it('greys Texte as soon as the Markdown typed has such a thing', async () => {
    localStorage.setItem(DESCRIPTION_MODE_KEY, 'markdown');
    show('Devis');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    expect(mode('Texte').disabled).toBe(false);
    fireEvent.change(editor(), { target: { value: '<b>Devis</b>' } });
    expect(mode('Texte').disabled).toBe(true);
  });

  it('switches modes keeping the text, and remembers the choice', async () => {
    await editRichText('Devis');
    fireEvent.click(screen.getByRole('button', { name: 'Liste à puces' }));
    fireEvent.click(mode('Markdown'));
    expect(editor().value).toBe('- Devis');
    expect(localStorage.getItem(DESCRIPTION_MODE_KEY)).toBe('markdown');
    fireEvent.change(editor(), { target: { value: '- Devis\n- Photos' } });
    fireEvent.click(mode('Texte'));
    await waitFor(() =>
      expect(richText().querySelectorAll('li')).toHaveLength(2),
    );
    expect(localStorage.getItem(DESCRIPTION_MODE_KEY)).toBe('text');
  });
});
