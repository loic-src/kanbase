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
  // Ready, as a person would find it: Radix listens for clicks outside on
  // the tick after the modal mounts, which a busy machine can delay past
  // the focus; no person clicks within 100 ms of seeing it.
  await expect(modal(page)).toBeFocused();
  await page.waitForTimeout(100);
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

test('writes a description in rich text, kept as written', async ({ page }) => {
  await signUp(page);
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Réserver la salle' }).click();
  await expect(modal(page)).toBeFocused();

  await modal(page)
    .getByRole('button', { name: 'Ajouter une description…' })
    .click();
  const text = modal(page).getByRole('textbox', { name: 'Description' });
  await expect(text).toBeFocused();
  await page.keyboard.type('### Plan');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- Devis ');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type('urgent');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type(' ');
  await expect(text.locator('h3')).toHaveText('Plan');
  await expect(text.locator('li strong')).toHaveText('urgent');
  await expect(
    modal(page).getByRole('button', { name: 'Gras' }),
  ).toHaveAttribute('aria-pressed', 'false');

  // Escape in the link box closes it alone.
  await page.keyboard.press('ControlOrMeta+k');
  const url = page.getByRole('textbox', { name: 'Adresse du lien' });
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
  await expect(modal(page).getByRole('listitem')).toContainText('Devis urgent');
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
  await modal(page).getByRole('button', { name: 'Modifier' }).click();
  await expect(text).toBeFocused();
  await text.evaluate((editor) => {
    const data = new DataTransfer();
    data.setData(
      'text/html',
      '<p><u>Souligné</u> <img src="https://exemple.fr/a.png"> collé</p>',
    );
    data.setData('text/plain', 'Souligné collé');
    editor.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(text).toContainText('Souligné');
  await modal(page).getByRole('button', { name: 'Enregistrer' }).click();
  await expect(modal(page).getByRole('toolbar')).toBeHidden();
  await expect(modal(page)).toContainText('Souligné');
});

test('writes a description, and keeps a checklist', async ({ page }) => {
  await signUp(page);
  await boardWithCard(page);
  await page.getByRole('link', { name: 'Réserver la salle' }).click();
  await expect(modal(page)).toBeFocused();

  await modal(page)
    .getByRole('button', { name: 'Ajouter une description…' })
    .click();
  await expect(
    modal(page).getByRole('textbox', { name: 'Description' }),
  ).toBeFocused();
  await page.keyboard.type('### Lieu');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Salle Rameau');
  await modal(page).getByRole('button', { name: 'Enregistrer' }).click();
  await expect(
    modal(page).getByRole('heading', { name: 'Lieu' }),
  ).toBeVisible();

  await modal(page).getByRole('button', { name: 'Ajouter un élément' }).click();
  const added = modal(page).getByRole('textbox', { name: 'Nouvel élément' });
  await added.fill('Envoyer le devis');
  await added.press('Enter');
  await expect(
    modal(page).getByRole('checkbox', { name: 'Envoyer le devis' }),
  ).toBeVisible();
  await added.fill('Confirmer la date');
  await added.press('Enter');
  await expect(
    modal(page).getByRole('checkbox', { name: 'Confirmer la date' }),
  ).toBeVisible();
  await added.press('Escape');
  await expect(modal(page)).toBeVisible();

  await modal(page).getByRole('checkbox', { name: 'Envoyer le devis' }).check();
  await expect(
    modal(page).getByRole('region', { name: 'Checklist' }),
  ).toContainText('1/2');

  await modal(page)
    .getByRole('button', { name: 'Confirmer la date', exact: true })
    .click();
  const text = modal(page).getByRole('textbox', { name: 'Texte de l’élément' });
  await text.fill('Confirmer la date et l’heure');
  await text.press('Enter');
  await expect(
    modal(page).getByRole('checkbox', { name: 'Confirmer la date et l’heure' }),
  ).toBeVisible();

  await modal(page)
    .getByRole('button', { name: 'Supprimer « Envoyer le devis »' })
    .click();
  await expect(
    modal(page).getByRole('checkbox', { name: 'Envoyer le devis' }),
  ).toBeHidden();

  await page.reload();
  await expect(
    modal(page).getByRole('heading', { name: 'Lieu' }),
  ).toBeVisible();
  await expect(
    modal(page).getByRole('region', { name: 'Checklist' }),
  ).toContainText('0/1');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Réserver la salle' }),
  ).toContainText('0/1');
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

test('reorders the checklist by the handles; the order survives a reload', async ({
  page,
}) => {
  await signUp(page);
  const { board, cardId } = await boardWithCard(page);
  for (const text of ['Devis', 'Plan', 'Traiteur']) {
    const response = await page.request.post(`/api/cards/${cardId}/checklist`, {
      data: { text },
    });
    expect(response.ok()).toBe(true);
  }
  await page.reload();
  await page.getByRole('link', { name: 'Réserver la salle' }).click();
  await expect(modal(page)).toBeFocused();
  const items = modal(page).getByRole('listitem');
  const handle = (text: string) =>
    modal(page).getByRole('button', { name: `Déplacer « ${text} »` });

  // By the pointer: Devis below Traiteur.
  await items.filter({ hasText: 'Devis' }).hover();
  const from = (await handle('Devis').boundingBox())!;
  const to = (await items.filter({ hasText: 'Traiteur' }).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + 20, { steps: 3 });
  await page.mouse.move(from.x + from.width / 2, to.y + to.height * 0.8, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(items).toHaveText(['Plan', 'Traiteur', 'Devis']);

  // From the keyboard: Plan down one place, the focus kept on its handle.
  await handle('Plan').focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(items).toHaveText(['Traiteur', 'Plan', 'Devis']);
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
    .toEqual(['Traiteur', 'Plan', 'Devis']);

  await page.reload();
  await expect(modal(page)).toBeVisible();
  await expect(modal(page).getByRole('listitem')).toHaveText([
    'Traiteur',
    'Plan',
    'Devis',
  ]);
  // The drop opened nothing else, and the modal stays.
  await expect(page).toHaveURL(/card=/);
});

test('Escape during a checklist drag cancels it, and keeps the modal open', async ({
  page,
}) => {
  await signUp(page);
  const { cardId } = await boardWithCard(page);
  for (const text of ['Devis', 'Plan']) {
    await page.request.post(`/api/cards/${cardId}/checklist`, {
      data: { text },
    });
  }
  await page.reload();
  await page.getByRole('link', { name: 'Réserver la salle' }).click();
  await expect(modal(page)).toBeFocused();
  const items = modal(page).getByRole('listitem');
  await items.filter({ hasText: 'Devis' }).hover();
  const grip = (await modal(page)
    .getByRole('button', { name: 'Déplacer « Devis »' })
    .boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 30, { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(modal(page)).toBeVisible();
  await expect(items).toHaveText(['Devis', 'Plan']);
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
      .getByRole('button', { name: 'Archiver' })
      .boundingBox())!;
    const remove = (await modal(page)
      .getByRole('button', { name: 'Supprimer', exact: true })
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
    for (const text of ['Devis', 'Plan', 'Traiteur']) {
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
      name: 'Déplacer « Devis »',
    });
    const bin = modal(page).getByRole('button', {
      name: 'Supprimer « Plan »',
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

    // A finger drags the handle at once (no long press): Devis below Traiteur.
    const from = (await handle.boundingBox())!;
    const to = (await items.filter({ hasText: 'Traiteur' }).boundingBox())!;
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
    await expect(items).toHaveText(['Plan', 'Traiteur', 'Devis']);

    await page.waitForTimeout(100);
    await bin.tap();
    await expect(items).toHaveText(['Traiteur', 'Devis']);
  });
});
