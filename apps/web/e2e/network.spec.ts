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
      'Connexion perdue : vos modifications ne seront pas enregistrées.',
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

test('when Kanbase stops answering, the browser still online (Wi-Fi cut, mobile data on), the notice says so and sees it come back', async ({
  page,
}) => {
  await signUp(page);
  await page.route('**/api/**', (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: 'Nouveau tableau' }).first().click();
  await page.getByLabel('Titre').fill('Lancement');
  await page.getByRole('button', { name: 'Créer le tableau' }).click();
  await expect(
    page.getByText('Le tableau n’a pas pu être créé.'),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Connexion perdue : vos modifications ne seront pas enregistrées.',
    ),
  ).toBeVisible();

  await page.unroute('**/api/**');
  // Kanbase is asked again every 5 s.
  await expect(page.getByText('Connexion rétablie.')).toBeVisible({
    timeout: 10_000,
  });
});

for (const width of [1280, 390]) {
  test(`the network notices sit in the middle of a ${width} px page`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await signUp(page);
    /** How far the notice's middle is from the page's, once it has landed. */
    const offCentre = (text: string | RegExp) =>
      page.getByText(text).evaluate(async (el) => {
        const toast = el.closest('li')!;
        await Promise.all(toast.getAnimations().map((a) => a.finished));
        const box = el.getBoundingClientRect();
        return Math.abs(box.x + box.width / 2 - window.innerWidth / 2);
      });
    await context.setOffline(true);
    await expect(page.getByText(/Connexion perdue/)).toBeVisible();
    expect(await offCentre(/Connexion perdue/)).toBeLessThan(1);
    await context.setOffline(false);
    await expect(page.getByText('Connexion rétablie.')).toBeVisible();
    expect(await offCentre('Connexion rétablie.')).toBeLessThan(1);
  });
}
