import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/shared/dev-server',
  test: {
    name: 'shared-dev-server',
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
