// Lets video play in the local preview. Safari only plays it from a server that sends parts of a file,
// which GitHub Pages does and Astro's preview doesn't.
import { createReadStream, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONTENT_DIR } from './site.mjs';

function sendVideo(request, response, next) {
  const [, name, file] = /^\/posts\/([^/?]+)\/([^/?]+\.mp4)(?:\?|$)/.exec(request.url) ?? [];
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
  if (!name || !range) return next();
  const parts = [name, file].map(decodeURIComponent);
  if (parts.some((part) => /^\.\.?$|[/\\]/.test(part))) return next();
  const path = resolve(CONTENT_DIR, 'prose', 'posts', ...parts);
  const size = statSync(path, { throwIfNoEntry: false })?.size;
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : Infinity, size - 1);
  if (!size || start > end) return next();
  response.writeHead(206, {
    'content-type': 'video/mp4',
    'content-range': `bytes ${start}-${end}/${size}`,
    'content-length': end - start + 1,
  });
  createReadStream(path, { start, end }).pipe(response);
}

export const previewVideo = () => ({
  name: 'preview-video',
  hooks: { 'astro:server:setup': ({ server }) => server.middlewares.use(sendVideo) },
});
