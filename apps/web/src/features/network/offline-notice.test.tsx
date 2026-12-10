import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderIntl } from '../../test/intl';
import { OfflineNotice } from './offline-notice';

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('OfflineNotice', () => {
  it('says nothing while online', () => {
    renderIntl(<OfflineNotice />);
    expect(screen.queryByText(/hors ligne/i)).toBeNull();
  });

  it('says so while the browser is offline, until it is back', async () => {
    renderIntl(<OfflineNotice />);
    act(() => onlineManager.setOnline(false));
    expect(
      await screen.findByText(
        'Vous êtes hors ligne : vos modifications ne seront pas enregistrées.',
      ),
    ).toBeTruthy();

    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(screen.queryByText(/hors ligne/i)).toBeNull());
  });

  it('says the connection is back, for a few seconds', async () => {
    renderIntl(<OfflineNotice />);
    act(() => onlineManager.setOnline(false));
    await screen.findByText(/hors ligne/);
    act(() => onlineManager.setOnline(true));
    expect(await screen.findByText('Connexion rétablie.')).toBeTruthy();
  });

  it('shows at the top of the page, apart from the failures', async () => {
    renderIntl(<OfflineNotice />);
    act(() => onlineManager.setOnline(false));
    const notice = await screen.findByText(/hors ligne/);
    expect(
      notice.closest('[data-y-position]')?.getAttribute('data-y-position'),
    ).toBe('top');
  });

  it('speaks English too', async () => {
    renderIntl(<OfflineNotice />, 'en');
    act(() => onlineManager.setOnline(false));
    expect(
      await screen.findByText("You're offline: your changes won't be saved."),
    ).toBeTruthy();
  });
});
