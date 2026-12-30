// Picking a Mode, and the menu. The page already shows the saved Mode: see ModeHead and ModeControl.
const control = document.querySelector('.mode');
const root = document.documentElement;
const more = control.querySelector('.more');
const round = control.querySelector('.round');
const drop = control.querySelector('.drop');
const menu = drop.querySelector('[role="menu"]');
const openers = [more, round].filter(Boolean);
const track = control.querySelector('.track');

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // No storage: the Mode lasts as long as the page.
  }
}

// Arrow keys pick each radio they pass, so those picks are only announced once the keyboard is done.
let browsing = false;
let passing;

/** Tells whoever is listening which Mode was picked: see analytics.js. */
function announce(mode) {
  passing = undefined;
  document.dispatchEvent(new CustomEvent('modepick', { detail: { mode } }));
}

const endPass = () => passing && announce(passing);

function pick(mode) {
  root.dataset.mode = mode;
  store('mode', mode);
  if (control.querySelector(`[role="menu"] [data-makeover="${mode}"]`)) {
    root.dataset.makeover = mode;
    store('makeover', mode);
  }
  control.sync();
  if (browsing) passing = mode;
  else announce(mode);
}

/** The elements that are on screen: a phone and a wide screen show different ones. */
const shown = (selector) => [...control.querySelectorAll(selector)].filter((el) => el.offsetParent);

/** Where a key moves to in a list of `length`, from `i`. Nothing for other keys. */
const move = (key, i, length) =>
  ({ ArrowDown: (i + 1) % length, ArrowUp: (i + length - 1) % length, Home: 0, End: length - 1 })[key];

// The button that opened the menu, to return focus to.
let openedBy;

// A menu opened by hovering closes when the mouse leaves, after a moment to forgive a slip.
let byHover = false;
let closing;

function setMenu(on, { from, hover = false } = {}) {
  clearTimeout(closing);
  byHover = on && hover;
  control.classList.toggle('open', on);
  drop.hidden = !on;
  if (from) openedBy = from;
  if (from) menu.setAttribute('aria-label', from === round ? 'Mode' : 'More Modes');
  for (const opener of openers) opener.setAttribute('aria-expanded', on && opener === from);
}

control.addEventListener('change', (event) => pick(event.target.value));
more?.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse' && drop.hidden) setMenu(true, { from: more, hover: true });
});
control.addEventListener('pointerenter', () => clearTimeout(closing));
control.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse' && byHover) closing = setTimeout(() => setMenu(false), 300);
});
/** Puts focus in the open menu: on the current Mode if it's there, else the first. Or on the last. */
function enter({ last = false } = {}) {
  const items = shown('[role="menuitemradio"]');
  (last ? items.at(-1) : (items.find((item) => item.dataset.value === root.dataset.mode) ?? items[0])).focus();
}

for (const opener of openers) {
  opener.addEventListener('click', (event) => {
    // Clicking what hovering just opened keeps it open.
    if (byHover) byHover = false;
    else setMenu(drop.hidden, { from: opener });
    // No click count means the keyboard, or a screen reader.
    if (!drop.hidden && !event.detail) enter();
  });
  opener.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    setMenu(true, { from: opener });
    enter({ last: event.key === 'ArrowUp' });
  });
}

menu.addEventListener('keydown', (event) => {
  const items = shown('[role="menuitemradio"]');
  const next = move(event.key, items.indexOf(document.activeElement), items.length);
  if (next !== undefined) {
    event.preventDefault();
    items[next].focus();
  } else if (event.key === 'Tab') {
    // Focus goes back first, so Tab carries on from the control.
    openedBy.focus();
    setMenu(false);
  }
});

track.addEventListener('keyup', () => (browsing = false));
track.addEventListener('pointerdown', () => (browsing = false));
track.addEventListener('focusout', (event) => {
  if (!track.contains(event.relatedTarget)) endPass();
});
addEventListener('pagehide', endPass);

// The radio group moves with the arrow keys by itself, but not with Home and End.
track.addEventListener('keydown', (event) => {
  browsing = /^(Arrow|Home$|End$)/.test(event.key);
  if (event.key !== 'Home' && event.key !== 'End') return;
  event.preventDefault();
  const radios = shown('.track input');
  radios[move(event.key, 0, radios.length)].click();
  radios[move(event.key, 0, radios.length)].focus();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || drop.hidden) return;
  if (control.contains(document.activeElement)) openedBy.focus();
  setMenu(false);
});
document.addEventListener('pointerdown', (event) => {
  if (!control.contains(event.target)) setMenu(false);
});
drop.addEventListener('click', (event) => {
  const item = event.target.closest('[role="menuitemradio"]');
  if (!item) return;
  pick(item.dataset.value);
  (openedBy === round ? round : control.querySelector('.track input:checked')).focus();
  setMenu(false);
});
