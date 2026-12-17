import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const routerLibrary = resolve(import.meta.dirname, '../../libs/groceries/router');

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/groceries',
  plugins: [
    // Routes live in the groceries-router library; regenerate its route tree on change.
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
  ],
  server: {
    port: 4201,
    host: 'localhost',
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  preview: {
    port: 4301,
    host: 'localhost',
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
  },
  test: {
    name: 'groceries',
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
