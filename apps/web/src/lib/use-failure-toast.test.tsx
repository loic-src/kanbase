import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../test/intl';
import { useFailureToast } from './use-failure-toast';

function Probe({ retry }: { retry: () => void }) {
  const { fail, clear } = useFailureToast();
  return (
    <>
      <button onClick={() => fail('listAdd', retry)}>fail</button>
      <button onClick={() => clear('listAdd')}>clear</button>
    </>
  );
}

function setup(locale: 'fr' | 'en' = 'fr') {
  const retry = vi.fn();
  renderIntl(<Probe retry={retry} />, locale);
  return { retry };
}

const failNow = () =>
  fireEvent.click(screen.getByRole('button', { name: 'fail' }));

describe('useFailureToast', () => {
  it('says which action failed', async () => {
    setup();
    failNow();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'La liste n’a pas pu être ajoutée.',
    );
  });

  it('retries once, and the toast goes', async () => {
    const { retry } = setup();
    failNow();
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    expect(retry).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('shows one toast per action, however often it fails', async () => {
    setup();
    failNow();
    await screen.findByRole('alert');
    failNow();
    failNow();
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1));
  });

  it('is cleared once the action succeeds', async () => {
    setup();
    failNow();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'clear' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('closes', async () => {
    setup();
    failNow();
    fireEvent.click(await screen.findByRole('button', { name: 'Fermer' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('speaks English too', async () => {
    setup('en');
    failNow();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The list couldn’t be added.',
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});

describe('useFailureToast across renders', () => {
  it('keeps the same functions', () => {
    const seen: unknown[] = [];
    function Spy({ n }: { n: number }) {
      const { fail, clear } = useFailureToast();
      seen.push(fail, clear);
      return <span>{n}</span>;
    }
    const { rerender } = renderIntl(<Spy n={1} />);
    rerender(<Spy n={2} />);
    expect(seen[2]).toBe(seen[0]);
    expect(seen[3]).toBe(seen[1]);
  });
});
