import { defineConfig, devices } from '@playwright/test';

// Plays the production build in a phone-sized portrait Chromium.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4173/bounce-breaker/',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/bounce-breaker/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
