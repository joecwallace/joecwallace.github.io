// A Post's video: a still frame until someone presses play, then the video in place.
import { expect, test } from '@playwright/test';
import { featuredPosts } from './made-up/content.mjs';
import { address } from './sites.mjs';

const [lead] = featuredPosts(2);
const media = (post, file) => address('full', `/posts/${post.name}/${file}`);
const playButton = (scope) => scope.getByRole('button', { name: /^Play video/ });

/** The addresses the page asks for that belong to a video. */
function videoRequests(page) {
  const asked = [];
  page.on('request', (request) => {
    if (/\/(video\.mp4|still\.jpg|captions\.vtt)$/.test(request.url())) asked.push(request.url());
  });
  return asked;
}

test('before play there is a still frame, a play button and the running time, and nothing else is requested', async ({ page }) => {
  const asked = videoRequests(page);
  await page.goto(address('full', `/posts/${lead.name}/`));
  const button = playButton(page.getByRole('main'));
  await expect(button).toHaveAccessibleName(`Play video, 0:03: ${lead.title}`);
  await expect(button).toContainText('0:03');
  await expect.poll(() => button.locator('img').evaluate((img) => img.naturalWidth)).toBe(320);
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([media(lead, 'still.jpg')]);
});

test('pressing play plays it in place, with sound, normal controls and captions', async ({ page }) => {
  await page.goto(address('full', `/posts/${lead.name}/`));
  const main = page.getByRole('main');
  const before = await playButton(main).boundingBox();
  await playButton(main).click();
  const video = main.locator('video');
  await expect(video).toHaveJSProperty('controls', true);
  await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0.3);
  await expect(video).toHaveJSProperty('muted', false);
  await expect(video).toBeFocused();
  await expect(playButton(main)).toHaveCount(0);
  const after = await video.boundingBox();
  expect([after.x, after.width, after.height]).toEqual([before.x, before.width, before.height]);
  await expect
    .poll(() =>
      video.evaluate((v) => {
        const [track] = v.textTracks;
        return track && [track.kind, track.mode, track.cues?.[0]?.text];
      }),
    )
    .toEqual(['captions', 'showing', 'A made-up caption.']);
  await expect(page).toHaveURL(address('full', `/posts/${lead.name}/`));
});

for (const [which, i] of [['the Lead Post', 0], ['another Featured Post', 1]]) {
  test(`plays on the home page in ${which}`, async ({ page }) => {
    const asked = videoRequests(page);
    const post = featuredPosts(2)[i];
    await page.goto(address('full'));
    const article = page.getByRole('article').nth(i);
    await article.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    expect(asked.filter((url) => !url.endsWith('/still.jpg'))).toEqual([]);
    // By keyboard, too.
    await playButton(article).press('Enter');
    const video = article.locator('video');
    await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0.3);
    await expect(page.locator('video')).toHaveCount(1);
    expect(asked).toContain(media(post, 'video.mp4'));
    await expect(page).toHaveURL(address('full'));
  });
}

test('a Lead Post without a video has no player, and another Featured Post still does', async ({ page }) => {
  await page.goto(address('three'));
  const posts = page.getByRole('article');
  await expect(playButton(posts.nth(0))).toHaveCount(0);
  await expect(playButton(posts.nth(1))).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the still frame is a link to the video file', async ({ page }) => {
    await page.goto(address('full', `/posts/${lead.name}/`));
    const link = page.getByRole('main').getByRole('link', { name: `Play video, 0:03: ${lead.title}` });
    await expect(link).toHaveAttribute('href', `/posts/${lead.name}/video.mp4`);
    await expect(link).toContainText('0:03');
  });
});

test('paper gets the still frame, without a play button', async ({ page }) => {
  await page.emulateMedia({ media: 'print' });
  await page.goto(address('full', `/posts/${lead.name}/`));
  await expect(page.locator('.player img')).toBeVisible();
  await expect(page.locator('.player .play')).toBeHidden();
});
