import { describe, expect, it } from 'vitest';
import { validateLogin, validateSignUp } from './validation';

const valid = {
  firstName: 'Camille',
  lastName: 'Martin',
  email: 'camille@example.com',
  password: 'correct-horse',
};

describe('validateSignUp', () => {
  it('accepts a complete form', () => {
    expect(validateSignUp(valid)).toEqual({});
  });

  it('requires names, spaces alone do not count', () => {
    expect(
      validateSignUp({ ...valid, firstName: '   ', lastName: '' }),
    ).toEqual({
      firstName: { key: 'firstNameRequired' },
      lastName: { key: 'lastNameRequired' },
    });
  });

  it('allows names up to 50 characters, after trimming', () => {
    expect(
      validateSignUp({ ...valid, lastName: ` ${'a'.repeat(50)} ` }),
    ).toEqual({});
    expect(validateSignUp({ ...valid, lastName: 'a'.repeat(51) })).toEqual({
      lastName: { key: 'tooLong', values: { max: 50 } },
    });
  });

  it('requires a valid email, trimmed', () => {
    expect(validateSignUp({ ...valid, email: ' ' })).toEqual({
      email: { key: 'emailRequired' },
    });
    expect(validateSignUp({ ...valid, email: 'camille@example' })).toEqual({
      email: { key: 'emailInvalid' },
    });
    expect(
      validateSignUp({ ...valid, email: '  camille@example.com ' }),
    ).toEqual({});
  });

  it('refuses a one-letter top-level domain, as the API does', () => {
    expect(validateSignUp({ ...valid, email: 'jean@example.c' })).toEqual({
      email: { key: 'emailInvalid' },
    });
  });

  it('says how many characters the password lacks', () => {
    expect(validateSignUp({ ...valid, password: 'short' })).toEqual({
      password: { key: 'passwordTooShort', values: { missing: 3 } },
    });
    expect(validateSignUp({ ...valid, password: '' })).toEqual({
      password: { key: 'passwordRequired' },
    });
  });

  it('refuses a password over 128 characters', () => {
    expect(validateSignUp({ ...valid, password: 'a'.repeat(128) })).toEqual({});
    expect(validateSignUp({ ...valid, password: 'a'.repeat(129) })).toEqual({
      password: { key: 'tooLong', values: { max: 128 } },
    });
  });

  it('never trims the password', () => {
    expect(validateSignUp({ ...valid, password: '  abcd  ' })).toEqual({});
  });
});

describe('validateLogin', () => {
  it('only checks the password is filled, revealing no rule', () => {
    expect(validateLogin({ email: valid.email, password: '' })).toEqual({
      password: { key: 'passwordRequired' },
    });
    expect(validateLogin({ email: valid.email, password: 'x' })).toEqual({});
  });

  it('checks the email', () => {
    expect(validateLogin({ email: '', password: 'x' })).toEqual({
      email: { key: 'emailRequired' },
    });
    expect(validateLogin({ email: 'camille', password: 'x' })).toEqual({
      email: { key: 'emailInvalid' },
    });
  });
});
