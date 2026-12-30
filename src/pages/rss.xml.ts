import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { allPosts, postUrl } from '../content';
import { INTRODUCTION_SENTENCE, NAME } from '../site.mjs';

export const GET = async ({ site }: APIContext) =>
  rss({
    title: NAME,
    description: INTRODUCTION_SENTENCE,
    site: site!,
    items: (await allPosts()).map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.summary,
      link: postUrl(post),
    })),
  });
