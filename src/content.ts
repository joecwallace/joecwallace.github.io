import { readFileSync } from 'node:fs';
import { getCollection, type CollectionEntry } from 'astro:content';
import { CONTENT_DIR } from './site.mjs';

export type Post = CollectionEntry<'posts'>;

export const postUrl = (post: Post) => `/posts/${post.id}/`;

/** "December 29, 2026" */
export const fullDate = (date: Date) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(date);

/** Every Post, newest first. */
export const allPosts = async () =>
  (await getCollection('posts')).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

/** The Featured Posts, Lead Post first, and the Writing, newest first. Either can be empty. */
export async function homePosts() {
  const posts = await allPosts();
  const list = readFileSync(`${CONTENT_DIR}/featured.yml`, 'utf8');
  const featured = [...list.matchAll(/^- *(\S+)/gm)].map(([, name]) => {
    const post = posts.find(({ id }) => id === name);
    if (!post) throw new Error(`featured.yml: there's no Post named "${name}"`);
    return post;
  });
  return { featured, writing: posts.filter((post) => !featured.includes(post)) };
}

const files = import.meta.glob<string>('@content/prose/posts/*/*.{mp4,vtt}', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});

/** The address of a video or captions file, given as `<post-name>/<file>`. */
export function fileUrl(file: string) {
  const path = Object.keys(files).find((path) => path.endsWith(`/prose/posts/${file}`));
  if (!path) throw new Error(`There's no file at prose/posts/${file}`);
  return files[path];
}
