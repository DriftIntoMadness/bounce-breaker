import { defineConfig } from 'vitest/config';

// The site is served from https://driftintomadness.github.io/bounce-breaker/,
// so asset URLs need that prefix. Capacitor (phase 5) will build with base './'.
export default defineConfig(({ mode }) => ({
  base: mode === 'capacitor' ? './' : '/bounce-breaker/',
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    target: 'es2022',
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
