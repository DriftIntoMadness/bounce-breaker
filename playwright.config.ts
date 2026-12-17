import { defineConfig, devices } from '@playwright/test';

// Plays the production build in a phone-sized portrait Chromium.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4180/bounce-breaker/',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4180 --strictPort --bypass-lock',
    url: 'http://localhost:4180/bounce-breaker/',
    reuseExistingServer: false, // always test a fresh build
    timeout: 120_000,
  },
});
