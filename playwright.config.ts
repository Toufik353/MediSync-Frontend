import { defineConfig, devices } from '@playwright/test'

/**
 * FE-036: end-to-end tests for the key flows, run against the frontend-only app (mock API in the page).
 * Uses the installed Google Chrome by default (no browser download). Set PW_CHANNEL= to use Playwright's Chromium.
 */
const channel = process.env.PW_CHANNEL ?? 'chrome'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'off',
    screenshot: 'only-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        ...(channel ? { channel } : {}),
        viewport: { width: 1366, height: 860 },
      },
    },
  ],
  webServer: {
    command: 'pnpm dev --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
