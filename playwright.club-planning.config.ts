import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  outputDir: "test-results/club-planning",
  testMatch: /club-planning\.e2e\.ts/,
  use: {
    ...base.use, baseURL: 'http://127.0.0.1:8081',
    launchOptions: { ...base.use?.launchOptions, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined },
  },
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 8081 --strictPort',
    env: { VITE_SUPABASE_URL: 'https://agilitymanager-e2e.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_e2e_fixture', VITE_CLUB_PLANNING_ENABLED: 'true' },
    url: 'http://127.0.0.1:8081', reuseExistingServer: false, timeout: 120_000,
  },
});
