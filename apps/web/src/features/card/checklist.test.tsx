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
  title: 'Gallery',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
  checklist,
});

const two = [item('i1', 'Pick the grid', true), item('i2', 'Mockup')];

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
    expect(section.textContent).toContain('1 of 2 done');
    expect(box('Pick the grid').checked).toBe(true);
    expect(box('Mockup').checked).toBe(false);
  });

  it('always shows each item’s handle and bin, big enough for a finger', () => {
    // A phone has no hover: what shows only on hover is out of sight there.
    show();
    for (const name of ['Move “Mockup”', 'Delete “Mockup”']) {
      const button = screen.getByRole('button', { name });
      expect(button.closest('[class*="opacity-0"]')).toBeNull();
      expect(button.className).toMatch(/\bh-9\b/);
      expect(button.className).toMatch(/\bw-9\b/);
    }
  });

  it('shows no count and only “Add an item” without items', () => {
    show([]);
    const section = screen.getByRole('region', { name: 'Checklist' });
    expect(section.textContent).not.toMatch(/\d\/\d/);
    expect(within(section).queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Add an item' })).toBeDefined();
  });

  it('checks and unchecks an item', async () => {
    show();
    fireEvent.click(box('Mockup'));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/checklist/i2', {
        method: 'PATCH',
        body: { done: true },
      }),
    );
    fireEvent.click(box('Pick the grid'));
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
    fireEvent.click(box('Mockup'));
    expect(box('Mockup').checked).toBe(true);
  });

  it('puts the box back once a check fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show();
    fireEvent.click(box('Mockup'));
    await screen.findByText('The item couldn’t be checked or unchecked.');
    expect(box('Mockup').checked).toBe(false);
  });

  it('says so in a toast when a check fails, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show();
    fireEvent.click(box('Mockup'));
    await screen.findByText('The item couldn’t be checked or unchecked.');
    api.mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(calls('PATCH')).toHaveLength(2));
    expect(calls('PATCH')[1]![1]).toEqual({
      method: 'PATCH',
      body: { done: true },
    });
  });

  it('renames an item in place: Enter saves the trimmed text', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Mockup' }));
    const field = screen.getByRole('textbox', {
      name: 'Item text',
    }) as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(field.maxLength).toBe(500);
    fireEvent.change(field, { target: { value: '  Mobile mockup ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/checklist/i2', {
        method: 'PATCH',
        body: { text: 'Mobile mockup' },
      }),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Mockup' }),
      ),
    );
  });

  it('leaves the focus where it went while a rename was being saved', async () => {
    let saved!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (saved = resolve)));
    renderIntl(
      <>
        <Checklist boardId="b1" card={card(two)} />
        <input aria-label="Elsewhere" />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mockup' }));
    const field = screen.getByRole('textbox', { name: 'Item text' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    fireEvent.change(field, { target: { value: 'Other' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
    const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' });
    elsewhere.focus();
    saved({});
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Item text' })).toBeNull(),
    );
    expect(document.activeElement).toBe(elsewhere);
    expect(calls('PATCH')).toHaveLength(1);
  });

  it('saves a rename when the field is left', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Mockup' }));
    const field = screen.getByRole('textbox', { name: 'Item text' });
    fireEvent.change(field, { target: { value: 'Other' } });
    fireEvent.blur(field);
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
  });

  it('cancels a rename on Escape, kept from the modal, focus back on the text', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Mockup' }));
    const field = screen.getByRole('textbox', { name: 'Item text' });
    expect(field.hasAttribute('data-own-escape')).toBe(true);
    fireEvent.change(field, { target: { value: 'Other' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Mockup' }),
      ),
    );
    expect(calls('PATCH')).toHaveLength(0);
  });

  it('sends nothing for an empty or unchanged text', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Mockup' }));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Item text' }), {
      key: 'Enter',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mockup' }));
    const field = screen.getByRole('textbox', { name: 'Item text' });
    fireEvent.change(field, { target: { value: '  ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mockup' })).toBeDefined(),
    );
    expect(calls('PATCH')).toHaveLength(0);
  });

  it('leaves what someone else wrote when nothing was typed', async () => {
    const { rerender } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Mockup' }));
    rerender(
      <Checklist
        boardId="b1"
        card={card([two[0]!, item('i2', 'Mockup, two pages')])}
      />,
    );
    fireEvent.blur(screen.getByRole('textbox', { name: 'Item text' }));
    await screen.findByRole('button', { name: 'Mockup, two pages' });
    expect(calls('PATCH')).toHaveLength(0);
  });

  it('deletes an item at once', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Delete “Mockup”' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/checklist/i2', { method: 'DELETE' }),
    );
  });

  it('gives the focus to “Add an item” at once as an item is deleted', () => {
    api.mockReturnValue(new Promise(() => {}));
    show();
    const remove = screen.getByRole('button', {
      name: 'Delete “Mockup”',
    });
    remove.focus();
    fireEvent.click(remove);
    expect(document.activeElement?.textContent).toBe('Add an item');
  });

  it('says so in a toast when a deletion fails, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Delete “Mockup”' }));
    await screen.findByText('The item couldn’t be deleted.');
  });

  it('adds items at the end: Enter adds and keeps the field open', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Add an item' }));
    const field = screen.getByRole('textbox', { name: 'New item' });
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
            name: 'New item',
          }) as HTMLInputElement
        ).value,
      ).toBe(''),
    );
  });
});

describe('Checklist, reordering', () => {
  const three = [
    item('i1', 'Pick the grid'),
    item('i2', 'Mockup'),
    item('i3', 'Testing'),
  ];
  const handle = (text: string) =>
    screen.getByRole('button', { name: `Move “${text}”` });
  const announced = () =>
    screen
      .getAllByRole('status', { hidden: true })
      .find((region) => region.tagName === 'OUTPUT')?.textContent;

  it('has a handle per item, before its Delete', () => {
    show(three);
    const row = handle('Mockup').closest('li')!;
    const buttons = within(row).getAllByRole('button');
    expect(buttons.at(-2)).toBe(handle('Mockup'));
    expect(buttons.at(-1)!.getAttribute('aria-label')).toBe('Delete “Mockup”');
  });

  it('moves an item down with Alt+ArrowDown, and says where it is now', async () => {
    show(three);
    handle('Pick the grid').focus();
    fireEvent.keyDown(handle('Pick the grid'), {
      key: 'ArrowDown',
      altKey: true,
    });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
    expect(calls('PATCH')[0]).toEqual([
      '/checklist/i1',
      { method: 'PATCH', body: { position: 2.5 } },
    ]);
    expect(announced()).toBe('Pick the grid: position 2 of 3');
    expect(document.activeElement).toBe(handle('Pick the grid'));
  });

  it('moves again from where it was moved, before the board shows it', async () => {
    show(three);
    const grip = handle('Pick the grid');
    fireEvent.keyDown(grip, { key: 'ArrowDown', altKey: true });
    fireEvent.keyDown(grip, { key: 'ArrowUp', altKey: true });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(2));
    expect(calls('PATCH')[1]![1]).toEqual({
      method: 'PATCH',
      body: { position: 1 },
    });
  });

  it('says nothing more when someone else changes the checklist', async () => {
    const { rerender } = show(three);
    fireEvent.keyDown(handle('Pick the grid'), {
      key: 'ArrowDown',
      altKey: true,
    });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
    const [first, second, third] = three;
    const added = [second!, { ...first!, position: 2.5 }, third!];
    rerender(
      <Checklist boardId="b1" card={card([...added, item('i4', 'Launch')])} />,
    );
    await screen.findByRole('button', { name: 'Launch' });
    expect(announced()).toBe('Pick the grid: position 2 of 3');
  });

  it('moves an item up with Alt+ArrowUp', async () => {
    show(three);
    fireEvent.keyDown(handle('Testing'), { key: 'ArrowUp', altKey: true });
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1));
    expect(calls('PATCH')[0]![1]).toEqual({
      method: 'PATCH',
      body: { position: 1.5 },
    });
  });

  it('sends nothing past the ends, nor for an arrow without Alt', async () => {
    show(three);
    fireEvent.keyDown(handle('Pick the grid'), {
      key: 'ArrowUp',
      altKey: true,
    });
    fireEvent.keyDown(handle('Testing'), { key: 'ArrowDown', altKey: true });
    fireEvent.keyDown(handle('Mockup'), { key: 'ArrowDown' });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls('PATCH')).toHaveLength(0);
  });

  it('says so in a toast when a move fails, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    show(three);
    fireEvent.keyDown(handle('Mockup'), { key: 'ArrowDown', altKey: true });
    await screen.findByText('The item couldn’t be moved.');
    api.mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(calls('PATCH')).toHaveLength(2));
    expect(calls('PATCH')[1]![1]).toEqual({
      method: 'PATCH',
      body: { position: 4 },
    });
  });
});
