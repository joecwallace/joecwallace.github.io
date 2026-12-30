// Previews the site with made-up content: `npm run preview:made-up`.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeContent } from './content.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
writeContent(fileURLToPath(new URL('../../.made-up', import.meta.url)));

spawn('npx', ['astro', 'dev', ...process.argv.slice(2)], {
  cwd: root,
  env: { ...process.env, CONTENT_DIR: '.made-up' },
  stdio: 'inherit',
}).on('exit', (code) => process.exit(code ?? 1));
