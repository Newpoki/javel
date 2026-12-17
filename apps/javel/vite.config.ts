import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig } from 'vitest/config';

const routerLibrary = resolve(import.meta.dirname, '../../libs/javel/router');

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/javel',
  plugins: [
    // Routes live in the javel-router library; regenerate its route tree on change.
    tanstackRouter({
      target: 'react',
      routesDirectory: resolve(routerLibrary, 'src/routes'),
      generatedRouteTree: resolve(routerLibrary, 'src/route-tree.gen.ts'),
      quoteStyle: 'single',
      semicolons: true,
      autoCodeSplitting: false,
    }),
    react(),
    tailwindcss(),
    // Serves the mock service worker; only bundled when mocking is enabled (see src/mocks.ts).
    msw(),
  ],
  server: {
    port: 4200,
    host: 'localhost',
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  preview: {
    port: 4300,
    host: 'localhost',
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
  },
  test: {
    name: 'javel',
    watch: false,
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8',
    },
  },
});
