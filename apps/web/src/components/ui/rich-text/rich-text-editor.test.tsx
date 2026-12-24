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
        { type: 'text', text: 'Bold', marks: [{ type: 'bold' }] },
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
      'Bold',
      'Italic',
      'Strikethrough',
      'Heading',
      'Bulleted list',
      'Numbered list',
      'Quote',
      'Code',
      'Link',
    ]);
  });

  it('shows the document and gives it back', async () => {
    const editor = await show(BOLD);
    const box = screen.getByRole('textbox', { name: 'Description' });
    expect(box.querySelector('strong')?.textContent).toBe('Bold');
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
    expect(tool('Bold').getAttribute('aria-pressed')).toBe('true');
    expect(tool('Italic').getAttribute('aria-pressed')).toBe('false');
  });

  it('turns the line into a bulleted list', async () => {
    const editor = await show(richDoc('a'));
    fireEvent.click(tool('Bulleted list'));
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
    fireEvent.click(tool('Link'));
    const url = await screen.findByRole('textbox', { name: 'Link address' });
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
    expect(tool('Link').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(tool('Link'));
    const url = await screen.findByRole('textbox', { name: 'Link address' });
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
    fireEvent.click(await screen.findByRole('button', { name: 'Link' }));
    const url = await screen.findByRole('textbox', { name: 'Link address' });
    fireEvent.keyDown(url, { key: 'Escape' });
    await waitFor(() =>
      expect(
        screen.queryByRole('textbox', { name: 'Link address' }),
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
          content: [{ type: 'listItem', content: richDoc('one').content }],
        },
      ],
    });
    const box = screen.getByRole('textbox', { name: 'Description' });
    fireEvent.keyDown(box, { key: 'a', ctrlKey: true });
    for (const name of ['Bold', 'Italic', 'Strikethrough']) {
      fireEvent.click(tool(name));
    }
    // Tiptap gives the focus back to the text a frame later: before that,
    // it would land outside the link box, which would close.
    await waitFor(() => expect(document.activeElement).toBe(box));
    fireEvent.click(tool('Link'));
    const url = await screen.findByRole('textbox', { name: 'Link address' });
    fireEvent.change(url, { target: { value: 'kanbase.fr' } });
    fireEvent.keyDown(url, { key: 'Enter' });
    await waitFor(() => expect(box.querySelector('a')).not.toBeNull());
    for (const name of ['Heading', 'Quote', 'Bulleted list']) {
      fireEvent.click(tool(name));
    }
    expect(richTextProblem(editor.getDoc())).toBeNull();
    // Code takes the other marks off.
    fireEvent.click(tool('Code'));
    expect(JSON.stringify(editor.getDoc())).toContain('"code"');
    expect(richTextProblem(editor.getDoc())).toBeNull();
  });
});
