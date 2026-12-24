import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../test/intl';
import { useNotice } from './use-notice';

function Probe() {
  const notice = useNotice();
  return (
    <button onClick={() => notice('This card no longer exists.')}>
      notice
    </button>
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe('useNotice', () => {
  it('says what happened in a status toast', async () => {
    renderIntl(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'notice' }));
    expect((await screen.findByRole('status')).textContent).toBe(
      'This card no longer exists.',
    );
  });

  it('goes after 4 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderIntl(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'notice' }));
    await screen.findByRole('status');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3500);
    });
    expect(screen.queryByRole('status')).not.toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(screen.queryByText('This card no longer exists.')).toBeNull();
  });
});
