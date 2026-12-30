// The Makeovers that ship, and the limits every Mode has to meet, on every kind of page.
import { expect, test } from '@playwright/test';
import { address } from './sites.mjs';

const MAKEOVERS = ['Terminal', 'Desktop', 'Transit', 'Arcade'];
const PAGES = { 'home page': '/', Post: '/posts/made-up-alpha/', 'Posts page': '/posts/', '"not found" page': '/no-such-page' };

const onPhone = (info) => info.project.name.endsWith('phone');
const style = (locator, property) =>
  locator.evaluate((el, property) => getComputedStyle(el).getPropertyValue(property), property);
const background = async (page) =>
  `${await style(page.locator('html'), 'background-color')} ${await style(page.locator('body'), 'background-color')}`;

/** Opens a page in a Mode, as a visitor who had picked it before. */
async function visit(page, mode, path = '/') {
  await page.goto(address('full', '/posts/'));
  await page.evaluate(
    ([mode, makeover]) => {
      localStorage.setItem('mode', mode);
      if (makeover) localStorage.setItem('makeover', mode);
    },
    [mode, MAKEOVERS.some((name) => name.toLowerCase() === mode)],
  );
  await page.goto(address('full', path));
  await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
  await page.evaluate(() => document.fonts.ready);
}

test('the menu has all four, each row styled like its Makeover', async ({ page }, info) => {
  await page.goto(address('full'));
  const banner = page.getByRole('banner');
  const open = () => banner.getByRole('button', { name: onPhone(info) ? /^Mode: / : 'More Modes' }).click();
  await open();
  const rows = MAKEOVERS.map((name) => page.getByRole('menuitemradio', { name, exact: true }));
  const looks = [];
  for (const row of rows) looks.push(`${await style(row, 'background-color')} ${await style(row, 'color')}`);
  expect(new Set(looks).size).toBe(4);

  for (const [i, name] of MAKEOVERS.entries()) {
    if (i) await open();
    await rows[i].click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', name.toLowerCase());
    // The page takes on a color its row showed.
    await open();
    const shown = [await style(rows[i], 'background-color'), await style(rows[i], 'border-top-color')];
    const body = await background(page);
    expect(shown.filter((color) => body.includes(color)), name).not.toEqual([]);
    await page.keyboard.press('Escape');
  }
});

const MODES = ['light', 'auto', 'dark', ...MAKEOVERS.map((name) => name.toLowerCase())];

/**
 * Every piece of text on the page, and every decoration, whose contrast with what's behind it is too low. Behind
 * it is the nearest solid color, or any color of a gradient or pattern on the way there.
 */
const tooFaint = (page) =>
  page.evaluate(() => {
    const parse = (color) => {
      const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
      return { r, g, b, a };
    };
    const luminance = ({ r, g, b }) => {
      const [R, G, B] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * R + 0.7152 * G + 0.0722 * B;
    };
    const ratio = (one, two) => {
      const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a);
      return (light + 0.05) / (dark + 0.05);
    };
    const patterns = (style) =>
      style.backgroundImage === 'none' ? [] : (style.backgroundImage.match(/rgba?\([^)]*\)/g) ?? []).map(parse);
    const behind = (el) => {
      const colors = [];
      for (let at = el; at; at = at.parentElement) {
        const style = getComputedStyle(at);
        colors.push(...patterns(style).filter((c) => c.a > 0));
        const solid = parse(style.backgroundColor);
        if (solid.a === 1) return [...colors, solid];
      }
      return [...colors, { r: 255, g: 255, b: 255 }];
    };
    const faint = [];
    const check = (el, style, text, own = []) => {
      const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && style.fontWeight >= 700);
      const solid = parse(style.backgroundColor);
      const backgrounds = own.length ? own : solid.a === 1 ? [solid] : behind(el);
      const worst = Math.min(...backgrounds.map((bg) => ratio(parse(style.color), bg)));
      if (worst < (large ? 3 : 4.5)) faint.push(`${el.tagName.toLowerCase()}.${el.className} "${text.slice(0, 30)}" ${worst.toFixed(2)}`);
    };
    for (const el of document.body.querySelectorAll('*')) {
      if (!el.checkVisibility() || el.closest('.drop[hidden]')) continue;
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
      if (text) check(el, getComputedStyle(el), text);
      // Firefox reports an image's alt text as its pseudo-element's content.
      for (const pseudo of el.tagName === 'IMG' ? [] : ['::before', '::after']) {
        const style = getComputedStyle(el, pseudo);
        const said = /^"(.*?)"/.exec(style.content)?.[1]?.trim();
        if (said) check(el, style, said, patterns(style).filter((c) => c.a > 0));
      }
    }
    return faint;
  });

/** Controls and focus outlines that are too faint against what's around them: less than 3:1. */
const faintOutlines = async (page) => {
  const faint = [];
  // A key press first, so focus by script counts as focus by keyboard.
  await page.keyboard.press('Shift');
  const all = page.locator('.top :is(a, button, input), main :is(a, button), footer a');
  for (const el of await all.all()) {
    if (!(await el.isVisible())) continue;
    await el.focus();
    const found = await el.evaluate((el) => {
      const rgb = (color) => color.match(/[\d.]+/g).map(Number);
      const luminance = (color) => {
        const [R, G, B] = rgb(color).slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * R + 0.7152 * G + 0.0722 * B;
      };
      const outlined = el.matches('input') ? el.nextElementSibling : el;
      let at = outlined.parentElement;
      while (at && (rgb(getComputedStyle(at).backgroundColor)[3] ?? 1) < 1) at = at.parentElement;
      const style = getComputedStyle(outlined);
      const [one, two] = [luminance(style.outlineColor), luminance(at ? getComputedStyle(at).backgroundColor : 'rgb(255,255,255)')].sort((a, b) => b - a);
      const ratio = (one + 0.05) / (two + 0.05);
      return style.outlineStyle === 'none' || ratio < 3 ? `${el.tagName} "${el.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)}` : '';
    });
    if (found) faint.push(found);
  }
  return faint;
};

for (const mode of MODES) {
  test.describe(mode, () => {
    for (const [kind, path] of Object.entries(PAGES)) {
      test(`${kind}: text, decorations and focus outlines have enough contrast`, async ({ page }) => {
        await visit(page, mode, path);
        expect(await tooFaint(page)).toEqual([]);
        expect(await faintOutlines(page)).toEqual([]);
      });
    }

    test('the open menu has enough contrast', async ({ page }, info) => {
      await visit(page, mode);
      await page.getByRole('banner').getByRole('button', { name: onPhone(info) ? /^Mode: / : 'More Modes' }).click();
      await expect(page.getByRole('menu')).toBeVisible();
      expect(await tooFaint(page)).toEqual([]);
    });
  });
}

/** The most characters on any line of the Post's long paragraphs. */
const longestLine = (page) =>
  page.locator('.body > p').evaluateAll((all) =>
    Math.max(
      ...all.map((p) => {
        const lines = new Map();
        const range = document.createRange();
        const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        for (let node; (node = walk.nextNode()); ) {
          for (let i = 0; i < node.length; i++) {
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const box = range.getClientRects()[0];
            if (box?.width) lines.set(Math.round(box.bottom / 8), (lines.get(Math.round(box.bottom / 8)) ?? 0) + 1);
          }
        }
        return Math.max(...lines.values());
      }),
    ),
  );

/** The smallest text in a Post, in pixels. */
const smallestText = (page) =>
  page.locator('main .post').evaluate((post) =>
    Math.min(
      ...[...post.querySelectorAll('h1, time, .body *')]
        .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
        .map((el) => parseFloat(getComputedStyle(el).fontSize)),
    ),
  );

/** The nav and what's in it, all on screen after scrolling to the end. */
async function expectNavOnScreen(page, width) {
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const banner = await page.getByRole('banner').boundingBox();
  expect(banner.y, `nav top at ${width}px`).toBeGreaterThanOrEqual(0);
  expect(banner.height, `nav height at ${width}px`).toBeLessThan(90);
  const items = await page.locator('.top').locator('a:visible, label:visible, button:visible').evaluateAll((all) =>
    all.filter((el) => !el.closest('.drop')).map((el) => ({ text: el.textContent.trim(), ...el.getBoundingClientRect().toJSON() })),
  );
  for (const box of items) {
    expect(box.left, `${box.text} at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(box.right, `${box.text} at ${width}px`).toBeLessThanOrEqual(width);
    expect(box.top, `${box.text} at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(box.bottom, `${box.text} at ${width}px`).toBeLessThanOrEqual(banner.y + banner.height);
  }
  // Nothing in the nav sits on top of anything else in it.
  for (const [i, one] of items.entries()) {
    for (const two of items.slice(i + 1)) {
      const apart = one.right <= two.left + 0.5 || two.right <= one.left + 0.5;
      expect(apart, `${one.text} and ${two.text} at ${width}px`).toBe(true);
    }
  }
}

for (const mode of MODES) {
  test.describe(mode, () => {
    test('Post text is at least 16px, in lines of about 66 characters at most', async ({ page }, info) => {
      for (const width of onPhone(info) ? [320, 390] : [720, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await visit(page, mode, PAGES.Post);
        expect(await smallestText(page), `at ${width}px`).toBeGreaterThanOrEqual(16);
        expect(await longestLine(page), `at ${width}px`).toBeLessThanOrEqual(75);
      }
    });

    test('no page scrolls sideways, and the nav stays on screen', async ({ page }, info) => {
      for (const width of onPhone(info) ? [320, 390, 700] : [720, 860, 1280]) {
        await page.setViewportSize({ width, height: 600 });
        for (const [kind, path] of Object.entries(PAGES)) {
          await visit(page, mode, path);
          const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(await over(), `${kind} at ${width}px`).toBeLessThanOrEqual(0);
          await expectNavOnScreen(page, width);
        }
      }
    });
  });
}

/** How long, in milliseconds, each animation and transition on the page will have run when it stops. */
const motion = (page) =>
  page.evaluate(() => document.getAnimations().map((animation) => animation.effect.getComputedTiming().endTime));

for (const mode of MODES) {
  test.describe(mode, () => {
    for (const [kind, path] of Object.entries(PAGES)) {
      test(`${kind}: motion stops within five seconds, and there is none in a Post`, async ({ page }) => {
        await visit(page, mode, path);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const running = await motion(page);
        if (kind === 'Post') expect(running).toEqual([]);
        else for (const end of running) expect(end).toBeLessThanOrEqual(5000);
      });

      test(`${kind}: no motion at all with reduced motion`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await visit(page, mode, path);
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        expect(await motion(page)).toEqual([]);
      });

      test(`${kind}: the words and their order are those of Light`, async ({ page }) => {
        // What's read on screen and to a screen reader, leaving out the Mode control, which names the Mode.
        const words = async (mode) => {
          await visit(page, mode, path);
          const read = [];
          for (const part of ['.who', 'main', 'footer']) {
            read.push(await page.locator(part).innerText(), await page.locator(part).ariaSnapshot());
          }
          return read;
        };
        const plain = await words('light');
        expect(await words(mode)).toEqual(plain);
      });

      test(`${kind}: images and video are untouched, and uncropped`, async ({ page }) => {
        await visit(page, mode, path);
        for (const image of await page.locator('img:not(.mini)').all()) {
          await image.scrollIntoViewIfNeeded();
          await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
          const found = await image.evaluate((img) => {
            const changed = [];
            for (let at = img; at; at = at.parentElement) {
              const style = getComputedStyle(at);
              for (const property of ['filter', 'mixBlendMode', 'clipPath', 'maskImage', 'backdropFilter']) {
                if (style[property] && !['none', 'normal'].includes(style[property])) changed.push(property);
              }
              if (style.opacity !== '1') changed.push('opacity');
            }
            if (getComputedStyle(img).imageRendering !== 'auto') changed.push('image-rendering');
            const box = img.getBoundingClientRect();
            return { changed, stretch: box.width / box.height / (img.naturalWidth / img.naturalHeight), wide: box.right - innerWidth };
          });
          expect(found.changed).toEqual([]);
          expect(found.stretch).toBeCloseTo(1, 1);
          expect(found.wide).toBeLessThanOrEqual(0);
        }
      });
    }

    test('code has the Mode\'s light or dark colors', async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await visit(page, mode, PAGES.Post);
      const red = await page.locator('.body pre').evaluate((pre) => Number(getComputedStyle(pre).backgroundColor.match(/\d+/)[0]));
      if (['dark', 'terminal', 'arcade'].includes(mode)) expect(red).toBeLessThan(60);
      else expect(red).toBeGreaterThan(200);
    });
  });
}

test.describe('a Post', () => {
  const before = (locator) => locator.evaluate((el) => getComputedStyle(el, '::before').content);
  const font = (locator) => style(locator, 'font-family');
  const title = (page) => page.locator('.post h1');
  const text = (page) => page.locator('.body > p').first();

  test('in Terminal, has its title under a `$ cat` line, and a monospaced body', async ({ page }) => {
    await visit(page, 'terminal', PAGES.Post);
    expect(await before(title(page))).toContain('$ cat');
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Made-up featured post alpha');
    expect(await font(text(page))).toContain('Mono');
  });

  test('in Desktop, is one window with a title bar', async ({ page }) => {
    await visit(page, 'desktop', PAGES.Post);
    const post = page.locator('.post');
    expect(await style(post, 'border-top-style')).toBe('solid');
    expect(await post.evaluate((el) => getComputedStyle(el, '::before').backgroundImage)).toContain('linear-gradient');
  });

  test('in Transit, has a line down the margin with section headings as stations', async ({ page }) => {
    await visit(page, 'transit', PAGES.Post);
    const line = await page.locator('main').evaluate((main) => {
      const style = getComputedStyle(main, '::before');
      return { middle: main.getBoundingClientRect().left + parseFloat(style.left) + parseFloat(style.width) / 2 };
    });
    const heading = page.locator('.body h2');
    const station = await heading.evaluate((h2) => {
      const style = getComputedStyle(h2, '::before');
      return { middle: h2.getBoundingClientRect().left + parseFloat(style.left) + parseFloat(style.width) / 2, round: style.borderTopLeftRadius };
    });
    expect(station.round).toBe('50%');
    expect(Math.abs(station.middle - line.middle)).toBeLessThanOrEqual(1);
  });

  test('in Arcade, has the pixel font for its title only, on a solid panel over the stars', async ({ page }) => {
    await visit(page, 'arcade', PAGES.Post);
    expect(await font(title(page))).toContain('Press Start 2P');
    for (const part of await page.locator('.post time, .body *').all()) expect(await font(part)).not.toContain('Press Start 2P');
    expect(await style(page.locator('html'), 'background-image')).toContain('radial-gradient');
    expect(await style(page.locator('.post'), 'background-color')).toMatch(/^rgb\(/);
  });
});

test('in Desktop, each window of the home page is titled for what it holds', async ({ page }) => {
  await visit(page, 'desktop');
  for (const [part, name] of [['.intro', 'intro.txt'], ['.lead', 'post.txt'], ['.writing', 'notes']]) {
    expect(await page.locator(part).evaluate((el) => getComputedStyle(el, '::before').content), part).toContain(name);
  }
});

test('the fonts all come from the site itself', async ({ page }) => {
  const fonts = [];
  page.on('request', (request) => request.resourceType() === 'font' && fonts.push(new URL(request.url()).origin));
  for (const name of MAKEOVERS) await visit(page, name.toLowerCase(), PAGES.Post);
  expect(fonts.length).toBeGreaterThan(0);
  expect([...new Set(fonts)]).toEqual([address('full', '')]);
});

test('printing ignores the Makeovers', async ({ page }) => {
  const printed = async (mode) => {
    await page.emulateMedia({ media: 'screen' });
    await visit(page, mode, PAGES.Post);
    await page.emulateMedia({ media: 'print' });
    // Print uses the base font, which the Makeover may not have loaded yet.
    await page.evaluate(() => (document.body.offsetHeight, document.fonts.ready));
    return page.evaluate(() =>
      [...document.querySelectorAll('html, body, body *')]
        .filter((el) => !el.closest('.top') && el.checkVisibility())
        .map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          const look = (pseudo) => {
            const style = getComputedStyle(el, pseudo);
            return [style.color, style.backgroundColor, style.backgroundImage, style.fontFamily, style.fontSize, style.borderTopWidth, style.content].join();
          };
          return [el.tagName, look(), look('::before'), look('::after'), ...[x, y, width, height].map(Math.round)].join(' ');
        }),
    );
  };
  const plain = await printed('light');
  for (const name of MAKEOVERS) expect(await printed(name.toLowerCase()), name).toEqual(plain);
});
