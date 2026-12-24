import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { SignUpForm } from './signup-form';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillAll() {
  change('First name', ' Camille ');
  change('Last name', 'Martin ');
  change('Email', ' camille@example.com');
  change('Password', 'correct-horse');
}

const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));

beforeEach(() => {
  api.mockReset();
});

describe('SignUpForm', () => {
  it('checks a field when leaving it', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    fireEvent.blur(screen.getByLabelText('Last name'));
    expect(screen.getByText('Enter your last name.')).toBeTruthy();
    expect(screen.queryByText('Enter your first name.')).toBeNull();
  });

  it('says how many characters the password lacks', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    change('Password', 'short');
    fireEvent.blur(screen.getByLabelText('Password'));
    expect(
      screen.getByText('8 characters minimum: 3 more needed.'),
    ).toBeTruthy();
  });

  it('hints the password rule before any error', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    expect(screen.getByText('8 characters minimum')).toBeTruthy();
  });

  it('focuses the first invalid field on submit', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    change('First name', 'Camille');
    submit();
    expect(document.activeElement).toBe(screen.getByLabelText('Last name'));
    expect(api).not.toHaveBeenCalled();
  });

  it('sends the four fields trimmed, then calls onSuccess', async () => {
    api.mockResolvedValue({});
    const onSuccess = vi.fn();
    renderIntl(<SignUpForm onSuccess={onSuccess} />);
    fillAll();
    submit();

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(api).toHaveBeenCalledWith('/auth/register', {
      method: 'POST',
      body: {
        firstName: 'Camille',
        lastName: 'Martin',
        email: 'camille@example.com',
        password: 'correct-horse',
      },
    });
  });

  it('says the email is taken, with a link to sign in', async () => {
    api.mockRejectedValue(new ApiError(409, { message: 'Conflict' }));
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    fillAll();
    submit();

    expect(
      await screen.findByText('An account already exists with this email.', {
        exact: false,
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe(
      'true',
    );
    const link = screen.getByRole('link', { name: 'Sign in' });
    // The footer has the same link; the one under Email comes first.
    expect(link.getAttribute('href')).toBe('/login');
  });

  it('puts an email the API refuses under the Email field', async () => {
    api.mockRejectedValue(
      new ApiError(400, { message: ['email must be an email'] }),
    );
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    fillAll();
    submit();

    expect(await screen.findByText("This email isn't valid.")).toBeTruthy();
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is busy while creating the account', async () => {
    api.mockReturnValue(new Promise(() => {}));
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    fillAll();
    submit();
    expect(
      (await screen.findByRole('button', { name: 'Creating…' })).getAttribute(
        'aria-busy',
      ),
    ).toBe('true');
  });

  it('reports a server error in a toast, keeping what was typed', async () => {
    api.mockRejectedValue(new ApiError(500, undefined));
    const { container } = renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    fillAll();
    submit();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Couldn’t create your account.',
    );
    expect(container.querySelector('form [role="alert"]')).toBeNull();
    expect(
      (screen.getByLabelText('First name') as HTMLInputElement).value,
    ).toBe(' Camille ');
  });

  it('retries from the toast with the same fields', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValueOnce({});
    const onSuccess = vi.fn();
    renderIntl(<SignUpForm onSuccess={onSuccess} />);
    fillAll();
    submit();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(api.mock.calls[1]).toEqual(api.mock.calls[0]);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
