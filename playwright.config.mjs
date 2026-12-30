import { defineConfig, devices } from '@playwright/test';

// `npm test` builds both sites first: the real one, and one with the made-up posts in tests/content.
const serve = (outDir, port) => ({
  command: `npx astro preview --ignore-lock --outDir ${outDir} --port ${port}`,
  url: `http://localhost:${port}`,
});

export default defineConfig({
  testDir: 'tests',
  testMatch: /\.(spec|build)\.mjs$/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4401' },
  webServer: [serve('.test-sites/made-up', 4401), serve('.test-sites/real', 4402)],
});
