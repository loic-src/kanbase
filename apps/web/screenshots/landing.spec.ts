import { COLORS } from '@kanbase/shared';
import { personHue } from '../src/lib/colors';
import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
} from '@playwright/test';
import { linkSentTo } from '../e2e/support';

/**
 * Takes the board shown on the landing page, in both languages and both
 * themes, into src/features/landing/shots/board-<locale>-<theme>.png: the "Photo
 * studio website" board of the mockups, made through the API, its due
 * dates counted from today, with the mockups' other boards in the sidebar, and
 * shared with two people.
 * Run again whenever the board page or the sidebar changes.
 */

type Locale = 'fr' | 'en';
type Theme = 'light' | 'dark';

interface CardData {
  title: string;
  priority?: 'HIGH' | 'MEDIUM' | 'LOW';
  /** Days from today; negative: overdue. */
  due?: number;
  description?: string;
  /** Checklist items; the first `done` are checked. */
  checklist?: { items: string[]; done: number };
  archived?: boolean;
}

const BOARD: Record<
  Locale,
  { title: string; description: string; lists: CardData[][] }
> = {
  fr: {
    title: 'Site du studio photo',
    description:
      'Site vitrine du Studio Lumière : galerie, tarifs, contact. Mise en ligne prévue fin janvier.',
    lists: [
      [
        { title: 'Envoyer le devis au client', priority: 'HIGH', due: -8 },
        {
          title: 'Rédiger les textes de la page d’accueil',
          priority: 'MEDIUM',
          due: 2,
          description:
            'Ton chaleureux, phrases courtes. Valider avec le client.',
          checklist: {
            items: [
              'Accroche',
              'Présentation du studio',
              'Prestations',
              'Appel à réserver',
            ],
            done: 1,
          },
        },
        {
          title: 'Choisir l’hébergeur',
          priority: 'LOW',
          description: 'Comparer trois offres : prix, sauvegardes, support.',
        },
        { title: 'Préparer les photos pour le web' },
      ],
      [
        {
          title: 'Maquette de la galerie photo',
          priority: 'HIGH',
          due: 8,
          description: 'Grille de trois colonnes, albums par thème.',
          checklist: {
            items: [
              'Grille',
              'Albums',
              'Visionneuse',
              'Version mobile',
              'Relecture',
            ],
            done: 2,
          },
        },
        {
          title: 'Intégrer le formulaire de contact',
          priority: 'MEDIUM',
          checklist: {
            items: ['Champs', 'Envoi', 'Message de confirmation'],
            done: 0,
          },
        },
      ],
      [
        {
          title: 'Acheter le nom de domaine',
          checklist: {
            items: ['Choisir le nom', 'Réserver', 'Configurer le DNS'],
            done: 3,
          },
        },
        {
          title: 'Recueillir les contenus du client',
          description: 'Textes, tarifs et photos reçus le 28 novembre.',
          checklist: {
            items: ['Textes', 'Tarifs', 'Photos', 'Logo', 'Mentions légales'],
            done: 5,
          },
        },
        { title: 'Définir l’arborescence du site', priority: 'MEDIUM' },
        { title: 'Ancienne charte graphique', archived: true },
        { title: 'Devis du premier prestataire', archived: true },
        { title: 'Idée de blog', archived: true },
      ],
    ],
  },
  en: {
    title: 'Photo studio website',
    description:
      'Showcase site for Studio Lumière: gallery, pricing, contact. Launch planned for late January.',
    lists: [
      [
        { title: 'Send the quote to the client', priority: 'HIGH', due: -8 },
        {
          title: 'Write the home page copy',
          priority: 'MEDIUM',
          due: 2,
          description: 'Warm tone, short sentences. Check with the client.',
          checklist: {
            items: ['Headline', 'About the studio', 'Services', 'Call to book'],
            done: 1,
          },
        },
        {
          title: 'Choose the web host',
          priority: 'LOW',
          description: 'Compare three offers: price, backups, support.',
        },
        { title: 'Prepare the photos for the web' },
      ],
      [
        {
          title: 'Photo gallery mockup',
          priority: 'HIGH',
          due: 8,
          description: 'Three-column grid, albums by theme.',
          checklist: {
            items: ['Grid', 'Albums', 'Viewer', 'Mobile version', 'Review'],
            done: 2,
          },
        },
        {
          title: 'Build the contact form',
          priority: 'MEDIUM',
          checklist: {
            items: ['Fields', 'Sending', 'Confirmation message'],
            done: 0,
          },
        },
      ],
      [
        {
          title: 'Buy the domain name',
          checklist: {
            items: ['Pick the name', 'Register it', 'Set up DNS'],
            done: 3,
          },
        },
        {
          title: 'Gather the client’s content',
          description: 'Copy, pricing and photos received on November 28.',
          checklist: {
            items: ['Copy', 'Pricing', 'Photos', 'Logo', 'Legal notice'],
            done: 5,
          },
        },
        { title: 'Define the site map', priority: 'MEDIUM' },
        { title: 'Former brand guidelines', archived: true },
        { title: 'First supplier’s quote', archived: true },
        { title: 'Blog idea', archived: true },
      ],
    ],
  },
};

/** A due day stored at noon UTC, `days` from today. */
const dueDate = (days: number) => {
  const day = new Date();
  day.setUTCDate(day.getUTCDate() + days);
  return `${day.toISOString().slice(0, 10)}T12:00:00.000Z`;
};

const paragraph = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

async function ok<T>(
  response: Promise<{
    ok(): boolean;
    json(): Promise<unknown>;
    status(): number;
  }>,
) {
  const answer = await response;
  expect(answer.ok(), `API answered ${answer.status()}`).toBe(true);
  return (await answer.json()) as T;
}

/**
 * The sidebar's other boards, each with its design system hue, made after
 * the board shown: newest first, it closes the list, as in the mockups.
 */
const OTHER_BOARDS: Record<Locale, [title: string, hue: number][]> = {
  fr: [
    ['Comptabilité 2026', 5],
    ['Refonte du portfolio', 4],
    ['Appli de réservation', 3],
    ['Prospection T1', 6],
    ['Boutique Maison Fleur', 7],
    ['Veille et formation', 8],
    ['Lancement de la newsletter', 2],
  ],
  en: [
    ['Accounts 2026', 5],
    ['Portfolio redesign', 4],
    ['Booking app', 3],
    ['Q1 prospecting', 6],
    ['Maison Fleur shop', 7],
    ['Research and training', 8],
    ['Newsletter launch', 2],
  ],
};

/** Makes the board through the API (signed in on `request`); its id. */
async function makeBoard(request: APIRequestContext, locale: Locale) {
  const data = BOARD[locale];
  const { id } = await ok<{ id: string }>(
    request.post('/api/boards', {
      data: { title: data.title, description: data.description, locale },
    }),
  );
  const board = await ok<{ lists: { id: string }[] }>(
    request.get(`/api/boards/${id}`),
  );
  for (const [index, cards] of data.lists.entries()) {
    for (const card of cards) {
      const created = await ok<{ id: string }>(
        request.post('/api/cards', {
          data: { listId: board.lists[index]!.id, title: card.title },
        }),
      );
      const changes: Record<string, unknown> = {};
      if (card.priority) changes.priority = card.priority;
      if (card.due !== undefined) changes.dueDate = dueDate(card.due);
      if (card.description) changes.description = paragraph(card.description);
      if (card.archived) changes.archived = true;
      if (Object.keys(changes).length > 0)
        await ok(request.patch(`/api/cards/${created.id}`, { data: changes }));
      for (const [at, text] of (card.checklist?.items ?? []).entries()) {
        const item = await ok<{ id: string }>(
          request.post(`/api/cards/${created.id}/checklist`, {
            data: { text },
          }),
        );
        if (at < card.checklist!.done)
          await ok(
            request.patch(`/api/checklist/${item.id}`, {
              data: { done: true },
            }),
          );
      }
    }
  }
  return id;
}

/** The people on the board shown, besides Camille. */
const EDITORS = [
  { firstName: 'Léa', lastName: 'Bernard' },
  { firstName: 'Hugo', lastName: 'Durand' },
];

const signUp = (
  request: APIRequestContext,
  person: { firstName: string; lastName: string; email: string },
) =>
  ok(
    request.post('/api/auth/register', {
      data: { ...person, password: 'correct-horse' },
    }),
  );

/** Has the editors join the board, each through the link of their email. */
async function shareBoard(
  browser: Browser,
  owner: APIRequestContext,
  id: string,
) {
  for (const [index, person] of EDITORS.entries()) {
    const email = `editor${index}.${Date.now()}@example.test`;
    await ok(owner.post(`/api/boards/${id}/invitations`, { data: { email } }));
    const link = await linkSentTo(owner, email, '/invitation');
    const context = await browser.newContext();
    await signUp(context.request, { ...person, email });
    await ok(
      context.request.post('/api/invitations/link/accept', {
        data: { token: new URL(link).hash.replace('#token=', '') },
      }),
    );
    await context.close();
  }
}

/** The people of the first cards of each list, by their place on the board. */
const ASSIGNED = [[[0], [0, 1], [2]], [[1, 2], [0]], [[0]]];

async function assignCards(request: APIRequestContext, id: string) {
  const { members, lists } = (await (
    await request.get(`/api/boards/${id}`)
  ).json()) as {
    members: { id: string }[];
    lists: { cards: { id: string }[] }[];
  };
  // Colors come from ids, drawn at random: again until all three differ.
  expect(new Set(members.map((m) => personHue(m.id))).size).toBe(3);
  for (const [list, cards] of ASSIGNED.entries())
    for (const [card, people] of cards.entries())
      await ok(
        request.patch(`/api/cards/${lists[list]!.cards[card]!.id}`, {
          data: { assigneeIds: people.map((person) => members[person]!.id) },
        }),
      );
}

test.describe.configure({ retries: 15 });

for (const locale of ['fr', 'en'] as const) {
  test(`the landing page's board, ${locale}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1.5,
      locale: locale === 'fr' ? 'fr-FR' : 'en-US',
    });
    const page = await context.newPage();
    // Shown under the name, cut before the part that makes it unique.
    const email = `camille.martin@example.${locale}${Date.now()}.test`;
    await signUp(page.request, {
      email,
      firstName: 'Camille',
      lastName: 'Martin',
    });
    // Confirmed: no banner above the board.
    await page.goto(await linkSentTo(page.request, email, '/confirm-email'));
    await expect(page.getByRole('status')).toBeVisible();
    const id = await makeBoard(page.request, locale);
    await shareBoard(browser, page.request, id);
    await assignCards(page.request, id);
    for (const [title, hue] of OTHER_BOARDS[locale])
      await ok(
        page.request.post('/api/boards', {
          data: { title, locale, color: COLORS[hue - 1] },
        }),
      );
    for (const theme of ['light', 'dark'] as Theme[]) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`/boards/${id}`);
      await expect(
        page.getByRole('heading', { level: 1, name: BOARD[locale].title }),
      ).toBeVisible();
      // The sidebar's count of cards due, loaded apart: the late one.
      await expect(page.locator('nav a[href="/due"]')).toHaveText(/1$/);
      // Nothing hovered or focused.
      await page.mouse.move(0, 899);
      await page.evaluate(() =>
        (document.activeElement as HTMLElement | null)?.blur(),
      );
      await page.screenshot({
        path: `src/features/landing/shots/board-${locale}-${theme}.png`,
      });
    }
    await context.close();
  });
}
