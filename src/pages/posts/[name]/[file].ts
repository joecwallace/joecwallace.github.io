// A video's files, byte for byte as they're in the Post's media folder.
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import type { APIRoute } from 'astro';
import { content } from '../../../content';
import { mediaFolder } from '../../../site.mjs';

const TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export async function getStaticPaths() {
  const { posts } = await content();
  return posts.flatMap(({ name, video }) =>
    video ? [video.file, video.still, video.captions].map((file) => ({ params: { name, file } })) : [],
  );
}

export const GET: APIRoute = async ({ params: { name, file } }) =>
  new Response(await readFile(resolve(mediaFolder(name!), file!)), {
    headers: { 'content-type': TYPES[extname(file!).toLowerCase()] ?? 'application/octet-stream' },
  });
