import { fileURLToPath } from 'node:url';
import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import { CONTENT_DIR } from './src/site.mjs';

export default defineConfig({
  site: 'https://joecwallace.com',
  vite: { resolve: { alias: { '@content': fileURLToPath(new URL(CONTENT_DIR, import.meta.url)) } } },
  markdown: {
    // Joe's prose shows exactly as he typed it: no curly quotes or dashes swapped in.
    processor: satteri({ features: { smartPunctuation: false } }),
    // Both color sets are in the page, and `color-scheme` picks one.
    shikiConfig: {
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      defaultColor: 'light-dark()',
    },
  },
});
