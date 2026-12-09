import type { Board } from '@kanbase/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { BoardDescription } from './board-description';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const board = (description: string | null): Board => ({
  id: 'b1',
  title: 'Site',
  description,
  createdAt: '2026-12-01T10:00:00.000Z',
});

const textarea = () =>
  screen.getByRole('textbox', {
    name: 'Description du tableau',
  }) as HTMLTextAreaElement;

function edit(description: string | null = 'Ancien texte') {
  renderIntl(<BoardDescription board={board(description)} />);
  fireEvent.click(
    screen.getByRole('button', {
      name: description ?? 'Ajouter une description',
    }),
  );
  return textarea();
}

const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => {
  api.mockReset();
});

describe('BoardDescription', () => {
  it('turns into a focused field holding the description', () => {
    const field = edit();
    expect(field.value).toBe('Ancien texte');
    expect(document.activeElement).toBe(field);
  });

  it('saves the trimmed text on Enter, then shows the text again', async () => {
    api.mockResolvedValue(board('Nouveau'));
    const field = edit();
    fireEvent.change(field, { target: { value: '  Nouveau ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    expect(api).toHaveBeenCalledWith('/boards/b1', {
      method: 'PATCH',
      body: { description: 'Nouveau' },
    });
    expect(document.activeElement?.tagName).toBe('BUTTON');
  });

  it('erases the description when emptied, on blur', async () => {
    api.mockResolvedValue(board(null));
    const field = edit();
    fireEvent.change(field, { target: { value: '   ' } });
    fireEvent.blur(field);
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    expect(api).toHaveBeenCalledWith('/boards/b1', {
      method: 'PATCH',
      body: { description: null },
    });
  });

  it('sends nothing when the text did not change', () => {
    const field = edit();
    fireEvent.change(field, { target: { value: 'Ancien texte ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(api).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('drops the change on Escape', () => {
    const field = edit();
    fireEvent.change(field, { target: { value: 'Brouillon' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Ancien texte' })).toBeTruthy();
  });

  it('saves once when the field loses the focus during the request', async () => {
    api.mockReturnValue(new Promise(() => {}));
    const field = edit();
    fireEvent.change(field, { target: { value: 'Nouveau' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.blur(field);
    await waitFor(() => expect(patches()).toHaveLength(1));
    fireEvent.blur(field);
    await act(() => Promise.resolve());
    expect(patches()).toHaveLength(1);
    expect(field.readOnly).toBe(true);
  });

  it('refuses more than 280 characters', () => {
    const field = edit();
    fireEvent.change(field, { target: { value: 'a'.repeat(281) } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(api).not.toHaveBeenCalled();
    const hint = screen.getByText(/281 \/ 280/);
    expect(hint.className).toContain('text-danger');
  });

  it('stays open and tells why when the save fails', async () => {
    api.mockRejectedValue(new ApiError(500, undefined));
    const field = edit();
    fireEvent.change(field, { target: { value: 'Nouveau' } });
    await act(async () => {
      fireEvent.keyDown(field, { key: 'Enter' });
    });
    expect(
      await screen.findByText(
        'Kanbase ne répond pas pour le moment. Réessayez dans quelques instants.',
      ),
    ).toBeTruthy();
    expect(textarea().value).toBe('Nouveau');
    expect(textarea().readOnly).toBe(false);
  });

  it('offers to add a description when there is none', () => {
    const field = edit(null);
    expect(field.value).toBe('');
  });

  it('shows the hint with the count', () => {
    edit();
    expect(
      screen.getByText(
        'Entrée ou clic ailleurs pour enregistrer, Échap pour annuler · 12 / 280',
      ),
    ).toBeTruthy();
  });
});
