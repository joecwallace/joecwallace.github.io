import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { CONTENT_DIR } from './site.mjs';

// Astro only renders these. `content.ts` checks them.
const prose = (base: string, pattern: string) =>
  defineCollection({
    loader: glob({ base, pattern, generateId: ({ entry }) => entry.replace(/\.md$/, '') }),
  });

export const collections = {
  introduction: prose(`${CONTENT_DIR}/prose`, 'introduction.md'),
  posts: prose(`${CONTENT_DIR}/prose/posts`, '*.md'),
};
