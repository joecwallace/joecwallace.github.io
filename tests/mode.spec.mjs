import { expect, test } from '@playwright/test';
import { address, STAND_INS } from './sites.mjs';

const onPhone = (info) => info.project.name.endsWith('phone');
const group = (page) => page.getByRole('banner').getByRole('radiogroup', { name: 'Mode' });
const radio = (page, name) => group(page).getByRole('radio', { name, exact: true });
const background = (page) => page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor);
const more = (page) => page.getByRole('banner').getByRole('button', { name: 'More Modes' });
const menu = (page) => page.getByRole('menu', { name: 'More Modes' });
const item = (page, name) => menu(page).getByRole('menuitemradio', { name, exact: true });
const mode = (page) => page.locator('html').getAttribute('data-mode');
const [ONE, TWO] = STAND_INS;
const WHITE = 'rgb(255, 255, 255)';
const BLACK = 'rgb(19, 19, 19)';

test.describe('the control, on a wide screen', () => {
  test.beforeEach(({}, info) => test.skip(onPhone(info)));

  test('offers Light, Auto and Dark, with Auto the default', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(address('noMakeovers'));
    await expect(group(page).getByRole('radio')).toHaveCount(3);
    await expect(radio(page, 'Auto')).toBeChecked();
    await radio(page, 'Dark').click();
    await expect(radio(page, 'Dark')).toBeChecked();
    expect(await background(page)).toBe(BLACK);
    await page.emulateMedia({ colorScheme: 'dark' });
    await radio(page, 'Light').click();
    expect(await background(page)).toBe(WHITE);
    await radio(page, 'Auto').click();
    expect(await background(page)).toBe(BLACK);
  });
});

test.describe('remembering', () => {
  test.beforeEach(({}, info) => test.skip(onPhone(info)));

  /**
   * Records the look at each frame from the very start: the background, and what the control has checked once it's
   * there. The browser may draw a frame before it has read as far as the control.
   */
  const watchPaint = (page) =>
    page.addInitScript(() => {
      window.looks = [];
      const look = () => {
        if (document.body) {
          window.looks.push(getComputedStyle(document.body).backgroundColor);
          const control = document.querySelector('.mode:not([hidden])');
          if (control) window.looks.push(control.querySelector('input:checked')?.value ?? 'nothing checked');
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });

  test('the saved Mode shows from the first paint, on every page', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(address('noMakeovers'));
    await radio(page, 'Dark').click();
    await watchPaint(page);
    // Holding back the module scripts proves the look doesn't wait for them.
    await page.route('**/_astro/*.js', (route) => route.abort());
    for (const path of ['/posts/', '/posts/made-up-alpha/', '/no-such-page', '/']) {
      await page.goto(address('noMakeovers', path));
      await expect(radio(page, 'Dark')).toBeChecked();
      await expect.poll(() => page.evaluate(() => window.looks.includes('dark'))).toBe(true);
      expect([...new Set(await page.evaluate(() => window.looks))].sort()).toEqual(['dark', BLACK]);
    }
  });
});

test.describe('when storage is not available', () => {
  test.beforeEach(({}, info) => test.skip(onPhone(info)));

  test('the site falls back to Auto, and the control still works', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('The operation is insecure.', 'SecurityError');
        },
      }),
    );
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(address('noMakeovers'));
    await expect(radio(page, 'Auto')).toBeChecked();
    expect(await background(page)).toBe(BLACK);
    await radio(page, 'Light').click();
    expect(await background(page)).toBe(WHITE);
    expect(errors).toEqual([]);
  });
});

test('printing ignores the Mode', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mode', 'dark'));
  await page.emulateMedia({ media: 'print' });
  await page.goto(address('noMakeovers', '/posts/made-up-alpha/'));
  expect(await background(page)).toBe(WHITE);
  expect(await page.locator('html').evaluate((html) => getComputedStyle(html).colorScheme)).toBe('light');
});

test.describe('while there are no Makeovers', () => {
  test.beforeEach(({}, info) => test.skip(onPhone(info)));

  test('there is no menu and no hint of one', async ({ page }) => {
    await page.goto(address('noMakeovers'));
    await expect(group(page).getByRole('radio')).toHaveCount(3);
    await group(page).hover();
    await expect(page.getByRole('banner').getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('menu')).toHaveCount(0);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the control, which could do nothing, is not shown', async ({ page }) => {
    await page.goto(address('noMakeovers'));
    await expect(page.getByRole('radiogroup')).toBeHidden();
  });
});

test.describe('Makeovers, on a wide screen', () => {
  test.beforeEach(({}, info) => test.skip(onPhone(info)));

  test('the last one picked stays in the control, and another pick replaces it', async ({ page }) => {
    await page.goto(address('standIns'));
    await expect(group(page).getByRole('radio')).toHaveCount(3);
    await more(page).click();
    await expect(menu(page).getByRole('menuitemradio')).toHaveText(STAND_INS.map(({ name }) => name));
    await item(page, ONE.name).click();
    await expect(menu(page)).toBeHidden();
    expect(await mode(page)).toBe(ONE.id);
    await expect(group(page).getByRole('radio')).toHaveCount(4);
    await expect(radio(page, ONE.name)).toBeChecked();

    await more(page).click();
    await expect(item(page, ONE.name)).toHaveAttribute('aria-checked', 'true');
    await item(page, TWO.name).click();
    await expect(group(page).getByRole('radio')).toHaveCount(4);
    await expect(radio(page, TWO.name)).toBeChecked();

    // Back to Dark, and it's still there to go back to.
    await radio(page, 'Dark').click();
    await expect(radio(page, TWO.name)).not.toBeChecked();
    await page.goto(address('standIns', '/posts/'));
    await expect(radio(page, 'Dark')).toBeChecked();
    await radio(page, TWO.name).click();
    expect(await mode(page)).toBe(TWO.id);
    await more(page).click();
    await expect(item(page, TWO.name)).toHaveAttribute('aria-checked', 'true');
    await expect(item(page, ONE.name)).toHaveAttribute('aria-checked', 'false');
  });
});

/** How far the edges of other Modes stick out past the control, in pixels. */
const sticksOut = async (page) => {
  const track = await group(page).boundingBox();
  const edges = await more(page).locator('i').all();
  const boxes = await Promise.all(edges.map((edge) => edge.boundingBox()));
  return Math.round(Math.max(...boxes.map((box) => box.x + box.width)) - (track.x + track.width)) || 0;
};

test.describe('with a mouse', () => {
  test.beforeEach(({}, info) => test.skip(onPhone(info)));

  test('hovering the control slides out the edges, and hovering those opens the menu', async ({ page }) => {
    await page.goto(address('standIns'));
    expect(await sticksOut(page)).toBe(0);
    await radio(page, 'Auto').hover();
    await expect.poll(() => sticksOut(page)).toBeGreaterThan(20);
    await expect(menu(page)).toBeHidden();
    await more(page).hover();
    await expect(menu(page)).toBeVisible();
    // Moving down into the menu keeps it open.
    const box = await item(page, STAND_INS[3].name).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 20 });
    await page.waitForTimeout(500);
    await expect(menu(page)).toBeVisible();
    await page.mouse.move(10, 500, { steps: 5 });
    await expect(menu(page)).toBeHidden();
    await expect.poll(() => sticksOut(page)).toBe(0);
  });

  test('clicking the edges leaves the menu open, and it stays above the page', async ({ page }) => {
    await page.goto(address('standIns'));
    await more(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(more(page)).toHaveAttribute('aria-expanded', 'true');
    for (const { name } of STAND_INS) {
      // A trial click fails if anything covers the row.
      await item(page, name).click({ trial: true });
    }
    await page.mouse.click(10, 500);
    await expect(menu(page)).toBeHidden();
    await expect(more(page)).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('by touch, on a wide screen', () => {
  test.use({ hasTouch: true });
  test.beforeEach(({}, info) => test.skip(onPhone(info)));

  test('the edges always show a little, and tapping them opens the menu', async ({ page }) => {
    await page.goto(address('standIns'));
    const rest = await sticksOut(page);
    expect(rest).toBeGreaterThan(5);
    expect(rest).toBeLessThan(20);
    await more(page).tap();
    await expect(menu(page)).toBeVisible();
    await item(page, ONE.name).tap();
    await expect(menu(page)).toBeHidden();
    await expect(radio(page, ONE.name)).toBeChecked();
    await more(page).tap();
    await more(page).tap();
    await expect(menu(page)).toBeHidden();
    await more(page).tap();
    await page.touchscreen.tap(10, 500);
    await expect(menu(page)).toBeHidden();
  });
});

test.describe('on a phone', () => {
  test.beforeEach(({}, info) => test.skip(!onPhone(info)));

  const button = (page, name) => page.getByRole('banner').getByRole('button', { name: `Mode: ${name}` });
  const allModes = (page) => page.getByRole('menu', { name: 'Mode' });
  const choice = (page, name) => allModes(page).getByRole('menuitemradio', { name, exact: true });

  test('the control is one round button that opens a single menu of all the Modes', async ({ page }) => {
    await page.goto(address('standIns'));
    await expect(page.getByRole('banner').getByRole('button')).toHaveCount(1);
    await expect(page.getByRole('radiogroup')).toBeHidden();
    const box = await button(page, 'Auto').boundingBox();
    expect(box.width).toBe(box.height);
    await button(page, 'Auto').tap();
    await expect(allModes(page).getByRole('menuitemradio')).toHaveText([
      'Light',
      'Auto',
      'Dark',
      ...STAND_INS.map(({ name }) => name),
    ]);
    await expect(choice(page, 'Auto')).toHaveAttribute('aria-checked', 'true');
    await choice(page, ONE.name).tap();
    await expect(allModes(page)).toBeHidden();
    expect(await mode(page)).toBe(ONE.id);
    await page.reload();
    await button(page, ONE.name).tap();
    await expect(choice(page, ONE.name)).toHaveAttribute('aria-checked', 'true');
    await choice(page, 'Dark').tap();
    expect(await background(page)).toBe(BLACK);
    await expect(button(page, 'Dark')).toBeVisible();
  });

  test('with no Makeovers, the menu holds Light, Auto and Dark', async ({ page }) => {
    await page.goto(address('noMakeovers'));
    await button(page, 'Auto').tap();
    await expect(allModes(page).getByRole('menuitemradio')).toHaveText(['Light', 'Auto', 'Dark']);
    await choice(page, 'Dark').tap();
    expect(await background(page)).toBe(BLACK);
  });
});

for (const site of ['noMakeovers', 'standIns']) {
  test(`the nav fits from 320px up with the control (${site})`, async ({ page }) => {
    // The longest name a Makeover has, in the control's last place.
    await page.addInitScript(() => localStorage.setItem('makeover', 'stand-in-three'));
    for (const width of [320, 390, 719, 720, 860, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(address(site, '/posts/made-up-alpha/'));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `at ${width}px`).toBeLessThanOrEqual(0);
      const boxes = await page.locator('.top').locator('a:visible, label:visible, button:visible').evaluateAll((all) =>
        all.filter((el) => !el.closest('.drop')).map((el) => el.getBoundingClientRect().toJSON()),
      );
      for (const box of boxes) {
        expect(box.left, `at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(box.right, `at ${width}px`).toBeLessThanOrEqual(width);
      }
      expect((await page.getByRole('banner').boundingBox()).height).toBeLessThan(80);
    }
  });
}

test.describe('by keyboard', () => {
  const saved = (page) => page.addInitScript((id) => localStorage.setItem('makeover', id), TWO.id);

  test('the radio group moves and picks with the arrow keys, Home and End', async ({ page }, info) => {
    test.skip(onPhone(info));
    await saved(page);
    await page.goto(address('standIns'));
    await radio(page, 'Auto').focus();
    for (const [key, name] of [
      ['ArrowRight', 'Dark'],
      ['ArrowLeft', 'Auto'],
      ['ArrowDown', 'Dark'],
      ['ArrowUp', 'Auto'],
      ['End', TWO.name],
      ['Home', 'Light'],
    ]) {
      await page.keyboard.press(key);
      await expect(radio(page, name), key).toBeFocused();
      await expect(radio(page, name), key).toBeChecked();
    }
    expect(await mode(page)).toBe('light');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('the menu moves with the arrow keys, Home and End, and Escape closes it and returns focus', async ({ page }, info) => {
    await page.goto(address('standIns'));
    const phone = onPhone(info);
    const opener = phone ? page.getByRole('banner').getByRole('button', { name: /^Mode: / }) : more(page);
    const list = page.getByRole('menu', { name: phone ? 'Mode' : 'More Modes', exact: true });
    const names = [...(phone ? ['Light', 'Auto', 'Dark'] : []), ...STAND_INS.map(({ name }) => name)];
    const focused = () => list.locator(':focus');

    await opener.focus();
    if (!phone) await expect.poll(() => sticksOut(page)).toBeGreaterThan(20);
    await page.keyboard.press('Enter');
    await expect(opener).toHaveAttribute('aria-expanded', 'true');
    // It opens on the current Mode, if it's there.
    await expect(focused()).toHaveText(phone ? 'Auto' : names[0]);
    for (const [key, i] of [
      ['Home', 0],
      ['ArrowDown', 1],
      ['ArrowUp', 0],
      ['ArrowUp', names.length - 1],
      ['ArrowDown', 0],
      ['End', names.length - 1],
    ]) {
      await page.keyboard.press(key);
      await expect(focused(), key).toHaveText(names[i]);
    }
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(opener).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('ArrowDown');
    await expect(focused()).toHaveText(phone ? 'Auto' : names[0]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowUp');
    await expect(focused()).toHaveText(names.at(-1));
    await page.keyboard.press('Tab');
    await expect(list).toBeHidden();

    // Picking returns focus to the control.
    await opener.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(list).toBeHidden();
    expect(await mode(page)).toBe(STAND_INS.at(-1).id);
    const back = phone
      ? page.getByRole('banner').getByRole('button', { name: `Mode: ${names.at(-1)}` })
      : radio(page, names.at(-1));
    await expect(back).toBeFocused();
  });
});

test('a page brought back with the Back button shows the Mode picked since', async ({ page }) => {
  await page.goto(address('noMakeovers'));
  // What a browser does with a page it kept: no reload, only `pageshow`.
  await page.evaluate(() => {
    localStorage.setItem('mode', 'dark');
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  await expect(page.locator('.mode input:checked')).toHaveValue('dark');
});

test('the open menu is all on screen, however small the screen', async ({ page }, info) => {
  const sizes = onPhone(info) ? [[320, 568], [390, 844], [700, 360]] : [[720, 360], [1280, 800]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto(address('standIns'));
    await page.getByRole('banner').getByRole('button', { name: onPhone(info) ? /^Mode: / : 'More Modes' }).click();
    const box = await page.getByRole('menu').boundingBox();
    expect(box.x, `at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `at ${width}px`).toBeLessThanOrEqual(width);
    expect(box.y + box.height, `at ${height}px tall`).toBeLessThanOrEqual(height);
    // The last one can be reached, by scrolling the menu if it has to.
    await page.getByRole('menuitemradio').last().click();
    expect(await mode(page)).toBe(STAND_INS.at(-1).id);
  }
});
