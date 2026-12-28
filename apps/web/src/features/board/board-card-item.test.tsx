import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { richDoc } from '../../test/rich-text';
import { BoardCardItem, BoardPeople, CardQuery } from './board-card-item';
import type { BoardCard } from './card-filter';

const card = (overrides: Partial<BoardCard> = {}): BoardCard => ({
  id: 'c1',
  listId: 'l1',
  title: 'Send the quote',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
  checklist: [],
  ...overrides,
});

const items = (done: number, total: number) =>
  Array.from({ length: total }, (_, i) => ({
    id: `i${i}`,
    cardId: 'c1',
    text: `Point ${i}`,
    done: i < done,
    position: i,
  }));

const onOpen = vi.fn();

function show(
  overrides: Partial<BoardCard> = {},
  locale: 'fr' | 'en' = 'en',
  done = false,
) {
  return renderIntl(
    <ul>
      <BoardCardItem
        card={card(overrides)}
        done={done}
        href="/boards/b1?card=c1"
        onOpen={onOpen}
      />
    </ul>,
    locale,
  );
}

const text = () => screen.getByRole('listitem').textContent ?? '';

beforeEach(() => {
  onOpen.mockReset();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('BoardCardItem', () => {
  it('shows its title and its priority', () => {
    show({ priority: 'HIGH' });
    expect(text()).toContain('Send the quote');
    expect(screen.getByText('High')).toBeTruthy();
  });

  it('shows no badge without a priority', () => {
    show();
    expect(text()).toBe('Send the quote');
  });

  it('leaves out the details line when there is nothing to show', () => {
    show();
    expect(screen.getByRole('listitem').children).toHaveLength(1);
  });

  it.each([
    ['MEDIUM', 'Medium'],
    ['LOW', 'Low'],
  ] as const)('names the priority %s', (priority, label) => {
    show({ priority });
    expect(screen.getByText(label)).toBeTruthy();
  });

  it('shows a coming due date, day and short month', () => {
    show({ dueDate: '2026-12-12T10:00:00.000Z' });
    expect(text()).toContain('Dec 12');
    expect(text()).not.toContain('Overdue');
  });

  it.each([
    ['2026-12-09', 'Today'],
    ['2026-12-10', 'Tomorrow'],
  ])('names the day of a card due soon: %s', (day, name) => {
    show({ dueDate: `${day}T12:00:00.000Z` });
    expect(screen.getByText(name).closest('.text-due-soon')).not.toBeNull();
    expect(text()).not.toContain('Dec');
  });

  it('flags a past due date as overdue', () => {
    show({ dueDate: '2026-12-02T10:00:00.000Z' });
    expect(text()).toContain('Overdue: Dec 2');
    expect(screen.getByText('Overdue:').className).toContain('sr-only');
    expect(screen.getByText('Dec 2').closest('.text-danger')).not.toBeNull();
  });

  it.each([
    ['overdue', '2026-12-02', 'Dec 2'],
    ['due today', '2026-12-09', 'Dec 9'],
  ])('shows a plain date in a done list: %s', (_, day, shown) => {
    show({ dueDate: `${day}T12:00:00.000Z` }, 'en', true);
    expect(text()).toContain(`Due: ${shown}`);
    expect(
      screen.getByText(shown).closest('.text-danger, .text-due-soon'),
    ).toBeNull();
  });

  it('turns overdue at midnight on a page left open', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    // 23:58 in Paris, the due day.
    vi.setSystemTime(new Date('2026-12-09T22:58:00Z'));
    show({ dueDate: '2026-12-09T10:00:00.000Z' });
    expect(text()).toContain('Today');
    act(() => {
      vi.advanceTimersByTime(3 * 60_000);
    });
    expect(text()).toContain('Overdue: Dec 9');
  });

  it.each([
    ['2027-02-19', 'Feb 19'],
    ['2027-08-19', 'Aug 19, 2027'],
    ['2025-12-20', 'Dec 20, 2025'],
  ])('adds the year only to a date far away: %s', (day, shown) => {
    show({ dueDate: `${day}T12:00:00.000Z` });
    expect(screen.getByText(shown)).toBeTruthy();
  });

  it('counts the checklist items done', () => {
    show({ checklist: items(2, 5) });
    expect(text()).toContain('2/5');
    expect(screen.getByText('2/5').closest('.text-brand-text')).toBeNull();
  });

  it('marks a finished checklist', () => {
    show({ checklist: items(5, 5) });
    expect(screen.getByText('5/5').closest('.text-brand-text')).not.toBeNull();
  });

  it('shows no checklist count without items', () => {
    show();
    expect(text()).not.toContain('/');
  });

  it('tells when the card has a description', () => {
    show({ description: richDoc('Notes') });
    expect(text()).toContain('Has a description');
  });

  it.each([null, richDoc('  ')])(
    'says nothing of a description %j',
    (description) => {
      show({ description });
      expect(text()).not.toContain('description');
    },
  );

  it('speaks French too', () => {
    show({ priority: 'HIGH', dueDate: '2026-12-02T10:00:00.000Z' }, 'fr');
    expect(screen.getByText('Haute')).toBeTruthy();
    expect(text()).toContain('En retard : 2 déc.');
  });
});

describe('BoardCardItem, assigned', () => {
  const people = ['Ada', 'Grace', 'Linus', 'Nina'].map((firstName, i) => ({
    id: `p${i}`,
    firstName,
    lastName: '',
    email: `${firstName}@example.com`,
    role: i ? ('EDITOR' as const) : ('OWNER' as const),
  }));
  const showFor = (assigneeIds: string[], members = people) =>
    renderIntl(
      <BoardPeople value={members}>
        <ul>
          <BoardCardItem
            card={card({ assigneeIds })}
            href="/boards/b1?card=c1"
            onOpen={onOpen}
          />
        </ul>
      </BoardPeople>,
    );

  it('names everyone, and shows two then how many more', () => {
    showFor(['p0', 'p1', 'p2', 'p3']);
    expect(text()).toContain('Assigned to Ada, Grace, Linus, and Nina');
    expect(text()).toMatch(/AG\+2$/);
  });

  it('shows nobody who is not on the board', () => {
    showFor(['p0', 'gone'], people.slice(1));
    expect(text()).toBe('Send the quote');
  });
});

describe('BoardCardItem, opening', () => {
  it('is a link to the card, named by its title', () => {
    show({ priority: 'HIGH' });
    const link = screen.getByRole('link', { name: 'Send the quote' });
    expect(link.getAttribute('href')).toBe('/boards/b1?card=c1');
  });

  it('opens the card in place on a click', () => {
    show();
    fireEvent.click(screen.getByRole('link', { name: 'Send the quote' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('leaves Ctrl+click to the browser (a new tab)', () => {
    show();
    fireEvent.click(screen.getByRole('link', { name: 'Send the quote' }), {
      ctrlKey: true,
    });
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('BoardCardItem on a touch screen', () => {
  const link = () => screen.getByRole('link');

  it('opens no link menu on a long press (it starts a drag)', () => {
    show();
    fireEvent.touchStart(link());
    // fireEvent answers false once the default is prevented.
    expect(fireEvent.contextMenu(link())).toBe(false);
  });

  it('keeps the link menu of a right click', () => {
    show();
    fireEvent.touchStart(link());
    fireEvent.mouseDown(link());
    expect(fireEvent.contextMenu(link())).toBe(true);
  });

  it('shows where its description holds the text searched', () => {
    renderIntl(
      <CardQuery value="quote">
        <ul>
          <BoardCardItem
            card={card({
              title: 'Send the file',
              description: richDoc('Attach the signed quote'),
            })}
            href="/boards/b1?card=c1"
            onOpen={onOpen}
          />
        </ul>
      </CardQuery>,
    );
    expect(text()).toContain('Attach the signed quote');
    expect(
      screen.getByRole('listitem').querySelector('mark')?.textContent,
    ).toBe('quote');
  });

  it('does not show its description without a search', () => {
    show({ description: richDoc('Attach the signed quote') });
    expect(text()).not.toContain('Attach the signed quote');
  });
});
