import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/shared/api',
  test: {
    name: 'shared-api',
    watch: false,
    globals: true,
    environment: 'node',

    include: ['src/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8',
    },
  },
});
