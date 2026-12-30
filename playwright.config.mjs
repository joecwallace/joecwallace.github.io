import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const desktop = { viewport: { width: 1280, height: 800 } };
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };
// On macOS, Firefox can fail with "Could not find profile folder" when it can't write to ~/Library.
// A throwaway home avoids that.
const firefoxHome = fileURLToPath(new URL('.test-sites/firefox-home', import.meta.url));
if (process.platform === 'darwin') mkdirSync(firefoxHome, { recursive: true });
const firefoxEnv = process.platform === 'darwin' && {
  launchOptions: { env: { ...process.env, CFFIXED_USER_HOME: firefoxHome } },
};

const browsers = {
  chromium: devices['Desktop Chrome'],
  firefox: { ...devices['Desktop Firefox'], ...firefoxEnv },
  webkit: devices['Desktop Safari'],
};

export default defineConfig({
  testDir: 'tests',
  globalSetup: './tests/global-setup.mjs',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  projects: [
    // Tests of the build command itself. They need no browser.
    { name: 'build', testMatch: /\.build\.mjs$/ },
    ...Object.entries(browsers).flatMap(([name, device]) => [
      { name: `${name}-desktop`, testMatch: /\.spec\.mjs$/, use: { ...device, ...desktop } },
      { name: `${name}-phone`, testMatch: /\.spec\.mjs$/, use: { ...device, ...phone } },
    ]),
  ],
});
