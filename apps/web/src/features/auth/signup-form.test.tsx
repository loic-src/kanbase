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
  change('Prénom', ' Camille ');
  change('Nom', 'Martin ');
  change('Email', ' camille@exemple.fr');
  change('Mot de passe', 'motdepasse');
}

const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));

beforeEach(() => {
  api.mockReset();
});

describe('SignUpForm', () => {
  it('checks a field when leaving it', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    fireEvent.blur(screen.getByLabelText('Nom'));
    expect(screen.getByText('Indiquez votre nom.')).toBeTruthy();
    expect(screen.queryByText('Indiquez votre prénom.')).toBeNull();
  });

  it('says how many characters the password lacks', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    change('Mot de passe', 'court');
    fireEvent.blur(screen.getByLabelText('Mot de passe'));
    expect(
      screen.getByText('8 caractères minimum : il en manque 3.'),
    ).toBeTruthy();
  });

  it('hints the password rule before any error', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    expect(screen.getByText('8 caractères minimum')).toBeTruthy();
  });

  it('focuses the first invalid field on submit', () => {
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    change('Prénom', 'Camille');
    submit();
    expect(document.activeElement).toBe(screen.getByLabelText('Nom'));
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
        email: 'camille@exemple.fr',
        password: 'motdepasse',
      },
    });
  });

  it('says the email is taken, with a link to sign in', async () => {
    api.mockRejectedValue(new ApiError(409, { message: 'Conflict' }));
    renderIntl(<SignUpForm onSuccess={vi.fn()} />);
    fillAll();
    submit();

    expect(
      await screen.findByText('Un compte existe déjà avec cet email.', {
        exact: false,
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe(
      'true',
    );
    const link = screen.getByRole('link', { name: 'Se connecter' });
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

    expect(await screen.findByText("Cet email n'est pas valide.")).toBeTruthy();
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
      (await screen.findByRole('button', { name: 'Création…' })).getAttribute(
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
      'Le compte n’a pas pu être créé.',
    );
    expect(container.querySelector('form [role="alert"]')).toBeNull();
    expect((screen.getByLabelText('Prénom') as HTMLInputElement).value).toBe(
      ' Camille ',
    );
  });

  it('retries from the toast with the same fields', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValueOnce({});
    const onSuccess = vi.fn();
    renderIntl(<SignUpForm onSuccess={onSuccess} />);
    fillAll();
    submit();
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(api.mock.calls[1]).toEqual(api.mock.calls[0]);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
