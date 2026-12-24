import { describe, expect, it } from 'vitest';
import { displayName, initials } from './initials';

const user = (
  firstName: string,
  lastName: string,
  email = 'zoe@example.com',
) => ({
  firstName,
  lastName,
  email,
});

describe('initials', () => {
  it('takes the first letter of the first and last names', () => {
    expect(initials(user('Camille', 'Martin'))).toBe('CM');
    expect(initials(user('camille', 'martin'))).toBe('CM');
  });

  it('keeps one letter per name, even a compound one', () => {
    expect(initials(user('Jean-Pierre', 'Dupont'))).toBe('JD');
  });

  it('falls back to the email without names', () => {
    expect(initials(user('', ''))).toBe('Z');
  });
});

describe('displayName', () => {
  it('is the full name, else the email', () => {
    expect(displayName(user('Camille', 'Martin'))).toBe('Camille Martin');
    expect(displayName(user('', ''))).toBe('zoe@example.com');
  });
});
