// What's sent to PostHog. Every request is answered here, so none leaves the machine.
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { address, STAND_INS } from './sites.mjs';

const PUBLISHED = 'https://joecwallace.com';
const HOST = 'https://posthog.test';

/** The events in the body of a request, however posthog-js packed it. */
function eventsIn(request) {
  let body = request.postDataBuffer();
  if (!body) return [];
  if (body[0] === 0x1f && body[1] === 0x8b) body = gunzipSync(body);
  let text = body.toString();
  if (text.startsWith('data=')) text = decodeURIComponent(text.slice(5));
  if (!/^[[{]/.test(text)) text = Buffer.from(text, 'base64').toString();
  const data = JSON.parse(text);
  return [data.batch ?? data].flat();
}

/**
 * Answers every request the browser makes. The published site is served from a built one, PostHog's host is a
 * stand-in that keeps what it's sent, and anything else is refused.
 */
async function intercept(context, { site = 'analytics', blocked = false, config = {} } = {}) {
  const posthog = { requests: [], events: [] };
  const local = address(site, '');
  // The library drops events from browsers that say they're automated.
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
  });
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    // WebKit's video controls load their own pictures from `blob:` addresses, which never leave the machine.
    if (url.origin === local || url.protocol === 'blob:') return route.continue();
    if (url.origin === PUBLISHED) {
      const response = await route.fetch({ url: local + url.pathname + url.search, maxRedirects: 0 });
      return route.fulfill({ response });
    }
    if (url.origin !== HOST) return route.abort();
    posthog.requests.push(url.pathname);
    if (blocked) return route.abort();
    const headers = { 'access-control-allow-origin': PUBLISHED, 'access-control-allow-credentials': 'true' };
    if (url.pathname.startsWith('/static/')) {
      // The library's own lazy scripts, from the installed package.
      const file = new URL(`../node_modules/posthog-js/dist/${url.pathname.split('/').at(-1)}`, import.meta.url);
      return route.fulfill({ headers, contentType: 'text/javascript', body: await readFile(file) });
    }
    posthog.events.push(...eventsIn(request));
    // The project's settings, as PostHog would answer them.
    const answer = url.pathname.endsWith('/config') ? { autocapture_opt_out: false, ...config } : {};
    return route.fulfill({ headers, contentType: 'application/json', body: JSON.stringify(answer) });
  });
  posthog.named = (name) => posthog.events.filter((event) => event.event === name);
  return posthog;
}

/** Long enough for the library to have sent anything it was going to: it batches for 3 seconds. */
const settle = (page) => page.waitForTimeout(4000);

test('the published site sends a page view, and sets no cookies and stores nothing', async ({ page, context }) => {
  const posthog = await intercept(context);
  await page.goto(`${PUBLISHED}/`);
  await expect.poll(() => posthog.named('$pageview').length, { timeout: 10_000 }).toBe(1);
  const [view] = posthog.named('$pageview');
  expect(view.properties.token).toBe('phc_made_up');
  expect(view.properties.$cookieless_mode).toBe(true);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)])).toEqual([[], []]);
});

test('a local preview sends nothing, even with the settings filled in', async ({ page, context }) => {
  const posthog = await intercept(context);
  await page.goto(address('analytics'));
  await settle(page);
  expect(posthog.requests).toEqual([]);
});

// How each browser says Do Not Track. The library's own `respect_dnt` does nothing in cookieless mode.
test('nothing is sent for a visitor whose browser sends Do Not Track', async ({ page, context }) => {
  const posthog = await intercept(context);
  await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' }));
  await page.goto(`${PUBLISHED}/`);
  await settle(page);
  expect(posthog.requests).toEqual([]);
});

test('with the settings blank, the published site sends nothing', async ({ page, context }) => {
  const posthog = await intercept(context, { site: 'full' });
  const asked = [];
  page.on('request', (request) => asked.push(new URL(request.url()).origin));
  await page.goto(`${PUBLISHED}/`);
  await settle(page);
  expect(posthog.requests).toEqual([]);
  expect([...new Set(asked)]).toEqual([PUBLISHED]);
});

test('starting a video sends one event, which says which video', async ({ page, context }) => {
  const posthog = await intercept(context);
  await page.goto(`${PUBLISHED}/`);
  await expect.poll(() => posthog.named('$pageview').length).toBe(1);
  const article = page.getByRole('article').nth(1);
  await article.getByRole('button', { name: /^Play video/ }).click();
  const video = article.locator('video');
  await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0.3);
  // Pausing and going on is not another start.
  await video.evaluate(async (v) => {
    v.pause();
    await v.play();
  });
  await settle(page);
  expect(posthog.named('video played').map((event) => event.properties.post)).toEqual(['made-up-bravo']);
});

const onPhone = (info) => info.project.name.endsWith('phone');
const radio = (page, name) => page.getByRole('radiogroup', { name: 'Mode' }).getByRole('radio', { name, exact: true });
const picked = (posthog) => posthog.named('mode picked').map((event) => event.properties.mode);

/** Opens the published home page, once the library has started. */
async function visit(page, posthog) {
  await page.goto(`${PUBLISHED}/`);
  await expect.poll(() => posthog.named('$pageview').length).toBe(1);
}

test('picking a Mode sends one event, which says which Mode', async ({ page, context }, info) => {
  const posthog = await intercept(context);
  await visit(page, posthog);
  const banner = page.getByRole('banner');
  if (onPhone(info)) {
    await banner.getByRole('button', { name: /^Mode: / }).tap();
    await page.getByRole('menuitemradio', { name: 'Dark', exact: true }).tap();
  } else {
    await radio(page, 'Dark').click();
  }
  await expect.poll(() => picked(posthog)).toEqual(['dark']);
  await banner.getByRole('button', { name: onPhone(info) ? /^Mode: / : 'More Modes' }).click();
  await page.getByRole('menuitemradio', { name: STAND_INS[0].name }).click();
  await expect.poll(() => picked(posthog)).toEqual(['dark', STAND_INS[0].id]);
});

test('moving through the Modes with the arrow keys counts as one pick, of where it ended', async ({ page, context }, info) => {
  test.skip(onPhone(info));
  const posthog = await intercept(context);
  await visit(page, posthog);
  await radio(page, 'Auto').focus();
  for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowLeft', 'Home', 'End']) await page.keyboard.press(key);
  await settle(page);
  expect(picked(posthog)).toEqual([]);
  await page.keyboard.press('Tab');
  await expect.poll(() => picked(posthog)).toEqual(['dark']);
});

test('a pick still counts when the page is left straight from the Mode control', async ({ page, context }, info) => {
  test.skip(onPhone(info));
  const posthog = await intercept(context);
  // What's sent as a page is left goes by beacon, which not every browser lets a test read. Send it the usual way.
  await context.addInitScript(() => {
    Navigator.prototype.sendBeacon = (url, data) => {
      data.arrayBuffer().then((body) => fetch(url, { method: 'POST', body }));
      return true;
    };
  });
  await visit(page, posthog);
  await radio(page, 'Auto').focus();
  await page.keyboard.press('ArrowRight');
  // What a browser does on the way out, without going, so the request can finish.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
  await expect.poll(() => picked(posthog)).toEqual(['dark']);
});

test('clicks, heatmaps and dead clicks are sent, and session replay stays off', async ({ page, context }) => {
  // A project with replay on and the rest off: the site's own settings win on replay, heatmaps and dead clicks.
  const config = { sessionRecording: { endpoint: '/s/' }, heatmaps: false, captureDeadClicks: false };
  const posthog = await intercept(context, { config });
  await visit(page, posthog);
  // The library fetches its dead click watcher after it starts.
  await expect.poll(() => posthog.requests.some((path) => path.endsWith('/dead-clicks-autocapture.js'))).toBe(true);
  await settle(page);
  // A click that does nothing. On the photo, because one on text can move the cursor, which counts as something.
  // Held down as a person would: pressing anywhere tidies the Mode menu away, and a change to the page in the same
  // millisecond as the click would count as the click doing something.
  const photo = page.getByRole('main').locator('.photo');
  await photo.click({ delay: 100 });
  await expect.poll(() => posthog.named('$dead_click').length, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.getByRole('banner').getByRole('link', { name: 'Contact' }).click();
  await expect.poll(() => posthog.named('$autocapture').length).toBeGreaterThan(0);
  // Heatmap data goes with the next event, or as the page is left.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
  await photo.click({ delay: 100 });
  await expect.poll(() => posthog.events.some((event) => event.properties?.$heatmap_data), { timeout: 10_000 }).toBe(true);
  expect(posthog.requests.filter((path) => /record|^\/s\//.test(path))).toEqual([]);
});

test('the library is only fetched once the page has finished loading', async ({ page, context }) => {
  const posthog = await intercept(context);
  const scripts = [];
  page.on('request', (request) => request.resourceType() === 'script' && scripts.push(request.url()));
  // Holding back the photo keeps the page from finishing.
  let release;
  const held = new Promise((done) => (release = done));
  await page.route(`${PUBLISHED}/photo.jpg`, async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto(`${PUBLISHED}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  expect(scripts).toHaveLength(1);
  expect(posthog.requests).toEqual([]);
  release();
  await expect.poll(() => posthog.named('$pageview').length).toBe(1);
  expect(scripts.length).toBeGreaterThan(1);
});

for (const [how, reachesHost, block] of [
  ['its host', true, (context) => intercept(context, { blocked: true })],
  [
    'its script',
    false,
    async (context) => {
      const posthog = await intercept(context);
      await context.route(`${PUBLISHED}/_astro/module.*.js`, (route) => route.abort());
      return posthog;
    },
  ],
]) {
  test(`the site works fully when ${how} is blocked`, async ({ page, context }, info) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const posthog = await block(context);
    await page.goto(`${PUBLISHED}/`);
    if (onPhone(info)) {
      await page.getByRole('banner').getByRole('button', { name: /^Mode: / }).tap();
      await page.getByRole('menuitemradio', { name: 'Dark', exact: true }).tap();
    } else {
      await radio(page, 'Dark').click();
    }
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    const article = page.getByRole('article').first();
    await article.getByRole('button', { name: /^Play video/ }).click();
    await expect.poll(() => article.locator('video').evaluate((v) => v.currentTime)).toBeGreaterThan(0.3);
    await settle(page);
    expect(errors).toEqual([]);
    expect(posthog.requests.length > 0).toBe(reachesHost);
  });
}
