import { expect, test } from '@playwright/test';
import { writingPosts } from './made-up/content.mjs';
import { address } from './sites.mjs';

const fullDate = (date) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
const writing = (page) => page.getByRole('region', { name: 'Writing' });
const postsLink = (page) => page.getByRole('navigation').getByRole('link', { name: 'Posts' });
const monthsFromNow = (months) => new Date(Date.now() + months * 31 * 864e5);

test('fresh: the newest five that aren\'t featured, newest first, with full dates', async ({ page }) => {
  await page.goto(address('full'));
  const items = writing(page).getByRole('listitem');
  await expect(items).toHaveCount(5);
  for (const [i, post] of writingPosts().slice(0, 5).entries()) {
    await expect(items.nth(i).getByRole('link')).toHaveText(post.title);
    await expect(items.nth(i).getByRole('link')).toHaveAttribute('href', `/posts/${post.name}/`);
    await expect(items.nth(i).locator('time')).toHaveText(fullDate(post.date));
  }
  await expect(postsLink(page)).toBeVisible();
});

test('writing sits beside the Lead Post when wide, and between it and the others on a phone', async ({ page }, info) => {
  await page.goto(address('full'));
  const lead = await page.getByRole('article').first().boundingBox();
  const next = await page.getByRole('article').nth(1).boundingBox();
  const column = await writing(page).boundingBox();
  if (info.project.name.endsWith('desktop')) {
    expect(column.x).toBeGreaterThanOrEqual(lead.x + lead.width);
    expect(column.y).toBeLessThan(lead.y + lead.height);
  } else {
    expect(column.y).toBeGreaterThanOrEqual(lead.y + lead.height);
    expect(column.y + column.height).toBeLessThanOrEqual(next.y);
  }
});

test('goes stale in the browser, without a rebuild', async ({ page }) => {
  await page.clock.setFixedTime(monthsFromNow(4));
  await page.goto(address('full'));
  await expect(writing(page)).toHaveCount(0);
  await expect(postsLink(page)).toBeVisible();
});

test('stays fresh up to three months', async ({ page }) => {
  await page.clock.setFixedTime(monthsFromNow(2));
  await page.goto(address('full'));
  await expect(writing(page)).toBeVisible();
});

test('stale at build time: no column, only the Posts link', async ({ page }) => {
  await page.goto(address('stale'));
  await expect(writing(page)).toHaveCount(0);
  await expect(postsLink(page)).toBeVisible();
});

test('empty: no trace of writing, and no Posts link', async ({ page }) => {
  for (const path of ['/', '/posts/made-up-alpha/', '/posts/', '/no-such-page']) {
    await page.goto(address('empty', path));
    await expect(writing(page)).toHaveCount(0);
    await expect(postsLink(page)).toHaveCount(0);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the state as of the last build', async ({ page }) => {
    await page.goto(address('full'));
    await expect(writing(page).getByRole('listitem')).toHaveCount(5);
    await page.goto(address('stale'));
    await expect(writing(page)).toHaveCount(0);
  });
});
