import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { content } from '../content';
import { INTRODUCTION_SENTENCE, NAME } from '../site.mjs';

export async function GET({ site }: APIContext) {
  const { posts } = await content();
  return rss({
    title: NAME,
    description: INTRODUCTION_SENTENCE,
    site: site!,
    items: posts.map((post) => ({
      title: post.title,
      pubDate: new Date(post.date),
      description: post.summary,
      link: post.url,
    })),
  });
}
