import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { CardTitleField } from './card-title-field';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const card = {
  id: 'c1',
  listId: 'l1',
  title: 'Send the quote',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
};

function show() {
  ({ rerender } = renderIntl(<CardTitleField boardId="b1" card={card} />));
  return screen.getByRole('textbox', { name: 'Card title' });
}

let rerender: ReturnType<typeof renderIntl>['rerender'];

const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => {
  api.mockReset();
  api.mockResolvedValue({});
});

describe('CardTitleField', () => {
  it('saves the trimmed title on Enter, without a line break', async () => {
    const field = show();
    field.focus();
    fireEvent.change(field, {
      target: { value: '  Follow up with the client ' },
    });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { title: 'Follow up with the client' },
      }),
    );
    expect((field as HTMLTextAreaElement).value).not.toContain('\n');
  });

  it('saves when the field is left', async () => {
    const field = show();
    fireEvent.change(field, { target: { value: 'Follow up with the client' } });
    fireEvent.blur(field);
    await waitFor(() => expect(patches()).toHaveLength(1));
  });

  it('puts the title back on Escape, sending nothing', () => {
    const field = show();
    fireEvent.change(field, { target: { value: 'Something else' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect((field as HTMLTextAreaElement).value).toBe('Send the quote');
    fireEvent.blur(field);
    expect(patches()).toHaveLength(0);
  });

  it.each(['', '   ', 'Send the quote', ' Send the quote '])(
    'sends nothing for %j and shows the title again',
    (value) => {
      const field = show();
      fireEvent.change(field, { target: { value } });
      fireEvent.blur(field);
      expect(patches()).toHaveLength(0);
      expect((field as HTMLTextAreaElement).value).toBe('Send the quote');
    },
  );

  it('leaves the title someone else wrote when the typing was undone', () => {
    const field = show();
    fireEvent.change(field, { target: { value: 'Send the quote!' } });
    rerender(
      <CardTitleField
        boardId="b1"
        card={{ ...card, title: 'Send the invoice' }}
      />,
    );
    fireEvent.change(field, { target: { value: 'Send the quote' } });
    fireEvent.blur(field);
    expect(patches()).toHaveLength(0);
    expect((field as HTMLTextAreaElement).value).toBe('Send the invoice');
  });

  it('takes 200 characters at most', () => {
    expect(show().getAttribute('maxLength')).toBe('200');
  });

  it('is read only while saving', async () => {
    api.mockReturnValue(new Promise(() => {}));
    const field = show();
    fireEvent.change(field, { target: { value: 'Follow up with the client' } });
    fireEvent.blur(field);
    await waitFor(() => expect(field.hasAttribute('readonly')).toBe(true));
  });

  it('keeps what was typed and says so in a toast when the network fails', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    const field = show();
    fireEvent.change(field, { target: { value: 'Follow up with the client' } });
    fireEvent.blur(field);
    await screen.findByText('The card’s title couldn’t be saved.');
    expect((field as HTMLTextAreaElement).value).toBe(
      'Follow up with the client',
    );
    api.mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(patches()).toHaveLength(2));
    expect(patches()[1]![1]).toEqual({
      method: 'PATCH',
      body: { title: 'Follow up with the client' },
    });
  });
});
