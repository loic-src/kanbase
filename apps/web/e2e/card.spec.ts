import { expect, test, type Page } from '@playwright/test';
import { signUp } from './support';

interface Created {
  id: string;
  lists: { id: string; title: string }[];
}

/** A board with its three default lists, made through the API. */
async function createBoard(page: Page, title: string): Promise<Created> {
  const response = await page.request.post('/api/boards', {
    data: { title, locale: 'en' },
  });
  expect(response.ok()).toBe(true);
  const { id } = (await response.json()) as { id: string };
  const board = await page.request.get(`/api/boards/${id}`);
  return (await board.json()) as Created;
}

/** A board "Launch" with the card "Book the room" in "To do". */
async function boardWithCard(page: Page) {
  const board = await createBoard(page, 'Launch');
  const response = await page.request.post('/api/cards', {
    data: { listId: board.lists[0]!.id, title: 'Book the room' },
  });
  expect(response.ok()).toBe(true);
  const card = (await response.json()) as { id: string };
  await page.goto(`/boards/${board.id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Launch' }),
  ).toBeVisible();
  return { board, cardId: card.id };
}

const modal = (page: Page) => page.getByRole('dialog');
const field = (page: Page, label: RegExp) =>
  modal(page).getByRole('button', { name: label });

test('opens a card at its own address, which a reload opens again', async ({
  page,
}) => {
  await signUp(page);
  const { cardId } = await boardWithCard(page);

  await page.getByRole('link', { name: 'Book the room' }).click();
  await expect(modal(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?card=${cardId}$`));
  await page.reload();
  await expect(
    page.getByRole('dialog', { name: 'Book the room' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(modal(page)).toBeHidden();
  await expect(page).not.toHaveURL(/card=/);
});

test('saves a changed title when the modal is closed with a click outside', async ({
  page,
}) => {
  await signUp(page);
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Book the room' }).click();
  // Ready, as a person would find it: Radix listens for clicks outside on
  // the tick after the modal mounts, which a busy machine can delay past
  // the focus; no person clicks within 100 ms of seeing it.
  await expect(modal(page)).toBeFocused();
  await page.waitForTimeout(100);
  const title = modal(page).getByRole('textbox', { name: 'Card title' });
  await title.fill('Book the big room');
  await page.mouse.click(10, 600);
  await expect(modal(page)).toBeHidden();
  await expect(
    page.getByRole('link', { name: 'Book the big room' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('link', { name: 'Book the big room' }),
  ).toBeVisible();
});

test('changes the title, the priority and the due date', async ({ page }) => {
  await signUp(page);
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Book the room' }).click();

  const title = modal(page).getByRole('textbox', { name: 'Card title' });
  await title.fill('Book the big room');
  await title.press('Enter');
  await expect(
    page.getByRole('dialog', { name: 'Book the big room' }),
  ).toBeVisible();

  await field(page, /^Priority/).click();
  await page.getByRole('menuitemradio', { name: 'High' }).click();
  await expect(field(page, /^Priority/)).toHaveText(/High/);
  await field(page, /^Priority/).click();
  await page.getByRole('menuitemradio', { name: 'None' }).click();
  await expect(field(page, /^Priority/)).toHaveText(/No priority/);

  await field(page, /^Due date/).click();
  const grid = page.getByRole('grid');
  await grid.getByRole('button', { name: /15/ }).first().click();
  await expect(grid).toBeHidden();
  await expect(field(page, /^Due date/)).toHaveText(/^[A-Z][a-z]{2} 15, /);
  await page.reload();
  await expect(field(page, /^Due date/)).toHaveText(/^[A-Z][a-z]{2} 15, /);
  await modal(page).getByRole('button', { name: 'Clear the due date' }).click();
  await expect(field(page, /^Due date/)).toHaveText('No due date');
});

test('writes a description in rich text, kept as written', async ({ page }) => {
  await signUp(page);
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Book the room' }).click();
  await expect(modal(page)).toBeFocused();

  await modal(page).getByRole('button', { name: 'Add a description…' }).click();
  const text = modal(page).getByRole('textbox', { name: 'Description' });
  await expect(text).toBeFocused();
  await page.keyboard.type('### Plan');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- Quote ');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type('urgent');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type(' ');
  await expect(text.locator('h3')).toHaveText('Plan');
  await expect(text.locator('li strong')).toHaveText('urgent');
  await expect(
    modal(page).getByRole('button', { name: 'Bold' }),
  ).toHaveAttribute('aria-pressed', 'false');

  // Escape in the link box closes it alone.
  await page.keyboard.press('ControlOrMeta+k');
  const url = page.getByRole('textbox', { name: 'Link address' });
  await expect(url).toBeFocused();
  await url.press('Escape');
  await expect(url).toBeHidden();
  await expect(modal(page).getByRole('toolbar')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');
  await url.fill('kanbase.fr');
  await url.press('Enter');
  await expect(text.locator('a')).toHaveAttribute('href', 'https://kanbase.fr');

  await text.press('ControlOrMeta+Enter');
  await expect(
    modal(page).getByRole('heading', { name: 'Plan' }),
  ).toBeVisible();
  await expect(modal(page).getByRole('listitem')).toContainText('Quote urgent');
  await expect(
    modal(page).getByRole('link', { name: 'https://kanbase.fr' }),
  ).toHaveAttribute('href', 'https://kanbase.fr');

  // Kept as it was written, after a reload.
  await page.reload();
  await expect(
    modal(page).getByRole('heading', { name: 'Plan' }),
  ).toBeVisible();
  await expect(modal(page).locator('li strong')).toHaveText('urgent');
  await expect(
    modal(page).getByRole('link', { name: 'https://kanbase.fr' }),
  ).toHaveAttribute('target', '_blank');

  // Pasted HTML keeps only what the description holds (no underline, no
  // image), so it saves.
  await modal(page).getByRole('button', { name: 'Edit' }).click();
  await expect(text).toBeFocused();
  await text.evaluate((editor) => {
    const data = new DataTransfer();
    data.setData(
      'text/html',
      '<p><u>Underlined</u> <img src="https://example.com/a.png"> pasted</p>',
    );
    data.setData('text/plain', 'Underlined pasted');
    editor.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(text).toContainText('Underlined');
  await modal(page).getByRole('button', { name: 'Save' }).click();
  await expect(modal(page).getByRole('toolbar')).toBeHidden();
  await expect(modal(page)).toContainText('Underlined');
});

test('writes a description, and keeps a checklist', async ({ page }) => {
  await signUp(page);
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Book the room' }).click();
  await expect(modal(page)).toBeFocused();

  await modal(page).getByRole('button', { name: 'Add a description…' }).click();
  await expect(
    modal(page).getByRole('textbox', { name: 'Description' }),
  ).toBeFocused();
  await page.keyboard.type('### Venue');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Rameau Hall');
  await modal(page).getByRole('button', { name: 'Save' }).click();
  await expect(
    modal(page).getByRole('heading', { name: 'Venue' }),
  ).toBeVisible();

  await modal(page).getByRole('button', { name: 'Add an item' }).click();
  const added = modal(page).getByRole('textbox', { name: 'New item' });
  await added.fill('Send the quote');
  await added.press('Enter');
  await expect(
    modal(page).getByRole('checkbox', { name: 'Send the quote' }),
  ).toBeVisible();
  await added.fill('Confirm the date');
  await added.press('Enter');
  await expect(
    modal(page).getByRole('checkbox', { name: 'Confirm the date' }),
  ).toBeVisible();
  await added.press('Escape');
  await expect(modal(page)).toBeVisible();

  await modal(page).getByRole('checkbox', { name: 'Send the quote' }).check();
  await expect(
    modal(page).getByRole('region', { name: 'Checklist' }),
  ).toContainText('1/2');

  await modal(page)
    .getByRole('button', { name: 'Confirm the date', exact: true })
    .click();
  const text = modal(page).getByRole('textbox', { name: 'Item text' });
  await text.fill('Confirm the date and time');
  await text.press('Enter');
  await expect(
    modal(page).getByRole('checkbox', { name: 'Confirm the date and time' }),
  ).toBeVisible();

  await modal(page)
    .getByRole('button', { name: 'Delete “Send the quote”' })
    .click();
  await expect(
    modal(page).getByRole('checkbox', { name: 'Send the quote' }),
  ).toBeHidden();

  await page.reload();
  await expect(
    modal(page).getByRole('heading', { name: 'Venue' }),
  ).toBeVisible();
  await expect(
    modal(page).getByRole('region', { name: 'Checklist' }),
  ).toContainText('0/1');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Book the room' }),
  ).toContainText('0/1');
});

test('moves a card to another list, then to another board', async ({
  page,
}) => {
  await signUp(page);
  await createBoard(page, 'Accounts 2026');
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Book the room' }).click();

  await field(page, /^List/).click();
  await page.getByRole('menuitemradio', { name: 'In progress' }).click();
  await expect(modal(page)).toContainText('In list In progress');

  await field(page, /^List/).click();
  await page.getByRole('menuitem', { name: 'Other board…' }).click();
  await page
    .getByRole('searchbox', { name: 'Search for a board' })
    .fill('accounts');
  await page.getByRole('menuitem', { name: 'Accounts 2026' }).click();
  await page.getByRole('menuitem', { name: 'Done' }).click();
  await expect(
    page.getByText('Card moved to Accounts 2026 · Done'),
  ).toBeVisible();
  await expect(modal(page)).toBeHidden();
  await expect(page.getByRole('link', { name: 'Book the room' })).toHaveCount(
    0,
  );

  await page.goto('/boards');
  await page
    .getByRole('link', { name: /Accounts 2026/ })
    .first()
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Done' })
      .getByRole('link', { name: 'Book the room' }),
  ).toBeVisible();
});

test('archives a card, opens it again by its link, restores then deletes it', async ({
  page,
}) => {
  await signUp(page);
  const { board, cardId } = await boardWithCard(page);
  await page.getByRole('link', { name: 'Book the room' }).click();

  await modal(page).getByRole('button', { name: 'Archive' }).click();
  await expect(modal(page)).toContainText('This card is archived.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Book the room' })).toHaveCount(
    0,
  );

  await page.goto(`/boards/${board.id}?card=${cardId}`);
  await expect(modal(page)).toContainText('This card is archived.');
  await modal(page).getByRole('button', { name: 'Restore' }).first().click();
  await expect(modal(page)).not.toContainText('This card is archived.');

  await modal(page).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete the card' }).click();
  await expect(modal(page)).toBeHidden();
  await expect(page.getByRole('link', { name: 'Book the room' })).toHaveCount(
    0,
  );
  await expect(page.getByText('This card no longer exists.')).toHaveCount(0);
});

test('a link to a card that no longer exists opens the board', async ({
  page,
}) => {
  await signUp(page);
  const { board } = await boardWithCard(page);
  await page.goto(
    `/boards/${board.id}?card=00000000-0000-4000-8000-000000000000`,
  );
  await expect(page.getByText('This card no longer exists.')).toBeVisible();
  await expect(page).not.toHaveURL(/card=/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Launch' }),
  ).toBeVisible();
});

test('reorders the checklist by the handles; the order survives a reload', async ({
  page,
}) => {
  await signUp(page);
  const { board, cardId } = await boardWithCard(page);
  for (const text of ['Quote', 'Plan', 'Catering']) {
    const response = await page.request.post(`/api/cards/${cardId}/checklist`, {
      data: { text },
    });
    expect(response.ok()).toBe(true);
  }
  await page.reload();
  await page.getByRole('link', { name: 'Book the room' }).click();
  await expect(modal(page)).toBeFocused();
  const items = modal(page).getByRole('listitem');
  const handle = (text: string) =>
    modal(page).getByRole('button', { name: `Move “${text}”` });

  // By the pointer: Quote below Catering.
  await items.filter({ hasText: 'Quote' }).hover();
  const from = (await handle('Quote').boundingBox())!;
  const to = (await items.filter({ hasText: 'Catering' }).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + 20, { steps: 3 });
  await page.mouse.move(from.x + from.width / 2, to.y + to.height * 0.8, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(items).toHaveText(['Plan', 'Catering', 'Quote']);

  // From the keyboard: Plan down one place, the focus kept on its handle.
  await handle('Plan').focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(items).toHaveText(['Catering', 'Plan', 'Quote']);
  await expect(handle('Plan')).toBeFocused();
  // Moves are saved one after the other: wait until both are.
  await expect
    .poll(async () => {
      const response = await page.request.get(`/api/boards/${board.id}`);
      const saved = (await response.json()) as {
        lists: { cards: { checklist: { text: string }[] }[] }[];
      };
      return saved.lists[0]!.cards[0]!.checklist.map((item) => item.text);
    })
    .toEqual(['Catering', 'Plan', 'Quote']);

  await page.reload();
  await expect(modal(page)).toBeVisible();
  await expect(modal(page).getByRole('listitem')).toHaveText([
    'Catering',
    'Plan',
    'Quote',
  ]);
  // The drop opened nothing else, and the modal stays.
  await expect(page).toHaveURL(/card=/);
});

test('Escape during a checklist drag cancels it, and keeps the modal open', async ({
  page,
}) => {
  await signUp(page);
  const { cardId } = await boardWithCard(page);
  for (const text of ['Quote', 'Plan']) {
    await page.request.post(`/api/cards/${cardId}/checklist`, {
      data: { text },
    });
  }
  await page.reload();
  await page.getByRole('link', { name: 'Book the room' }).click();
  await expect(modal(page)).toBeFocused();
  const items = modal(page).getByRole('listitem');
  await items.filter({ hasText: 'Quote' }).hover();
  const grip = (await modal(page)
    .getByRole('button', { name: 'Move “Quote”' })
    .boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 30, { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(modal(page)).toBeVisible();
  await expect(items).toHaveText(['Quote', 'Plan']);
  // A second Escape, out of any drag, closes it.
  await page.keyboard.press('Escape');
  await expect(modal(page)).toBeHidden();
});

test('Archive and Delete sit well apart: side by side on a phone, stacked in the side column on a computer', async ({
  page,
}) => {
  const boxes = async () => {
    // Measured once the modal has stopped zooming in (95 % to 100 %).
    await modal(page).evaluate((element) =>
      Promise.all(
        element.getAnimations({ subtree: true }).map((a) => a.finished),
      ),
    );
    const archive = (await modal(page)
      .getByRole('button', { name: 'Archive' })
      .boundingBox())!;
    const remove = (await modal(page)
      .getByRole('button', { name: 'Delete', exact: true })
      .boundingBox())!;
    return { archive, remove };
  };

  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  const { board, cardId } = await boardWithCard(page);
  await page.goto(`/boards/${board.id}?card=${cardId}`);
  await expect(modal(page)).toBeVisible();
  const phone = await boxes();
  expect(phone.remove.y).toBe(phone.archive.y);
  expect(
    phone.remove.x - (phone.archive.x + phone.archive.width),
  ).toBeGreaterThanOrEqual(16);

  await page.setViewportSize({ width: 1280, height: 800 });
  const computer = await boxes();
  expect(computer.remove.x).toBe(computer.archive.x);
  expect(
    computer.remove.y - (computer.archive.y + computer.archive.height),
  ).toBeGreaterThanOrEqual(16);
});

test.describe('on a touch phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('moves a checklist item by its handle and deletes one, no hover needed', async ({
    page,
  }) => {
    await signUp(page);
    const { board, cardId } = await boardWithCard(page);
    for (const text of ['Quote', 'Plan', 'Catering']) {
      const response = await page.request.post(
        `/api/cards/${cardId}/checklist`,
        { data: { text } },
      );
      expect(response.ok()).toBe(true);
    }
    await page.goto(`/boards/${board.id}?card=${cardId}`);
    await expect(modal(page)).toBeFocused();
    const items = modal(page).getByRole('listitem');
    const handle = modal(page).getByRole('button', {
      name: 'Move “Quote”',
    });
    const bin = modal(page).getByRole('button', {
      name: 'Delete “Plan”',
    });
    // Shown without hover, big enough for a finger.
    const opacity = () =>
      bin.evaluate((button) => {
        let shown = 1;
        for (let at: Element | null = button; at; at = at.parentElement)
          shown *= Number(getComputedStyle(at).opacity);
        return shown;
      });
    // (Measured once the modal's opening fade and zoom are over.)
    await expect.poll(opacity).toBe(1);
    await expect
      .poll(async () => (await bin.boundingBox())!.height)
      .toBeGreaterThanOrEqual(36);

    // A finger drags the handle at once (no long press): Quote below Catering.
    const from = (await handle.boundingBox())!;
    const to = (await items.filter({ hasText: 'Catering' }).boundingBox())!;
    const x = from.x + from.width / 2;
    const touch = await page.context().newCDPSession(page);
    const at = (y: number) => [{ x, y }];
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: at(from.y + from.height / 2),
    });
    for (const y of [from.y + 20, to.y + to.height / 2, to.y + to.height * 0.8])
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: at(y),
      });
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await expect(items).toHaveText(['Plan', 'Catering', 'Quote']);

    await page.waitForTimeout(100);
    await bin.tap();
    await expect(items).toHaveText(['Catering', 'Quote']);
  });
});
