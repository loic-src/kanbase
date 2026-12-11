import { describe, expect, it } from 'vitest';
import { boardInitials } from './board-initials';

describe('boardInitials', () => {
  it.each([
    ['Compte rendu des réunions', 'CR'],
    ['Comptabilité 2026', 'CO'],
    ['Site du studio photo', 'SS'],
    ['Lancement de la newsletter', 'LN'],
    ['Prospection T1', 'PT'],
    ['été à Lyon', 'ÉL'],
    ['🎉 Fête', 'FÊ'],
    ['Q1', 'Q1'],
    ['2026', '20'],
    ['x', 'X'],
    ['  Appli  de  réservation ', 'AR'],
  ])('%s → %s', (title, expected) => {
    expect(boardInitials(title)).toBe(expected);
  });
});
