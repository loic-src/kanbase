import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../../test/intl';
import { RichTextEditor, type RichTextHandle } from './rich-text-editor';

let handle: RichTextHandle | null;

async function show(initialMarkdown: string) {
  renderIntl(
    <>
      <h3 id="title">Description</h3>
      <RichTextEditor
        initialMarkdown={initialMarkdown}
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
    await show('');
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

  it('shows the Markdown as text and gives it back', async () => {
    const editor = await show('**Gras** x');
    const box = screen.getByRole('textbox', { name: 'Description' });
    expect(box.querySelector('strong')?.textContent).toBe('Gras');
    expect(editor.getMarkdown()).toBe('**Gras** x');
  });

  it('presses the tool whose style applies where the cursor is', async () => {
    await show('**Gras** x');
    expect(tool('Gras').getAttribute('aria-pressed')).toBe('true');
    expect(tool('Italique').getAttribute('aria-pressed')).toBe('false');
  });

  it('turns the line into a bulleted list', async () => {
    const editor = await show('a');
    fireEvent.click(tool('Liste à puces'));
    expect(editor.getMarkdown()).toBe('- a');
  });

  it('adds a link, with https:// when none is typed', async () => {
    await show('a');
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
    await show('[site](https://x.fr)');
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
          initialMarkdown="a"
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
});
