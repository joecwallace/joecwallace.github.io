import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { featuredPosts, writingPosts } from './made-up/content.mjs';
import { address } from './sites.mjs';

const fullDate = (date) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
const all = [...writingPosts(), ...featuredPosts(4)];
const lead = featuredPosts(1)[0];

test('the Posts page lists every Post, newest first, with title, date and Summary', async ({ page }) => {
  await page.goto(address('full', '/posts/'));
  await expect(page).toHaveTitle('Posts · Joe C. Wallace, III');
  const items = page.getByRole('main').getByRole('listitem');
  await expect(items).toHaveCount(all.length);
  for (const [i, post] of all.entries()) {
    await expect(items.nth(i).getByRole('link', { name: post.title })).toHaveAttribute('href', `/posts/${post.name}/`);
    await expect(items.nth(i).locator('time')).toHaveText(fullDate(post.date));
    await expect(items.nth(i)).toContainText(post.summary);
  }
});

test('the Posts page exists when nothing links to it', async ({ page }) => {
  const response = await page.goto(address('empty', '/posts/'));
  expect(response.status()).toBe(200);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(4);
});

test('a Post shows its title, date and text as typed, and not its Summary', async ({ page }) => {
  await page.goto(address('full', '/'));
  await page.getByRole('link', { name: lead.title }).click();
  await expect(page).toHaveURL(address('full', `/posts/${lead.name}/`));
  await expect(page).toHaveTitle(`${lead.title} · Joe C. Wallace, III`);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toHaveText(lead.title);
  await expect(main.locator('time')).toHaveText(fullDate(lead.date));
  await expect(main).toContainText('It has "straight quotes" - and a spaced hyphen - which stay as typed.');
  await expect(main).not.toContainText(lead.summary);
  const image = main.getByRole('img', { name: 'A made-up diagram of two boxes' });
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
});

test('a Post reads comfortably: 16px or more, lines near 66 characters, no sideways scrolling', async ({ page }) => {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(address('full', `/posts/${lead.name}/`));
    const paragraph = page.getByRole('main').locator('p').first();
    const { size, characters } = await paragraph.evaluate((p) => {
      const style = getComputedStyle(p);
      const probe = document.createElement('span');
      probe.textContent = 'the quick brown fox jumps over the lazy dog and keeps on going until dusk';
      probe.style.whiteSpace = 'nowrap';
      p.append(probe);
      const perCharacter = probe.getBoundingClientRect().width / probe.textContent.length;
      probe.remove();
      return { size: parseFloat(style.fontSize), characters: p.clientWidth / perCharacter };
    });
    expect(size).toBeGreaterThanOrEqual(16);
    expect(characters).toBeLessThanOrEqual(70);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('a bulleted list in a Post has bullets and an indent, nested ones too, in every Mode', async ({ page }) => {
  await page.goto(address('full', `/posts/${lead.name}/`));
  for (const mode of ['auto', 'terminal', 'desktop', 'transit', 'arcade']) {
    await page.evaluate((mode) => localStorage.setItem('mode', mode), mode);
    await page.reload();
    const main = page.getByRole('main');
    const left = (locator) => locator.evaluate((el) => el.getBoundingClientRect().left);
    const marker = (locator) => locator.evaluate((el) => getComputedStyle(el).listStyleType);
    const text = main.getByText('A made-up paragraph.');
    const item = main.getByRole('listitem').filter({ hasText: 'Another made-up list item' });
    const nested = main.getByRole('listitem').filter({ hasText: /^\s*A made-up nested item\s*$/ });
    expect(await marker(item), mode).not.toBe('none');
    expect(await marker(nested), mode).not.toBe('none');
    // Room for the bullet, inside the text's edge, and more for the nested one.
    expect((await left(item)) - (await left(text)), mode).toBeGreaterThanOrEqual(16);
    expect((await left(nested)) - (await left(item)), mode).toBeGreaterThanOrEqual(16);
  }
});

// Every piece of text on the page against the background behind it.
const lowestContrast = () => {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (color) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data];
  };
  const luminance = ([r, g, b]) => {
    const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const background = (el) => {
    for (; el; el = el.parentElement) {
      const color = rgba(getComputedStyle(el).backgroundColor);
      if (color[3] > 250) return color;
    }
    return [255, 255, 255];
  };
  let lowest = { ratio: 21, text: '' };
  for (const el of document.querySelectorAll('body *')) {
    if (![...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim())) continue;
    if (['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
    const [a, b] = [luminance(rgba(getComputedStyle(el).color)), luminance(background(el))].sort((p, q) => q - p);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < lowest.ratio) lowest = { ratio, text: el.textContent.trim() };
  }
  return lowest;
};

for (const scheme of ['light', 'dark']) {
  test(`follows the system into ${scheme}, with enough contrast on every kind of page`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ['/', '/posts/', `/posts/${lead.name}/`, '/no-such-page']) {
      await page.goto(address('full', path));
      const lowest = await page.evaluate(lowestContrast);
      expect(lowest.ratio, `${path}: "${lowest.text}"`).toBeGreaterThanOrEqual(4.5);
    }
    const background = await page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor);
    expect(background).toBe(scheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(19, 19, 19)');
  });
}

test('a bad link gets a "not found" page that leads back', async ({ page }) => {
  const response = await page.goto(address('full', '/no-such-page'));
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  await expect(page.getByRole('navigation')).toBeVisible();
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page).toHaveURL(address('full', '/'));
});

test('every page has the address, LinkedIn and GitHub at its foot, in that order', async ({ page }) => {
  for (const path of ['/', '/posts/', `/posts/${lead.name}/`, '/no-such-page']) {
    await page.goto(address('full', path));
    const links = page.getByRole('contentinfo').getByRole('link');
    await expect(links).toHaveText(['joe@joecwallace.com', 'LinkedIn', 'GitHub']);
    await expect(links.nth(0)).toHaveAttribute('href', 'mailto:joe@joecwallace.com');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://www.linkedin.com/in/joecwallace/');
    await expect(links.nth(2)).toHaveAttribute('href', 'https://github.com/joecwallace');
  }
});

test('the nav stays on screen as the page scrolls', async ({ page }) => {
  await page.goto(address('full', '/posts/'));
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Contact' })).toBeInViewport();
});

test('a small photo appears in the nav once the large one has scrolled away', async ({ page }, info) => {
  await page.setViewportSize({ ...page.viewportSize(), height: 500 });
  await page.goto(address('full'));
  const banner = page.getByRole('banner');
  const small = banner.locator('img');
  const name = banner.getByText('Joe C. Wallace, III');
  await expect(small).toBeHidden();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(small).toBeVisible();
  await expect.poll(async () => (await small.boundingBox()).width).toBe(46);
  // On a phone it takes the name's place, and the link is still named for screen readers.
  if (info.project.name.endsWith('phone')) {
    await expect.poll(async () => (await name.boundingBox()).width).toBeLessThanOrEqual(1);
  } else {
    await expect.poll(async () => (await name.boundingBox()).width).toBeGreaterThan(100);
  }
  await expect(banner.getByRole('link', { name: 'Joe C. Wallace, III' })).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await expect(small).toBeHidden();
});

test('prints as black on white, without the nav', async ({ page, browserName }) => {
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  await page.goto(address('full', `/posts/${lead.name}/`));
  await expect(page.getByRole('navigation')).toBeHidden();
  const colors = await page.locator('body, main p, pre, pre span, time').evaluateAll((all) =>
    all.map((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]),
  );
  expect(colors.length).toBeGreaterThan(5);
  for (const [color, background] of colors) {
    expect(color).toBe('rgb(0, 0, 0)');
    expect(background).toBe('rgb(255, 255, 255)');
  }
});

test('the photo is served exactly as it is in the content folder', async ({ request }) => {
  const served = await (await request.get(address('full', '/photo.jpg'))).body();
  expect(served.equals(readFileSync(new URL('./made-up/photo.jpg', import.meta.url)))).toBe(true);
});
