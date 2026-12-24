import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FailureToast, InfoToast } from './toast';

function setup() {
  const onRetry = vi.fn();
  const onClose = vi.fn();
  render(
    <FailureToast
      message="The list couldn’t be added."
      retryLabel="Retry"
      closeLabel="Close"
      onRetry={onRetry}
      onClose={onClose}
    />,
  );
  return { onRetry, onClose };
}

describe('FailureToast', () => {
  it('is announced as an alert, with its message', () => {
    setup();
    expect(screen.getByRole('alert').textContent).toContain(
      'The list couldn’t be added.',
    );
  });

  it('retries', () => {
    const { onRetry, onClose } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes', () => {
    const { onRetry, onClose } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });
});

describe('InfoToast', () => {
  it('is announced as a status, with its message and no button', () => {
    render(<InfoToast message="This card no longer exists." />);
    expect(screen.getByRole('status').textContent).toBe(
      'This card no longer exists.',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
