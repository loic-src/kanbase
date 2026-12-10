import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { richTextProblem, type RichTextDoc } from '@kanbase/shared';
import { renderIntl } from '../../../test/intl';
import { richDoc } from '../../../test/rich-text';
import { RichTextEditor, type RichTextHandle } from './rich-text-editor';

let handle: RichTextHandle | null;

const BOLD: RichTextDoc = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Gras', marks: [{ type: 'bold' }] },
        { type: 'text', text: ' x' },
      ],
    },
  ],
};
const LINK: RichTextDoc = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'site',
          marks: [{ type: 'link', attrs: { href: 'https://x.fr' } }],
        },
      ],
    },
  ],
};

async function show(initialDoc: RichTextDoc | null) {
  renderIntl(
    <>
      <h3 id="title">Description</h3>
      <RichTextEditor
        initialDoc={initialDoc}
        labelledBy="title"
        onReady={(ready) => {
          handle = ready;
        }}
      />
    </>,
  );
  await waitFor(() => expect(handle).not.toBeNull());
  return handle!;
}

const tool = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  handle = null;
});

describe('RichTextEditor', () => {
  it('has the design system toolbar, in its order', async () => {
    await show(null);
    const names = Array.from(
      screen.getByRole('toolbar').querySelectorAll('button'),
    ).map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual([
      'Gras',
      'Italique',
      'Barré',
      'Titre',
      'Liste à puces',
      'Liste numérotée',
      'Citation',
      'Code',
      'Lien',
    ]);
  });

  it('shows the document and gives it back', async () => {
    const editor = await show(BOLD);
    const box = screen.getByRole('textbox', { name: 'Description' });
    expect(box.querySelector('strong')?.textContent).toBe('Gras');
    expect(editor.getDoc()).toEqual(BOLD);
  });

  it('gives null for an empty text', async () => {
    const editor = await show(null);
    expect(editor.getDoc()).toBeNull();
  });

  it('has no underline (Ctrl + U), which the API refuses', async () => {
    const editor = await show(richDoc('a'));
    const box = screen.getByRole('textbox', { name: 'Description' });
    fireEvent.keyDown(box, { key: 'a', ctrlKey: true });
    fireEvent.keyDown(box, { key: 'u', ctrlKey: true });
    expect(JSON.stringify(editor.getDoc())).not.toContain('underline');
    fireEvent.keyDown(box, { key: 'b', ctrlKey: true });
    expect(JSON.stringify(editor.getDoc())).toContain('bold');
  });

  it('presses the tool whose style applies where the cursor is', async () => {
    await show(BOLD);
    expect(tool('Gras').getAttribute('aria-pressed')).toBe('true');
    expect(tool('Italique').getAttribute('aria-pressed')).toBe('false');
  });

  it('turns the line into a bulleted list', async () => {
    const editor = await show(richDoc('a'));
    fireEvent.click(tool('Liste à puces'));
    expect(editor.getDoc()).toEqual({
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [{ type: 'listItem', content: richDoc('a').content }],
        },
      ],
    });
  });

  it('adds a link, with https:// when none is typed', async () => {
    await show(richDoc('a'));
    fireEvent.click(tool('Lien'));
    const url = await screen.findByRole('textbox', { name: 'Adresse du lien' });
    fireEvent.change(url, { target: { value: 'kanbase.fr' } });
    fireEvent.keyDown(url, { key: 'Enter' });
    const box = screen.getByRole('textbox', { name: 'Description' });
    await waitFor(() =>
      expect(box.querySelector('a')?.getAttribute('href')).toBe(
        'https://kanbase.fr',
      ),
    );
  });

  it('removes the link when its address is emptied', async () => {
    await show(LINK);
    expect(tool('Lien').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(tool('Lien'));
    const url = await screen.findByRole('textbox', { name: 'Adresse du lien' });
    expect((url as HTMLInputElement).value).toBe('https://x.fr');
    fireEvent.change(url, { target: { value: '' } });
    fireEvent.keyDown(url, { key: 'Enter' });
    const box = screen.getByRole('textbox', { name: 'Description' });
    await waitFor(() => expect(box.querySelector('a')).toBeNull());
    expect(box.textContent).toBe('site');
  });

  it('closes the link box on Escape, and only it', async () => {
    const onKeyDown = vi.fn(() => false);
    renderIntl(
      <>
        <h3 id="title">Description</h3>
        <RichTextEditor
          initialDoc={richDoc('a')}
          labelledBy="title"
          onKeyDown={onKeyDown}
        />
      </>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Lien' }));
    const url = await screen.findByRole('textbox', { name: 'Adresse du lien' });
    fireEvent.keyDown(url, { key: 'Escape' });
    await waitFor(() =>
      expect(
        screen.queryByRole('textbox', { name: 'Adresse du lien' }),
      ).toBeNull(),
    );
    expect(onKeyDown).not.toHaveBeenCalled();
  });

  it('writes only what the API accepts, whatever the tools used', async () => {
    const editor = await show({
      type: 'doc',
      content: [
        ...richDoc('a').content!,
        { type: 'codeBlock', content: [{ type: 'text', text: 'npm i' }] },
        { type: 'horizontalRule' },
        {
          type: 'orderedList',
          content: [{ type: 'listItem', content: richDoc('un').content }],
        },
      ],
    });
    const box = screen.getByRole('textbox', { name: 'Description' });
    fireEvent.keyDown(box, { key: 'a', ctrlKey: true });
    for (const name of ['Gras', 'Italique', 'Barré']) {
      fireEvent.click(tool(name));
    }
    // Tiptap gives the focus back to the text a frame later: before that,
    // it would land outside the link box, which would close.
    await waitFor(() => expect(document.activeElement).toBe(box));
    fireEvent.click(tool('Lien'));
    const url = await screen.findByRole('textbox', { name: 'Adresse du lien' });
    fireEvent.change(url, { target: { value: 'kanbase.fr' } });
    fireEvent.keyDown(url, { key: 'Enter' });
    await waitFor(() => expect(box.querySelector('a')).not.toBeNull());
    for (const name of ['Titre', 'Citation', 'Liste à puces']) {
      fireEvent.click(tool(name));
    }
    expect(richTextProblem(editor.getDoc())).toBeNull();
    // Code takes the other marks off.
    fireEvent.click(tool('Code'));
    expect(JSON.stringify(editor.getDoc())).toContain('"code"');
    expect(richTextProblem(editor.getDoc())).toBeNull();
  });
});
