import { defineConfig, devices } from '@playwright/test';

// Plays the production build in a phone-sized portrait Chromium.
// PW_PORT lets several people (or agents) run browser tests at once: each port
// builds into its own folder, so parallel runs never share a server or a build.
const port = Number(process.env.PW_PORT) || 4180;
const outDir = port === 4180 ? 'dist' : `dist-pw-${port}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${port}/bounce-breaker/`,
  },
  webServer: {
    command: `npx vite build --outDir ${outDir} --emptyOutDir && npx vite preview --outDir ${outDir} --port ${port} --strictPort --bypass-lock`,
    url: `http://localhost:${port}/bounce-breaker/`,
    reuseExistingServer: false, // always test a fresh build
    timeout: 120_000,
  },
});
