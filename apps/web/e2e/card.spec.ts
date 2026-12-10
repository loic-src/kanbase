import { expect, test, type Page } from '@playwright/test';
import { signUp } from './support';

interface Created {
  id: string;
  lists: { id: string; title: string }[];
}

/** A board with its three French lists, made through the API. */
async function createBoard(page: Page, title: string): Promise<Created> {
  const response = await page.request.post('/api/boards', {
    data: { title, locale: 'fr' },
  });
  expect(response.ok()).toBe(true);
  const { id } = (await response.json()) as { id: string };
  const board = await page.request.get(`/api/boards/${id}`);
  return (await board.json()) as Created;
}

/** A board « Lancement » with the card « Réserver la salle » in « À faire ». */
async function boardWithCard(page: Page) {
  const board = await createBoard(page, 'Lancement');
  const response = await page.request.post('/api/cards', {
    data: { listId: board.lists[0]!.id, title: 'Réserver la salle' },
  });
  expect(response.ok()).toBe(true);
  const card = (await response.json()) as { id: string };
  await page.goto(`/boards/${board.id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lancement' }),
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

  await page.getByRole('link', { name: 'Réserver la salle' }).click();
  await expect(modal(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?card=${cardId}$`));
  await page.reload();
  await expect(
    page.getByRole('dialog', { name: 'Réserver la salle' }),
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
  await page.getByRole('link', { name: 'Réserver la salle' }).click();
  // Ready, as a person would find it (the modal takes the focus); a click
  // outside in its first milliseconds is not heard yet.
  await expect(modal(page)).toBeFocused();
  const title = modal(page).getByRole('textbox', { name: 'Titre de la carte' });
  await title.fill('Réserver la grande salle');
  await page.mouse.click(10, 600);
  await expect(modal(page)).toBeHidden();
  await expect(
    page.getByRole('link', { name: 'Réserver la grande salle' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('link', { name: 'Réserver la grande salle' }),
  ).toBeVisible();
});

test('changes the title, the priority and the due date', async ({ page }) => {
  await signUp(page);
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Réserver la salle' }).click();

  const title = modal(page).getByRole('textbox', { name: 'Titre de la carte' });
  await title.fill('Réserver la grande salle');
  await title.press('Enter');
  await expect(
    page.getByRole('dialog', { name: 'Réserver la grande salle' }),
  ).toBeVisible();

  await field(page, /^Priorité/).click();
  await page.getByRole('menuitemradio', { name: 'Haute' }).click();
  await expect(field(page, /^Priorité/)).toHaveText(/Haute/);
  await field(page, /^Priorité/).click();
  await page.getByRole('menuitemradio', { name: 'Aucune' }).click();
  await expect(field(page, /^Priorité/)).toHaveText(/Aucune priorité/);

  await field(page, /^Échéance/).click();
  const grid = page.getByRole('grid');
  await grid.getByRole('button', { name: /15/ }).first().click();
  await expect(grid).toBeHidden();
  await expect(field(page, /^Échéance/)).toHaveText(/^15 /);
  await page.reload();
  await expect(field(page, /^Échéance/)).toHaveText(/^15 /);
  await modal(page).getByRole('button', { name: 'Effacer l’échéance' }).click();
  await expect(field(page, /^Échéance/)).toHaveText('Aucune échéance');
});

test('moves a card to another list, then to another board', async ({
  page,
}) => {
  await signUp(page);
  await createBoard(page, 'Comptabilité 2026');
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Réserver la salle' }).click();

  await field(page, /^Liste/).click();
  await page.getByRole('menuitemradio', { name: 'En cours' }).click();
  await expect(modal(page)).toContainText('Dans la liste En cours');

  await field(page, /^Liste/).click();
  await page.getByRole('menuitem', { name: 'Autre tableau…' }).click();
  await page
    .getByRole('searchbox', { name: 'Rechercher un tableau' })
    .fill('compta');
  await page.getByRole('menuitem', { name: 'Comptabilité 2026' }).click();
  await page.getByRole('menuitem', { name: 'Terminé' }).click();
  await expect(
    page.getByText('Carte déplacée vers Comptabilité 2026 · Terminé'),
  ).toBeVisible();
  await expect(modal(page)).toBeHidden();
  await expect(
    page.getByRole('link', { name: 'Réserver la salle' }),
  ).toHaveCount(0);

  await page.goto('/boards');
  await page
    .getByRole('link', { name: /Comptabilité 2026/ })
    .first()
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Terminé' })
      .getByRole('link', { name: 'Réserver la salle' }),
  ).toBeVisible();
});

test('archives a card, opens it again by its link, restores then deletes it', async ({
  page,
}) => {
  await signUp(page);
  const { board, cardId } = await boardWithCard(page);
  await page.getByRole('link', { name: 'Réserver la salle' }).click();

  await modal(page).getByRole('button', { name: 'Archiver' }).click();
  await expect(modal(page)).toContainText('Cette carte est archivée.');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('link', { name: 'Réserver la salle' }),
  ).toHaveCount(0);

  await page.goto(`/boards/${board.id}?card=${cardId}`);
  await expect(modal(page)).toContainText('Cette carte est archivée.');
  await modal(page).getByRole('button', { name: 'Restaurer' }).first().click();
  await expect(modal(page)).not.toContainText('Cette carte est archivée.');

  await modal(page).getByRole('button', { name: 'Supprimer' }).click();
  await page.getByRole('button', { name: 'Supprimer la carte' }).click();
  await expect(modal(page)).toBeHidden();
  await expect(
    page.getByRole('link', { name: 'Réserver la salle' }),
  ).toHaveCount(0);
  await expect(page.getByText('Cette carte n’existe plus.')).toHaveCount(0);
});

test('a link to a card that no longer exists opens the board', async ({
  page,
}) => {
  await signUp(page);
  const { board } = await boardWithCard(page);
  await page.goto(
    `/boards/${board.id}?card=00000000-0000-4000-8000-000000000000`,
  );
  await expect(page.getByText('Cette carte n’existe plus.')).toBeVisible();
  await expect(page).not.toHaveURL(/card=/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lancement' }),
  ).toBeVisible();
});
