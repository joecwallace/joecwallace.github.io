import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CONTENT_DIR } from './site.mjs';

const introduction = defineCollection({
  loader: glob({ base: `${CONTENT_DIR}/prose`, pattern: 'introduction.md' }),
});

const posts = defineCollection({
  loader: glob({
    base: `${CONTENT_DIR}/prose/posts`,
    pattern: '*.md',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  // A Post that doesn't fit this stops the build. Files are written as `<post-name>/<file>`.
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      date: z.coerce.date(),
      summary: z.string().min(1),
      video: z.object({ file: z.string(), still: image(), captions: z.string() }).optional(),
    }),
});

export const collections = { introduction, posts };
