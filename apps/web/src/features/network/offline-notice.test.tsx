import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connection } from '../../lib/connection';
import { renderIntl } from '../../test/intl';
import { OfflineNotice } from './offline-notice';

const LOST = "Connection lost: your changes won't be saved.";

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  act(() => {
    onlineManager.setOnline(true);
    connection.set(true);
  });
  vi.useRealTimers();
});

describe('OfflineNotice', () => {
  it('says nothing while Kanbase answers', () => {
    renderIntl(<OfflineNotice />);
    expect(screen.queryByText(LOST)).toBeNull();
  });

  it('says the connection is lost while the browser is offline, until it is back', async () => {
    renderIntl(<OfflineNotice />);
    act(() => onlineManager.setOnline(false));
    expect(await screen.findByText(LOST)).toBeTruthy();

    act(() => onlineManager.setOnline(true));
    expect(await screen.findByText('Back online.')).toBeTruthy();
    expect(screen.queryByText(LOST)).toBeNull();
  });

  it('says so too when Kanbase stops answering, the browser still online', async () => {
    renderIntl(<OfflineNotice />);
    act(() => connection.set(false));
    expect(await screen.findByText(LOST)).toBeTruthy();
  });

  it('checks every 5 s whether Kanbase answers again, then says it is back', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    renderIntl(<OfflineNotice />);
    act(() => connection.set(false));
    await screen.findByText(LOST);
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.anything());
    expect(screen.getByText(LOST)).toBeTruthy();

    fetchMock.mockResolvedValue(new Response('{"status":"ok"}'));
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(await screen.findByText('Back online.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not check while the browser itself is offline', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    renderIntl(<OfflineNotice />);
    act(() => {
      connection.set(false);
      onlineManager.setOnline(false);
    });
    await screen.findByText(LOST);
    await act(async () => {
      vi.advanceTimersByTime(15000);
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('speaks French too', async () => {
    renderIntl(<OfflineNotice />, 'fr');
    act(() => onlineManager.setOnline(false));
    expect(
      await screen.findByText(
        'Connexion perdue : vos modifications ne seront pas enregistrées.',
      ),
    ).toBeTruthy();
  });

  it('stops checking once gone from the page', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const { unmount } = renderIntl(<OfflineNotice />);
    act(() => connection.set(false));
    unmount();
    await act(async () => {
      vi.advanceTimersByTime(15000);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText(LOST)).toBeNull());
  });
});
