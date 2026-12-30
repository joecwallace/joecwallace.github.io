/** How the site labels itself: nav, heading, browser tab and link preview. */
export const NAME = 'Joe C. Wallace, III';
/**
 * The introduction's second sentence, word for word, as Joe cleared it (issue #7). It describes the
 * home page in link previews, and the feed. The build stops if the introduction no longer has it.
 */
export const INTRODUCTION_SENTENCE =
  'I lead engineering teams, teach them to thrive, and bring them to the forefront of practical AI - both in how they work and in the products they build.';
/** The size of the picture that shows when a link is shared. */
export const PREVIEW = { width: 1200, height: 630 };
export { EMAIL } from './email.mjs';

/** The content folder, from the project's root. Tests and previews point it at made-up content. */
export const CONTENT_DIR = process.env.CONTENT_DIR || 'content';

/** Where each Post is, as `<name>.md`, with its media in a folder of the same name. */
export const POSTS_DIR = `${CONTENT_DIR}/prose/posts`;
export const mediaFolder = (name) => `${POSTS_DIR}/${name}`;

/** The introduction, with its photo in the folder of the same name. */
export const INTRODUCTION = `${CONTENT_DIR}/prose/introduction.md`;
export const PHOTO = `${CONTENT_DIR}/prose/introduction/joe.jpg`;

/**
 * PostHog's project key and host, such as `https://us.i.posthog.com`. While either is blank there are no analytics.
 * The publishing workflow sets them from the repository variables of the same names.
 */
export const POSTHOG = { key: process.env.POSTHOG_KEY ?? '', host: process.env.POSTHOG_HOST ?? '' };
