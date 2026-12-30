import { expect, test } from '@playwright/test';
import { featuredPosts } from './made-up/content.mjs';
import { address } from './sites.mjs';

const NAME = 'Joe C. Wallace, III';

test('the home page introduces Joe by name, with a photo', async ({ page }) => {
  await page.goto(address('full'));
  await expect(page).toHaveTitle(NAME);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(NAME);
  await expect(page.getByRole('main')).toContainText('The second made-up sentence says what this person does.');
  const photo = page.getByRole('main').getByRole('img', { name: NAME });
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
});

for (const [site, count] of [['one', 1], ['two', 2], ['three', 3], ['full', 4]]) {
  test(`shows ${count} Featured Post(s), Lead Post first, with title and Summary and no date`, async ({ page }) => {
    await page.goto(address(site));
    const posts = page.getByRole('article');
    await expect(posts).toHaveCount(count);
    for (const [i, post] of featuredPosts(count).entries()) {
      await expect(posts.nth(i).getByRole('link', { name: post.title })).toHaveAttribute('href', `/posts/${post.name}/`);
      await expect(posts.nth(i)).toContainText(post.summary);
      await expect(posts.nth(i).locator('time')).toHaveCount(0);
    }
  });
}

test('the Lead Post is the largest thing on the page, above the other Featured Posts', async ({ page }) => {
  await page.goto(address('full'));
  const size = (locator) => locator.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const lead = await size(page.getByRole('article').first().getByRole('heading'));
  const others = await page.locator('main *, header *').evaluateAll((all) =>
    all
      .filter((el) => !el.closest('article:first-of-type') && el.textContent.trim())
      .map((el) => parseFloat(getComputedStyle(el).fontSize)),
  );
  expect(lead).toBeGreaterThan(Math.max(...others));

  const area = async (locator) => {
    const box = await locator.boundingBox();
    return box.width * box.height;
  };
  const leadArea = await area(page.getByRole('article').first());
  expect(leadArea).toBeGreaterThan(await area(page.getByRole('main').getByRole('img', { name: NAME })));
  for (const i of [1, 2, 3]) expect(leadArea).toBeGreaterThan(await area(page.getByRole('article').nth(i)));
});

for (const site of ['one', 'two', 'three', 'full', 'stale', 'empty']) {
  test(`fits from 320px up with no sideways scrolling (${site})`, async ({ page }) => {
    for (const width of [320, 390, 768, 860, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(address(site));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `at ${width}px`).toBeLessThanOrEqual(0);
      // The nav is one row, with everything on screen.
      const links = page.getByRole('banner').getByRole('link');
      for (const link of await links.all()) {
        const box = await link.boundingBox();
        expect(box.x, `at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `at ${width}px`).toBeLessThanOrEqual(width);
      }
      expect((await page.getByRole('banner').boundingBox()).height).toBeLessThan(80);
    }
  });
}
