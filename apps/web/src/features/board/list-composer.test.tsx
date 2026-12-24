import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ListComposer } from './list-composer';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

function setup() {
  const onClose = vi.fn();
  renderIntl(<ListComposer boardId="b1" onClose={onClose} />);
  return { onClose };
}

const field = () =>
  screen.getByRole('textbox', { name: 'List name' }) as HTMLInputElement;
const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });
const enter = () => fireEvent.keyDown(field(), { key: 'Enter' });

beforeEach(() => {
  api.mockReset();
});

describe('ListComposer', () => {
  it('opens focused, 100 characters at most, button disabled while empty', () => {
    setup();
    expect(document.activeElement).toBe(field());
    expect(field().maxLength).toBe(100);
    type('  ');
    expect(
      (
        screen.getByRole('button', {
          name: 'Add list',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('adds the trimmed name on Enter, then empties and stays open', async () => {
    api.mockResolvedValue({ id: 'l9' });
    const { onClose } = setup();
    type(' Testing ');
    enter();
    await waitFor(() => expect(field().value).toBe(''));
    expect(api).toHaveBeenCalledWith('/lists', {
      method: 'POST',
      body: { boardId: 'b1', title: 'Testing' },
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('is busy while adding, and sends once', async () => {
    let finish!: (value: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();
    type('Testing');
    enter();
    enter();
    expect(screen.getByRole('button', { name: 'Adding…' })).toBeTruthy();
    expect(field().readOnly).toBe(true);
    await act(async () => finish({ id: 'l9' }));
    expect(api.mock.calls.filter(([path]) => path === '/lists')).toHaveLength(
      1,
    );
  });

  it('reports a failure in a toast, keeping the name', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    setup();
    type('Testing');
    enter();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The list couldn’t be added.',
    );
    expect(field().value).toBe('Testing');
  });

  it('closes on Escape', () => {
    const { onClose } = setup();
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
