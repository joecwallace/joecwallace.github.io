import { gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { INTRODUCTION_SENTENCE, NAME } from '../src/site.mjs';

const POST = '/posts/made-up-video/';

test('the real site builds, and its introduction has the sentence that describes the site', async ({ page }) => {
  await page.goto('http://localhost:4402/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nice to see you');
  await expect(page.getByRole('main')).toContainText(INTRODUCTION_SENTENCE);
});

test('the home page shows the photo, the Featured Post and recent Writing', async ({ page }) => {
  await page.goto('/');
  const photo = page.getByRole('main').getByRole('img', { name: NAME });
  expect(await photo.evaluate((img) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
  await expect(page.getByRole('article').getByRole('link')).toHaveAttribute('href', POST);
  await expect(page.getByRole('region', { name: 'Writing' }).getByRole('link')).toHaveText('Made-up note');
});

test('the Posts page and the feed list every Post, newest first', async ({ page, request }) => {
  await page.goto('/posts/');
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Made-up note', 'Made-up post with a video']);
  const feed = await (await request.get('/rss.xml')).text();
  expect([...feed.matchAll(/<item>.*?<link>(.*?)<\/link>/gs)].map(([, link]) => link)).toEqual([
    'https://joecwallace.com/posts/made-up-note/',
    `https://joecwallace.com${POST}`,
  ]);
});

test('a Post shows its date, its image, and its text as typed', async ({ page }) => {
  await page.goto(POST);
  await expect(page.getByText('January 2, 2026')).toBeVisible();
  await expect(page.getByText('It has "straight quotes" - and a spaced hyphen - which stay as typed.')).toBeVisible();
  const image = page.getByRole('img', { name: 'A made-up diagram' });
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
});

test('a video plays, with captions', async ({ page }) => {
  await page.goto(POST);
  const video = page.locator('video');
  await video.evaluate((video) => {
    video.muted = true;
    return video.play();
  });
  await expect.poll(() => video.evaluate((video) => video.currentTime)).toBeGreaterThan(0);
  await expect.poll(() => video.evaluate((video) => video.textTracks[0].cues?.length)).toBe(1);
});

test('the Mode changes the colors, and lasts', async ({ page }) => {
  await page.goto('/');
  const mode = (name) => page.getByRole('radio', { name });
  await expect(mode('Auto')).toBeChecked();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await mode('Dark').click();
  await page.goto('/posts/');
  await expect(mode('Dark')).toBeChecked();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(19, 19, 19)');

  // On a phone they're in a menu.
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(mode('Light')).toBeHidden();
  await page.getByRole('button', { name: 'Mode: Dark' }).click();
  await mode('Light').click();
  await expect(mode('Light')).toBeHidden();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('Contact copies the address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  for (const place of ['banner', 'contentinfo']) {
    await page.goto('/');
    await page.evaluate(() => navigator.clipboard.writeText(''));
    await page.getByRole(place).getByRole('link', { name: 'Contact' }).click();
    await expect(page.getByRole('status')).toHaveText('Copied joe@joecwallace.com');
    await expect(page.getByRole('status')).toBeInViewport();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('joe@joecwallace.com');
  }
});

test('every page fits a small phone, with no sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['/', '/posts/', POST, '/no-such-page']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});

test('analytics count visits, videos and Modes on the published site only, without cookies', async ({ page, context }) => {
  // Every request is answered here, so none leaves the machine.
  const cors = { 'access-control-allow-origin': 'https://joecwallace.com', 'access-control-allow-credentials': 'true' };
  const asked = [];
  const sent = [];
  await context.route('https://joecwallace.com/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    await route.fulfill({ response: await route.fetch({ url: `http://localhost:4401${pathname}` }) });
  });
  await context.route('https://posthog.test/**', async (route) => {
    asked.push(route.request().url());
    const body = route.request().postDataBuffer();
    if (new URL(route.request().url()).pathname === '/e/') {
      const data = JSON.parse(body[0] === 0x1f ? gunzipSync(body) : body);
      sent.push(...(data.batch ?? [data].flat()));
    }
    await route.fulfill({ json: {}, headers: cors });
  });
  // The library drops events from browsers that say they're automated.
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
    if (location.search === '?dnt') Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' });
  });
  const published = `https://joecwallace.com${POST}`;

  for (const quiet of [POST, `${published}?dnt`]) {
    await page.goto(quiet, { waitUntil: 'networkidle' });
    expect(asked, quiet).toEqual([]);
  }

  await page.goto(published);
  await page.locator('video').evaluate((video) => video.dispatchEvent(new Event('play')));
  await page.getByRole('radio', { name: 'Dark' }).click();
  const named = (name) => sent.filter(({ event }) => event === name).map(({ properties }) => properties);
  await expect.poll(() => named('$pageview').length, { timeout: 10_000 }).toBe(1);
  await expect.poll(() => named('video played').map(({ post }) => post), { timeout: 10_000 }).toEqual(['made-up-video']);
  await expect.poll(() => named('mode picked').map(({ mode }) => mode)).toEqual(['dark']);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)])).toEqual([['mode'], []]);
});
