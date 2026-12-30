// A static server that answers as GitHub Pages does, with 404.html for unknown addresses.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt',
};

export async function serve(dir) {
  const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
    let file = join(dir, path);
    try {
      if ((await stat(file)).isDirectory()) {
        if (!path.endsWith('/')) return response.writeHead(301, { location: `${path}/` }).end();
        file = join(file, 'index.html');
      }
      const body = await readFile(file);
      const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' };
      // Parts of a file, which Safari insists on for video.
      const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
      if (!range) return response.writeHead(200, headers).end(body);
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : Infinity, body.length - 1);
      headers['content-range'] = `bytes ${start}-${end}/${body.length}`;
      response.writeHead(206, headers).end(body.subarray(start, end + 1));
    } catch {
      const body = await readFile(join(dir, '404.html'));
      response.writeHead(404, { 'content-type': TYPES['.html'] }).end(body);
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
