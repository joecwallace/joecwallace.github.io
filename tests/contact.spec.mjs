import { expect, test } from '@playwright/test';
import { address } from './sites.mjs';

const EMAIL = 'joe@joecwallace.com';
const contact = (page) => page.getByRole('navigation').getByRole('link', { name: 'Contact' });
const footerEmail = (page) => page.getByRole('contentinfo').getByRole('link', { name: EMAIL });

/** Stands in for the clipboard, which tests can't read in every browser. */
const clipboard = (page, { fails = false } = {}) =>
  page.addInitScript((fails) => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          if (fails) throw new DOMException('Write permission denied.', 'NotAllowedError');
          window.copied.push(text);
        },
      },
    });
  }, fails);

test('Contact copies the address and announces it, on every page', async ({ page }) => {
  await clipboard(page);
  for (const path of ['/', '/posts/', '/posts/made-up-alpha/', '/no-such-page']) {
    await page.goto(address('full', path));
    await expect(page.getByRole('status')).toBeEmpty();
    await contact(page).click();
    await expect(page.getByRole('status')).toHaveText(`Copied ${EMAIL}`);
    await expect(page.getByRole('status')).toBeInViewport();
    expect(await page.evaluate(() => window.copied)).toEqual([EMAIL]);
    expect(new URL(page.url()).hash).toBe('');
  }
});

test('with the real clipboard, Contact says the address was copied', async ({ page, browserName, context }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(address('full'));
  await contact(page).click();
  await expect(page.getByRole('status')).toHaveText(`Copied ${EMAIL}`);
  if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(EMAIL);
});

test('when copying fails, Contact goes to the footer', async ({ page }) => {
  await clipboard(page, { fails: true });
  await page.goto(address('full', '/posts/'));
  await contact(page).click();
  await expect(footerEmail(page)).toBeInViewport();
  expect(new URL(page.url()).hash).toBe('#contact');
  await expect(page.getByRole('status')).toBeEmpty();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('Contact goes to the footer', async ({ page }) => {
    await page.goto(address('full', '/posts/'));
    await contact(page).click();
    await expect(footerEmail(page)).toBeInViewport();
    expect(new URL(page.url()).hash).toBe('#contact');
  });
});
