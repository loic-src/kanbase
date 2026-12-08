import type { User } from '@kanbase/shared';

type Named = Pick<User, 'firstName' | 'lastName' | 'email'>;

const firstLetter = (text: string) => text.trim().charAt(0).toUpperCase();

/**
 * The avatar's letters (design system Avatar): first letter of the first
 * name and of the last name, one per name even when compound; without
 * names (accounts created before they were asked), the email's first letter.
 */
export function initials(user: Named): string {
  const letters = firstLetter(user.firstName) + firstLetter(user.lastName);
  return letters || firstLetter(user.email);
}

/** « Camille Martin », else the email. */
export function displayName(user: Named): string {
  return (
    `${user.firstName.trim()} ${user.lastName.trim()}`.trim() || user.email
  );
}
