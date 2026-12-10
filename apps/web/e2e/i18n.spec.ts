import { expect, test } from '@playwright/test';
import { openAccountMenu, signUp } from './support';

// The landing page's title, in each language.
const FRENCH = 'Vos projets, une carte à la fois.';
const ENGLISH = 'Your projects, one card at a time.';

test.describe('with a French browser', () => {
  test.use({ locale: 'fr-FR' });

  test('shows the app in French', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(FRENCH)).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  });

  test('a stored English choice wins over the browser', async ({
    page,
    baseURL,
  }) => {
    await page
      .context()
      .addCookies([{ name: 'kanbase-locale', value: 'en', url: baseURL }]);
    await page.goto('/');
    await expect(page.getByText(ENGLISH)).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('ignores an unknown stored language', async ({ page, baseURL }) => {
    await page
      .context()
      .addCookies([{ name: 'kanbase-locale', value: 'xx', url: baseURL }]);
    await page.goto('/');
    await expect(page.getByText(FRENCH)).toBeVisible();
  });

  test('switches to English from the account menu, at once, and remembers it', async ({
    page,
  }) => {
    await signUp(page);
    const url = page.url();
    // Lost if the page reloaded or navigated.
    await page.evaluate(() => {
      (window as unknown as { marker: boolean }).marker = true;
    });

    const menu = await openAccountMenu(page);
    await menu.getByRole('menuitem', { name: /Langue/ }).click();
    await menu.getByRole('menuitemradio', { name: 'English' }).click();
    // The menu stays open, back on its main view, already in English.
    await expect(
      menu.getByRole('menuitem', { name: /Language.*English/ }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(
      page.getByRole('heading', { name: 'My boards' }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(page.url()).toBe(url);
    expect(
      await page.evaluate(
        () => (window as unknown as { marker?: boolean }).marker,
      ),
    ).toBe(true);

    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'My boards' }),
    ).toBeVisible();
  });
});

test.describe('with an English browser', () => {
  test.use({ locale: 'en-US' });

  test('shows the app in English', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(ENGLISH)).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      'A kanban to organise your personal and freelance projects.',
    );
  });
});

test.describe('with a browser in another language', () => {
  test.use({ locale: 'de-DE' });

  test('falls back to English', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(ENGLISH)).toBeVisible();
  });
});
