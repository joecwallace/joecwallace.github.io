import { expect, test } from '@playwright/test';
import { featuredPosts } from './made-up/content.mjs';
import { address } from './sites.mjs';

const ORIGIN = 'https://joecwallace.com';
const NAME = 'Joe C. Wallace, III';
// From issue #7, as typed there.
const SENTENCE =
  'I lead engineering teams, teach them to thrive, and bring them to the forefront of practical AI - both in how they work and in the products they build.';
const lead = featuredPosts(1)[0];
const PAGES = ['/', '/posts/', `/posts/${lead.name}/`, '/no-such-page'];

/** What a page tells whoever shows a link to it. */
async function preview(page, path) {
  await page.goto(address('full', path));
  return page.evaluate(() =>
    Object.fromEntries(
      [...document.head.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"], meta[name="description"]')].map(
        (tag) => [tag.getAttribute('property') ?? tag.name, tag.content],
      ),
    ),
  );
}

test("a Post's preview uses its own title and Summary", async ({ page }) => {
  expect(await preview(page, `/posts/${lead.name}/`)).toMatchObject({
    'og:title': lead.title,
    'og:description': lead.summary,
    description: lead.summary,
    'og:url': `${ORIGIN}/posts/${lead.name}/`,
    'og:type': 'article',
  });
});

test("the home page's preview uses the name and the introduction sentence", async ({ page }) => {
  expect(await preview(page, '/')).toMatchObject({
    'og:title': NAME,
    'og:description': SENTENCE,
    description: SENTENCE,
    'og:url': `${ORIGIN}/`,
    'og:type': 'website',
  });
});

test('every page shares one picture, the right size and really there', async ({ page }) => {
  for (const path of PAGES) {
    expect(await preview(page, path), path).toMatchObject({
      'og:image': `${ORIGIN}/preview.png`,
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': NAME,
      'twitter:card': 'summary_large_image',
    });
  }
  const size = await page.evaluate(async () => {
    const image = new Image();
    image.src = '/preview.png';
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  expect(size).toEqual([1200, 630]);
});

test('the picture shows the name and the photo, in black, white and yellow', async ({ page }) => {
  await page.goto(address('full'));
  const { colors, photo } = await page.evaluate(async () => {
    /** Reads the color at a point of an image, given as fractions of its width and height. */
    const pixels = async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      return (x, y) => [...context.getImageData(x * canvas.width, y * canvas.height, 1, 1).data].slice(0, 3);
    };
    const [picture, original] = [await pixels('/preview.png'), await pixels('/photo.jpg')];
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 24);
    const palette = { black: [17, 17, 17], white: [255, 255, 255], yellow: [255, 214, 10] };
    // The photo fills the square on the right, and the name is in what's left of it.
    const left = 1 - 630 / 1200;
    const colors = { black: 0, white: 0, yellow: 0, other: 0 };
    for (let x = 0; x < 190; x++) {
      for (let y = 0; y < 210; y++) {
        const color = picture(((x + 0.5) / 190) * left, (y + 0.5) / 210);
        colors[Object.keys(palette).find((key) => near(color, palette[key])) ?? 'other'] += 1 / (190 * 210);
      }
    }
    const points = [0.25, 0.5, 0.75].flatMap((x) => [0.25, 0.5, 0.75].map((y) => [x, y]));
    const photo = points.map(([x, y]) => near(picture(left + x * (1 - left), y), original(x, y)));
    return { colors, photo };
  });
  expect(colors.black).toBeGreaterThan(0.02);
  expect(colors.white).toBeGreaterThan(0.02);
  expect(colors.yellow).toBeGreaterThan(0.02);
  expect(colors.other).toBeLessThan(0.08);
  expect(photo).toEqual(Array(9).fill(true));
});

test('a preview only points at an address that exists', async ({ page }) => {
  for (const path of PAGES.slice(0, 3)) {
    expect((await preview(page, path))['og:url'], path).toBe(ORIGIN + path);
  }
  expect((await preview(page, '/no-such-page'))['og:url']).toBeUndefined();
});
