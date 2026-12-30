import { expect, test } from '@playwright/test';
import { featuredPosts, writingPosts } from './made-up/content.mjs';
import { address } from './sites.mjs';

const all = [...writingPosts(), ...featuredPosts(4)];
const ORIGIN = 'https://joecwallace.com';
// From issue #7, as typed there.
const SENTENCE =
  'I lead engineering teams, teach them to thrive, and bring them to the forefront of practical AI - both in how they work and in the products they build.';

/** The feed as a feed reader would see it. */
async function feed(page, site = 'full') {
  await page.goto(address(site, '/posts/'));
  return page.evaluate(async () => {
    const response = await fetch('/rss.xml');
    const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
    const text = (node, name) => node.querySelector(`:scope > ${name}`)?.textContent;
    const channel = xml.querySelector('rss > channel');
    return {
      title: text(channel, 'title'),
      link: text(channel, 'link'),
      description: text(channel, 'description'),
      items: [...channel.querySelectorAll(':scope > item')].map((item) => ({
        title: text(item, 'title'),
        date: new Date(text(item, 'pubDate')).toISOString().slice(0, 10),
        summary: text(item, 'description'),
        link: text(item, 'link'),
      })),
    };
  });
}

test('the feed lists every Post, newest first, with title, date, Summary and link', async ({ page }) => {
  const { title, items } = await feed(page);
  expect(title).toBe('Joe C. Wallace, III');
  expect(items).toEqual(all.map(({ name, video, ...post }) => ({ ...post, link: `${ORIGIN}/posts/${name}/` })));
});

test('the feed links to the addresses that the Posts page links to, and each one exists', async ({ page }) => {
  const { items } = await feed(page);
  const listed = await page.getByRole('main').getByRole('link').filter({ hasText: 'Made-up' }).evaluateAll((links) =>
    links.map((link) => link.getAttribute('href')),
  );
  expect(items.map((item) => item.link)).toEqual(listed.map((href) => ORIGIN + href));
  for (const href of listed) {
    expect((await page.request.get(address('full', href), { maxRedirects: 0 })).status(), href).toBe(200);
  }
});

test('the feed describes itself with the introduction sentence', async ({ page }) => {
  expect((await feed(page)).description).toBe(SENTENCE);
});

const PAGES = ['/', '/posts/', '/posts/made-up-alpha/', '/no-such-page'];

test('every page tells feed readers where the feed is', async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(address('full', path));
    const tag = page.locator('head link[rel="alternate"][type="application/rss+xml"]');
    await expect(tag, path).toHaveAttribute('href', '/rss.xml');
  }
});

test('only the Posts page links to the feed where it can be seen', async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(address('full', path));
    const link = page.locator('body a[href$="rss.xml"]');
    if (path !== '/posts/') {
      await expect(link, path).toHaveCount(0);
      continue;
    }
    await expect(link).toBeVisible();
    await expect(link).toHaveAccessibleName('RSS feed');
  }
});
