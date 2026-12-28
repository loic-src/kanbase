import { expect, test } from '@playwright/test';
import {
  appPage,
  confirmEmail,
  linkSentTo,
  PASSWORD,
  post,
  shareBoard,
  signUp,
  uniqueEmail,
} from './support';

// Each has its own accounts, and waits for emails or checks.
test.describe.configure({ mode: 'parallel' });

test('inviting someone who has no account yet', async ({ page, browser }) => {
  const [adaEmail, graceEmail] = [uniqueEmail(), uniqueEmail()];
  await signUp(page, adaEmail);
  await confirmEmail(page, adaEmail);
  const { id } = await post<{ id: string }>(page.request, '/boards', {
    title: 'Launch',
    locale: 'en',
  });
  await page.goto(`/boards/${id}`);
  await page.getByRole('button', { name: 'Share' }).click();
  const dialog = page.getByRole('dialog', { name: 'Share “Launch”' });
  await dialog.getByLabel('Email').fill(graceEmail);
  await dialog.getByLabel('Email').press('Enter');
  await expect(dialog.getByRole('list', { name: 'Invitations' })).toContainText(
    graceEmail,
  );

  const context = await browser.newContext();
  const grace = await context.newPage();
  // Neither the token nor the address may reach a server in an address.
  const asked: string[] = [];
  grace.on('request', (request) => asked.push(request.url()));
  const link = await linkSentTo(page.request, graceEmail, '/invitation');
  await grace.goto(link);
  await expect(grace.getByText('Launch')).toBeVisible();
  await grace.getByRole('link', { name: 'Create an account' }).click();
  await expect(grace.getByLabel('Email')).toHaveValue(graceEmail);
  await grace.getByLabel('First name').fill('Grace');
  await grace.getByLabel('Last name', { exact: true }).fill('Hopper');
  await grace.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await grace.getByRole('button', { name: 'Create my account' }).click();
  await expect(grace.getByRole('button', { name: 'Join' })).toBeVisible();
  // Going to her boards first does not lose the invitation.
  await grace.goto('/boards');
  await grace.getByRole('button', { name: 'Join “Launch”' }).click();

  await expect(grace).toHaveURL(`/boards/${id}`);
  await expect(grace.getByRole('heading', { name: 'Launch' })).toBeVisible();
  // Joining confirmed the address.
  await expect(grace.getByText('Confirm your email')).toHaveCount(0);
  await expect(grace.getByRole('button', { name: 'Resend link' })).toHaveCount(
    0,
  );
  // What follows # is never sent.
  const sent = asked.map((url) => url.split('#')[0]).join('\n');
  expect(sent).not.toContain(new URL(link).hash.replace('#token=', ''));
  expect(decodeURIComponent(sent)).not.toContain(graceEmail);
  // Ada sees her come in, the dialog still open.
  await expect(dialog.getByRole('list', { name: 'Members' })).toContainText(
    'Grace Hopper',
    { timeout: 10_000 },
  );
});

test('a member removed loses the board', async ({ page, browser }) => {
  const { boardId, grace } = await shareBoard(browser, page);
  await grace.goto(`/boards/${boardId}`);
  await expect(appPage(grace).getByText('Send the quote')).toBeVisible();
  await page.goto(`/boards/${boardId}`);
  await page.getByRole('button', { name: 'Share' }).click();
  await page.getByRole('button', { name: 'Remove Camille Martin' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(
    page.getByRole('list', { name: 'Members' }).getByRole('listitem'),
  ).toHaveCount(1);
  await expect(
    grace.getByText('This board is no longer available'),
  ).toBeVisible({
    timeout: 10_000,
  });
});

test('a declined invitation is over', async ({ page, browser }) => {
  const [adaEmail, graceEmail] = [uniqueEmail(), uniqueEmail()];
  await signUp(page, adaEmail);
  await confirmEmail(page, adaEmail);
  const { id } = await post<{ id: string }>(page.request, '/boards', {
    title: 'Launch',
    locale: 'en',
  });
  await post(page.request, `/boards/${id}/invitations`, { email: graceEmail });
  const link = await linkSentTo(page.request, graceEmail, '/invitation');

  const context = await browser.newContext();
  const grace = await context.newPage();
  await grace.goto(link);
  await grace.getByRole('button', { name: 'Decline' }).click();
  await expect(grace.getByText('Invitation declined')).toBeVisible();
  await grace.reload();
  await expect(grace.getByText('Invitation no longer valid')).toBeVisible();
});

test('a card assigned to someone shows it to everyone', async ({
  page,
  browser,
}) => {
  const { boardId, cardId, grace } = await shareBoard(browser, page);
  await grace.goto(`/boards/${boardId}`);
  await page.goto(`/boards/${boardId}?card=${cardId}`);
  const dialog = page.getByRole('dialog');
  // Radix listens for clicks outside a moment after the modal has the focus.
  await expect(dialog).toBeFocused();
  await dialog.getByRole('button', { name: 'Assigned to' }).click();
  // Both at once: the menu stays open.
  const people = page.getByRole('menuitemcheckbox');
  await expect(people).toHaveCount(2);
  await people.nth(0).click();
  await people.nth(1).click();
  await expect(people.nth(1)).toBeChecked();

  const card = (of: typeof page) =>
    of.getByRole('listitem').filter({ hasText: 'Send the quote' }).last();
  await expect(card(grace)).toContainText(/Assigned to .+ and .+/, {
    timeout: 10_000,
  });
  await page.goto(`/boards/${boardId}`);
  await expect(card(page)).toContainText(/Assigned to .+ and .+/);
});
