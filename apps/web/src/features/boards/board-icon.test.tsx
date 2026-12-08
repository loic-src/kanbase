import { BOARD_ICONS } from '@kanbase/shared';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import en from '../../../messages/en.json';
import fr from '../../../messages/fr.json';
import { BOARD_ICON_GROUPS, BoardIcon } from './board-icon';

describe('BoardIcon', () => {
  it('draws every board icon', () => {
    for (const icon of BOARD_ICONS) {
      const { container, unmount } = render(<BoardIcon icon={icon} />);
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('aria-hidden'), icon).toBe('true');
      expect(svg?.childElementCount, icon).toBeGreaterThan(0);
      unmount();
    }
  });

  it('groups the icons in the picker order', () => {
    expect(BOARD_ICON_GROUPS.flatMap((group) => group.icons)).toEqual([
      ...BOARD_ICONS,
    ]);
    expect(BOARD_ICON_GROUPS.map((group) => group.group)).toEqual([
      'default',
      'work',
      'creation',
      'tech',
      'commerce',
      'personal',
    ]);
  });

  it('names every icon and group in both languages', () => {
    for (const messages of [fr, en]) {
      for (const icon of BOARD_ICONS) {
        expect(messages.BoardIcons.names[icon], icon).toBeTruthy();
      }
      for (const { group } of BOARD_ICON_GROUPS) {
        expect(messages.BoardIcons.groups[group], group).toBeTruthy();
      }
    }
  });
});
