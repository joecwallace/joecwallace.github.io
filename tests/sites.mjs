// The made-up sites that the browser tests look at.
import { featuredPosts, writingPosts } from './made-up/content.mjs';

export const STAND_INS = ['one', 'two', 'three', 'four'].map((n) => ({ id: `stand-in-${n}`, name: `Stand-in ${n}` }));

export const SITES = {
  full: {},
  one: { featured: featuredPosts(1) },
  two: { featured: featuredPosts(2) },
  // Its Lead Post has no video.
  three: { featured: featuredPosts(3).map(({ video, ...post }, i) => (i === 1 ? { ...post, video } : post)) },
  stale: { writing: writingPosts([120, 200]) },
  empty: { writing: [] },
  // `env` goes to the build. Makeovers are listed here so the sites don't depend on which ones ship.
  noMakeovers: { env: { SITE_MAKEOVERS: '[]' } },
  standIns: { env: { SITE_MAKEOVERS: JSON.stringify(STAND_INS) } },
  // A made-up key, and a host that can't exist, so nothing can reach PostHog.
  analytics: {
    env: { POSTHOG_KEY: 'phc_made_up', POSTHOG_HOST: 'https://posthog.test', SITE_MAKEOVERS: JSON.stringify(STAND_INS) },
  },
};

/** The address of a path on one of the built sites. */
export const address = (site, path = '/') => JSON.parse(process.env.SITE_URLS)[site] + path;
