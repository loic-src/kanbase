import { expect, test, type Page } from '@playwright/test';
import { signUp } from './support';

/**
 * A board « Lancement » whose « À faire » holds the given cards, in order,
 * through the API; the board's page is open. Returns the cards' ids.
 */
async function boardWithCards(page: Page, titles: string[]) {
  const created = await page.request.post('/api/boards', {
    data: { title: 'Lancement', locale: 'fr' },
  });
  expect(created.ok()).toBe(true);
  const { id } = (await created.json()) as { id: string };
  const board = (await (
    await page.request.get(`/api/boards/${id}`)
  ).json()) as {
    lists: { id: string }[];
  };
  const ids: string[] = [];
  for (const title of titles) {
    const response = await page.request.post('/api/cards', {
      data: { listId: board.lists[0]!.id, title },
    });
    expect(response.ok()).toBe(true);
    ids.push(((await response.json()) as { id: string }).id);
  }
  return { boardId: id, ids };
}

async function archive(page: Page, cardId: string) {
  const response = await page.request.patch(`/api/cards/${cardId}`, {
    data: { archived: true },
  });
  expect(response.ok()).toBe(true);
}

async function openBoard(page: Page, boardId: string) {
  await page.goto(`/boards/${boardId}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lancement' }),
  ).toBeVisible();
}

const archivesButton = (page: Page) =>
  page.getByRole('button', { name: /^Archives/ });
const drawer = (page: Page) => page.getByRole('dialog', { name: /^Archives/ });
/** Whether the focus is in the archives (Radix puts it on what comes first). */
const focusedIn = (page: Page) =>
  expect
    .poll(() =>
      drawer(page).evaluate((panel) => panel.contains(document.activeElement)),
    )
    .toBe(true);
const todo = (page: Page) =>
  page.getByRole('region', { name: 'À faire' }).getByRole('link');

test('archives a card from its modal, then restores it to its place', async ({
  page,
}) => {
  await signUp(page);
  const { boardId } = await boardWithCards(page, [
    'Réserver la salle',
    'Envoyer les invitations',
    'Commander le traiteur',
  ]);
  await openBoard(page, boardId);
  await expect(archivesButton(page)).toHaveText('Archives');

  await page.getByRole('link', { name: 'Envoyer les invitations' }).click();
  const modal = page.getByRole('dialog', { name: 'Envoyer les invitations' });
  await modal.getByRole('button', { name: 'Archiver' }).click();
  await expect(modal.getByText('Cette carte est archivée.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(archivesButton(page)).toHaveText('Archives 1');
  await expect(todo(page)).toHaveText([
    'Réserver la salle',
    'Commander le traiteur',
  ]);

  await archivesButton(page).click();
  await expect(drawer(page)).toBeVisible();
  await drawer(page).getByRole('button', { name: 'Restaurer' }).click();
  await expect(drawer(page).getByText('Aucune carte archivée')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer(page)).toBeHidden();
  await expect(archivesButton(page)).toBeFocused();
  await expect(todo(page)).toHaveText([
    'Réserver la salle',
    'Envoyer les invitations',
    'Commander le traiteur',
  ]);
});

test('opens an archived card over the archives, which stay open', async ({
  page,
}) => {
  await signUp(page);
  const { boardId, ids } = await boardWithCards(page, ['Réserver la salle']);
  await archive(page, ids[0]!);
  await openBoard(page, boardId);

  await archivesButton(page).click();
  await focusedIn(page);
  await drawer(page).getByRole('button', { name: 'Réserver la salle' }).click();
  const modal = page.getByRole('dialog', { name: 'Réserver la salle' });
  await expect(modal.getByText('Cette carte est archivée.')).toBeVisible();
  await expect(modal).toBeFocused();
  // Next has followed the card's address (as card.spec.ts waits for it).
  await expect(page).toHaveURL(new RegExp(`\\?card=${ids[0]}$`));
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(drawer(page)).toBeVisible();
  await expect(
    drawer(page).getByRole('button', { name: 'Réserver la salle' }),
  ).toBeFocused();
});

test('deletes an archived card after asking', async ({ page }) => {
  await signUp(page);
  const { boardId, ids } = await boardWithCards(page, [
    'Réserver la salle',
    'Commander le traiteur',
  ]);
  await archive(page, ids[0]!);
  await archive(page, ids[1]!);
  await openBoard(page, boardId);

  await archivesButton(page).click();
  await drawer(page).getByRole('button', { name: 'Supprimer' }).first().click();
  const confirm = page.getByRole('alertdialog', {
    name: 'Supprimer la carte ?',
  });
  await expect(confirm).toContainText(
    '« Réserver la salle » et sa checklist seront supprimées définitivement.',
  );
  await confirm.getByRole('button', { name: 'Supprimer la carte' }).click();
  await expect(confirm).toBeHidden();
  await expect(
    drawer(page).getByRole('button', { name: 'Commander le traiteur' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(archivesButton(page)).toHaveText('Archives 1');
  await page.reload();
  await archivesButton(page).click();
  await expect(drawer(page)).not.toContainText('Réserver la salle');
});

test('keeps a long title within the archives on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  const { boardId, ids } = await boardWithCards(page, ['x'.repeat(200)]);
  await archive(page, ids[0]!);
  await openBoard(page, boardId);

  await archivesButton(page).click();
  await expect(drawer(page)).toBeVisible();
  const overflow = await drawer(page).evaluate((panel) =>
    [panel, ...panel.querySelectorAll('*')].some(
      (element) =>
        element.scrollWidth > element.clientWidth + 1 &&
        getComputedStyle(element).overflowX !== 'visible',
    ),
  );
  expect(overflow).toBe(false);
  // Once it has slid in: the whole width, not beyond.
  await expect
    .poll(async () => {
      const box = await drawer(page).boundingBox();
      return box && [box.x, box.width];
    })
    .toEqual([0, 390]);
});
