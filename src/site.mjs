/** How the site labels itself: nav, heading, browser tab and link preview. */
export const NAME = 'Joe C. Wallace, III';
export const EMAIL = 'joe@joecwallace.com';
/**
 * The introduction's second sentence, word for word, as Joe cleared it (issue #7). It describes the
 * home page in link previews, and the feed. A test checks that the introduction still has it.
 */
export const INTRODUCTION_SENTENCE =
  'I lead engineering teams, teach them to thrive, and bring them to the forefront of practical AI - both in how they work and in the products they build.';

/** The content folder, from the project's root. Tests and `npm run dev:made-up` point it at made-up content. */
export const CONTENT_DIR = process.env.CONTENT_DIR || 'content';
