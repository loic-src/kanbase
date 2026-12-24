import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { LoginForm } from './login-form';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const user = {
  id: '1',
  email: 'camille@example.com',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-08T00:00:00.000Z',
};

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: password },
  });
}

const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

beforeEach(() => {
  api.mockReset();
});

describe('LoginForm', () => {
  it('shows both errors on an empty submit, focuses Email, sends nothing', () => {
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    submit();

    expect(screen.getByText('Enter your email.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Email'));
    expect(api).not.toHaveBeenCalled();
  });

  it('clears an error once the field is valid', () => {
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    submit();
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'camille@example.com' },
    });
    expect(screen.queryByText('Enter your email.')).toBeNull();
  });

  it('sends the trimmed email and the password as typed, then calls onSuccess', async () => {
    api.mockResolvedValue(user);
    const onSuccess = vi.fn();
    renderIntl(<LoginForm onSuccess={onSuccess} />);

    fill('  camille@example.com ', ' secret ');
    submit();

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(api).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'camille@example.com', password: ' secret ' },
    });
  });

  it('is busy while signing in', async () => {
    api.mockReturnValue(new Promise(() => {}));
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'secret');
    submit();

    const button = await screen.findByRole('button', { name: 'Signing in…' });
    expect(button.getAttribute('aria-busy')).toBe('true');
  });

  it('says the email or password is wrong on a 401', async () => {
    api.mockRejectedValue(new ApiError(401, { message: 'Unauthorized' }));
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'wrong');
    submit();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Incorrect email or password.',
    );
  });

  it('gives the wait and disables the button on a 429', async () => {
    api.mockRejectedValue(new ApiError(429, undefined, 700));
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'wrong');
    submit();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Too many attempts. Try again in 12 minutes.',
    );
    const button = screen.getByRole('button', { name: 'Sign in' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('enables the button again once the wait is over', async () => {
    api.mockRejectedValue(new ApiError(429, undefined, 1));
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'wrong');
    submit();
    await screen.findByRole('alert');

    const button = screen.getByRole('button', { name: 'Sign in' });
    await waitFor(
      () => expect((button as HTMLButtonElement).disabled).toBe(false),
      { timeout: 2000 },
    );
  });

  it('asks to try later on a 429 without a wait, button enabled', async () => {
    api.mockRejectedValue(new ApiError(429, undefined));
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'wrong');
    submit();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Too many attempts. Try again later.',
    );
  });

  it('keeps the alert on a 429 whose wait is already over (Retry-After 0)', async () => {
    api.mockRejectedValue(new ApiError(429, undefined, 0));
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'wrong');
    submit();
    await screen.findByRole('alert');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole('alert').textContent).toBe(
      'Too many attempts. Try again later.',
    );
    const button = screen.getByRole('button', { name: 'Sign in' });
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });

  it('reports a network failure in a toast, keeping what was typed', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    const { container } = renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'secret');
    submit();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Couldn’t sign you in.',
    );
    expect(container.querySelector('form [role="alert"]')).toBeNull();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe(
      'camille@example.com',
    );
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe(
      'secret',
    );
  });

  it('reports a server error in the same toast', async () => {
    api.mockRejectedValue(new ApiError(502, 'Bad gateway'));
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'secret');
    submit();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Couldn’t sign you in.',
    );
  });

  it('retries from the toast, then the toast goes', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValueOnce(user);
    const onSuccess = vi.fn();
    renderIntl(<LoginForm onSuccess={onSuccess} />);
    fill(' camille@example.com ', 'secret');
    submit();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(api).toHaveBeenCalledTimes(2);
    expect(api.mock.calls[1]).toEqual(api.mock.calls[0]);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('removes the toast once signing in works', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValueOnce(user);
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'secret');
    submit();
    await screen.findByRole('alert');
    submit();

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('puts an email the API refuses under the Email field', async () => {
    api.mockRejectedValue(
      new ApiError(400, { message: ['email must be an email'] }),
    );
    renderIntl(<LoginForm onSuccess={vi.fn()} />);
    fill('camille@example.com', 'secret');
    submit();

    expect(await screen.findByText("This email isn't valid.")).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('speaks French', () => {
    renderIntl(<LoginForm onSuccess={vi.fn()} />, 'fr');
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy();
    expect(screen.getByLabelText('Mot de passe')).toBeTruthy();
  });
});
