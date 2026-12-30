// The made-up sites that the browser tests look at.
import { featuredPosts, writingPosts } from './made-up/content.mjs';

export const SITES = {
  full: {},
  one: { featured: featuredPosts(1) },
  two: { featured: featuredPosts(2) },
  // Its Lead Post has no video.
  three: { featured: featuredPosts(3).map(({ video, ...post }, i) => (i === 1 ? { ...post, video } : post)) },
  stale: { writing: writingPosts([120, 200]) },
  empty: { writing: [] },
};

/** The address of a path on one of the built sites. */
export const address = (site, path = '/') => JSON.parse(process.env.SITE_URLS)[site] + path;
