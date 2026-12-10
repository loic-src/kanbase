import { expect, test } from '@playwright/test';
import { signUp } from './support';

test('an address that leads nowhere shows the 404 page', async ({ page }) => {
  const response = await page.goto('/nulle-part');
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Page introuvable' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('Page introuvable · Kanbase');
});

test('offline, a change fails at once and can be sent again once back online', async ({
  page,
  context,
}) => {
  await signUp(page);
  const created = await page.request.post('/api/boards', {
    data: { title: 'Lancement', locale: 'fr' },
  });
  const { id } = (await created.json()) as { id: string };
  const board = (await (
    await page.request.get(`/api/boards/${id}`)
  ).json()) as {
    lists: { id: string }[];
  };
  const card = (await (
    await page.request.post('/api/cards', {
      data: { listId: board.lists[0]!.id, title: 'Envoyer le devis' },
    })
  ).json()) as { id: string };
  await page.goto(`/boards/${id}?card=${card.id}`);
  const modal = page.getByRole('dialog', { name: 'Envoyer le devis' });
  await expect(modal).toBeVisible();

  await context.setOffline(true);
  await expect(
    page.getByText(
      'Vous êtes hors ligne : vos modifications ne seront pas enregistrées.',
    ),
  ).toBeVisible();
  const priority = modal.getByRole('button', { name: /^Priorité/ });
  await priority.click();
  await page.getByRole('menuitemradio', { name: 'Haute' }).click();
  await expect(
    page.getByText('La priorité de la carte n’a pas pu être changée.'),
  ).toBeVisible();
  await expect(priority).toContainText('Aucune priorité');

  await context.setOffline(false);
  await expect(page.getByText('Connexion rétablie.')).toBeVisible();
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(priority).toContainText('Haute');
  // Shown at once: the API has it a moment later.
  await expect
    .poll(async () => {
      const saved = (await (
        await page.request.get(`/api/boards/${id}`)
      ).json()) as { lists: { cards: { priority: string | null }[] }[] };
      return saved.lists[0]!.cards[0]!.priority;
    })
    .toBe('HIGH');
});
