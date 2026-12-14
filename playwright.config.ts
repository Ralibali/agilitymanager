import { defineConfig, devices } from "@playwright/test";

/**
 * Browser-regressionstester för banplaneraren.
 * Körs mot en riktig dev-server på port 8080 (samma som CI-jobbet startar).
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.e2e\.ts/,
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "list" : "line",
  use: {
    baseURL: "http://127.0.0.1:8080",
    launchOptions: { args: ["--disable-dev-shm-usage"] },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 1000 } } },
    { name: "mobil", use: { ...devices["Pixel 5"] } },
  ],
  webServer: {
    command: "npx vite --host 127.0.0.1 --port 8080 --strictPort",
    // Fixture requests must reach Playwright's routes. Without configuration
    // the client rejects before fetch, so network-error/retry tests cannot run.
    // This reserved domain never points browser tests at a real account.
    env: {
      VITE_CLUB_PLANNING_ENABLED: "false",
      VITE_SUPABASE_URL: "https://agilitymanager-e2e.invalid",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_e2e_fixture",
    },
    url: "http://127.0.0.1:8080",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
