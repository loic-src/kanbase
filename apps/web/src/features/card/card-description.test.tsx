import type { RichTextDoc } from '@kanbase/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { richDoc } from '../../test/rich-text';
import { CardDescription } from './card-description';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const card = (description: RichTextDoc | null) => ({
  id: 'c1',
  listId: 'l1',
  title: 'Gallery',
  description,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
});

const ALBUMS: RichTextDoc = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: 'Albums' }],
    },
    {
      type: 'bulletList',
      content: [{ type: 'listItem', content: richDoc('Weddings').content }],
    },
  ],
};

function show(description: RichTextDoc | null) {
  return renderIntl(<CardDescription boardId="b1" card={card(description)} />);
}

const editor = () => screen.getByRole('textbox', { name: 'Description' });
const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

async function edit(description: RichTextDoc | null) {
  show(description);
  fireEvent.click(
    screen.getByRole('button', {
      name: description === null ? 'Add a description…' : 'Edit',
    }),
  );
  await waitFor(() => expect(document.activeElement).toBe(editor()));
}

const bulleted = (text: string): RichTextDoc => ({
  type: 'doc',
  content: [
    {
      type: 'bulletList',
      content: [{ type: 'listItem', content: richDoc(text).content }],
    },
  ],
});

beforeEach(() => {
  api.mockReset();
  api.mockResolvedValue({});
});

describe('CardDescription', () => {
  it('shows the description, with Edit', () => {
    show(ALBUMS);
    expect(screen.getByRole('heading', { name: 'Albums' })).toBeDefined();
    expect(screen.getByRole('listitem').textContent).toBe('Weddings');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDefined();
  });

  it('offers “Add a description…” without one, which opens the editor', async () => {
    await edit(null);
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.getByRole('toolbar')).toBeDefined();
    expect(editor().textContent).toBe('');
    expect(
      screen.getByText('Ctrl + Enter to save · 10,000 characters max'),
    ).toBeDefined();
  });

  it('opens the editor on the description, without a mode switch', async () => {
    await edit(ALBUMS);
    expect(editor().querySelector('h3')?.textContent).toBe('Albums');
    expect(screen.queryByRole('button', { name: 'Markdown' })).toBeNull();
  });

  it('sends nothing for an untouched text, and closes', async () => {
    await edit(ALBUMS);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
    expect(patches()).toHaveLength(0);
  });

  it('saves the document, then shows it', async () => {
    await edit(richDoc('Quote'));
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { description: bulleted('Quote') },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
  });

  it('gives the focus back to Edit once saved', async () => {
    await edit(richDoc('Quote'));
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit' }),
      ),
    );
  });

  it('leaves the focus where it went while the text was being saved', async () => {
    let saved!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (saved = resolve)));
    renderIntl(
      <>
        <CardDescription boardId="b1" card={card(richDoc('Quote'))} />
        <input aria-label="Elsewhere" />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await waitFor(() => expect(document.activeElement).toBe(editor()));
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(patches()).toHaveLength(1));
    const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' });
    elsewhere.focus();
    saved({});
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
    expect(document.activeElement).toBe(elsewhere);
  });

  it('saves with Ctrl + Enter (or Cmd + Enter)', async () => {
    await edit(richDoc('Quote'));
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.keyDown(editor(), { key: 'Enter', metaKey: true });
    await waitFor(() => expect(patches()).toHaveLength(1));
  });

  it('clears the description with null once emptied', async () => {
    await edit(richDoc('Quote'));
    fireEvent.keyDown(editor(), { key: 'a', ctrlKey: true });
    fireEvent.keyDown(editor(), { key: 'Backspace' });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { description: null },
      }),
    );
  });

  it('refuses more than 10 000 characters, in the form', async () => {
    await edit(richDoc('a'.repeat(10001)));
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      (await screen.findByRole('alert')).textContent?.replace(/\s/g, ' '),
    ).toBe('The description is over 10,000 characters (10,001).');
    expect(patches()).toHaveLength(0);
    expect(screen.getByRole('toolbar')).toBeDefined();
  });

  it('cancels on Escape (kept from the modal) or Cancel, focus back on Edit', async () => {
    await edit(richDoc('Former'));
    expect(editor().hasAttribute('data-own-escape')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.keyDown(editor(), { key: 'Escape' });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit' }),
      ),
    );
    expect(screen.getByText('Former').tagName).toBe('P');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(patches()).toHaveLength(0);
  });

  it('keeps the editor and its text when the network fails, with a toast', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    await edit(richDoc('Quote'));
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('The description couldn’t be saved.');
    expect(editor().querySelector('li')?.textContent).toBe('Quote');
  });

  it('says so in the form when the API refuses the text, and keeps it', async () => {
    api.mockRejectedValue(
      new ApiError(400, { message: ['description must be…'] }),
    );
    await edit(richDoc('Quote'));
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Something went wrong. Try again.',
    );
    expect(editor().querySelector('li')?.textContent).toBe('Quote');
  });
});
