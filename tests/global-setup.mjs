// Builds each made-up site with the real build command, and serves it.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';
import { writeContent } from './made-up/content.mjs';
import { serve } from './serve.mjs';
import { SITES } from './sites.mjs';

export default async function () {
  const work = fileURLToPath(new URL('../.test-sites', import.meta.url));
  const urls = {};
  const servers = [];
  // One at a time: builds share Astro's working folders.
  for (const [name, options] of Object.entries(SITES)) {
    const content = join(work, name, 'content');
    const out = join(work, name, 'out');
    writeContent(content, options);
    const { ok, output } = build(content, out, options.env);
    if (!ok) throw new Error(`The ${name} site didn't build:\n${output}`);
    const server = await serve(out);
    servers.push(server);
    urls[name] = server.url;
  }
  process.env.SITE_URLS = JSON.stringify(urls);
  return () => servers.forEach((server) => server.close());
}
