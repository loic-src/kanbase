import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { richDoc } from '../../test/rich-text';
import { BoardCardItem, CardQuery } from './board-card-item';
import type { BoardCard } from './card-filter';

const card = (overrides: Partial<BoardCard> = {}): BoardCard => ({
  id: 'c1',
  listId: 'l1',
  title: 'Envoyer le devis',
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

function show(overrides: Partial<BoardCard> = {}, locale: 'fr' | 'en' = 'fr') {
  return renderIntl(
    <ul>
      <BoardCardItem
        card={card(overrides)}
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
    expect(text()).toContain('Envoyer le devis');
    expect(screen.getByText('Haute')).toBeTruthy();
  });

  it('shows no badge without a priority', () => {
    show();
    expect(text()).toBe('Envoyer le devis');
  });

  it('leaves out the details line when there is nothing to show', () => {
    show();
    expect(screen.getByRole('listitem').children).toHaveLength(1);
  });

  it.each([
    ['MEDIUM', 'Moyenne'],
    ['LOW', 'Basse'],
  ] as const)('names the priority %s', (priority, label) => {
    show({ priority });
    expect(screen.getByText(label)).toBeTruthy();
  });

  it('shows a coming due date, day and short month', () => {
    show({ dueDate: '2026-12-12T10:00:00.000Z' });
    expect(text()).toContain('12 déc.');
    expect(text()).not.toContain('En retard');
  });

  it('flags a past due date as overdue', () => {
    show({ dueDate: '2026-12-02T10:00:00.000Z' });
    const overdue = screen.getByText('En retard · 2 déc.');
    expect(overdue.closest('.text-danger')).not.toBeNull();
  });

  it('turns overdue at midnight on a page left open', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    // 23:58 in Paris, the due day.
    vi.setSystemTime(new Date('2026-12-09T22:58:00Z'));
    show({ dueDate: '2026-12-09T10:00:00.000Z' });
    expect(text()).not.toContain('En retard');
    act(() => {
      vi.advanceTimersByTime(3 * 60_000);
    });
    expect(text()).toContain('En retard · 9 déc.');
  });

  it('adds the year when it is not this one', () => {
    show({ dueDate: '2027-01-03T10:00:00.000Z' });
    expect(text()).toContain('3 janv. 2027');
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
    expect(text()).toContain('Contient une description');
  });

  it.each([null, richDoc('  ')])(
    'says nothing of a description %j',
    (description) => {
      show({ description });
      expect(text()).not.toContain('description');
    },
  );

  it('speaks English too', () => {
    show({ priority: 'HIGH', dueDate: '2026-12-02T10:00:00.000Z' }, 'en');
    expect(screen.getByText('High')).toBeTruthy();
    expect(text()).toContain('Overdue · Dec 2');
  });
});

describe('BoardCardItem, opening', () => {
  it('is a link to the card, named by its title', () => {
    show({ priority: 'HIGH' });
    const link = screen.getByRole('link', { name: 'Envoyer le devis' });
    expect(link.getAttribute('href')).toBe('/boards/b1?card=c1');
  });

  it('opens the card in place on a click', () => {
    show();
    fireEvent.click(screen.getByRole('link', { name: 'Envoyer le devis' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('leaves Ctrl+click to the browser (a new tab)', () => {
    show();
    fireEvent.click(screen.getByRole('link', { name: 'Envoyer le devis' }), {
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
      <CardQuery value="devis">
        <ul>
          <BoardCardItem
            card={card({
              title: 'Envoyer le dossier',
              description: richDoc('Joindre le devis signé'),
            })}
            href="/boards/b1?card=c1"
            onOpen={onOpen}
          />
        </ul>
      </CardQuery>,
    );
    expect(text()).toContain('Joindre le devis signé');
    expect(
      screen.getByRole('listitem').querySelector('mark')?.textContent,
    ).toBe('devis');
  });

  it('does not show its description without a search', () => {
    show({ description: richDoc('Joindre le devis signé') });
    expect(text()).not.toContain('Joindre le devis signé');
  });
});
