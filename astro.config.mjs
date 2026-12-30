import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://joecwallace.com',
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
