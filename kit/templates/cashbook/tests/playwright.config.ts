import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// A template may skip shared screens it does not use: list globs in tests/e2e-ignore.json (optional).
const ignoreFile = new URL('./e2e-ignore.json', import.meta.url);
const testIgnore: string[] = existsSync(ignoreFile) ? JSON.parse(readFileSync(ignoreFile, 'utf8')) : [];

const port = process.env.E2E_PORT || '8789';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: '..',
  testIgnore,
  testMatch: [
    'tests/smoke.e2e.ts',
    'backend/modules/**/tests/*.e2e.ts',
    'web-app-frontend/modules/**/tests/*.e2e.ts',
    'web-app-frontend/submodules/**/tests/*.e2e.ts',
  ],
  outputDir: '../test-results',
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  reporter: process.env.CI
    ? [['line'], ['html', { open: 'never', outputFolder: '../playwright-report' }]]
    : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    testIdAttribute: 'data-test',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'node tests/fixtures/start-server.mjs',
    cwd: '..',
    url: `${baseURL}/api/health`,
    timeout: 90_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
  },
});
