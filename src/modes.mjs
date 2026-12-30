/** The Modes that are always there. */
export const BASE_MODES = [
  { id: 'light', name: 'Light' },
  { id: 'auto', name: 'Auto' },
  { id: 'dark', name: 'Dark' },
];

/**
 * The Makeovers, in menu order, as `{ id, name }`. The id is the page's `data-mode`, and `data-makeover` on the
 * Makeover's menu row and edge. Tests stand in their own list with SITE_MAKEOVERS.
 */
export const MAKEOVERS = process.env.SITE_MAKEOVERS ? JSON.parse(process.env.SITE_MAKEOVERS) : [
      { id: 'terminal', name: 'Terminal' },
      { id: 'desktop', name: 'Desktop' },
      { id: 'transit', name: 'Transit' },
      { id: 'arcade', name: 'Arcade' },
    ];
