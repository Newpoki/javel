import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

import { phoneSession } from './dev/phone-session.ts';

const routerLibrary = resolve(import.meta.dirname, '../../libs/hub/router');

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/hub',
  // The root .env configures every app, the API included; of its variables, only the
  // public WEB_ORIGIN_* ones reach the browser. Tests ignore it, so that they always see
  // the development defaults.
  envDir: process.env['VITEST'] === undefined ? '../..' : false,
  envPrefix: ['VITE_', 'WEB_ORIGIN_'],
  plugins: [
    // Routes live in the hub-router library; regenerate its route tree on change.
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
    phoneSession({ api: 'http://localhost:3000' }),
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
    name: 'hub',
    watch: false,
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['{src,dev}/**/*.test.{ts,tsx}'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8',
    },
  },
});
