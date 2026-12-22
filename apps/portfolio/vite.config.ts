import { phoneSession } from '@javel/shared-dev-server';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ command }) => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/portfolio',
  // The root .env configures every app, the API included; of its variables, only the
  // public WEB_ORIGIN_* ones reach the browser. Tests ignore it, so that they always see
  // the development defaults.
  envDir: process.env['VITEST'] === undefined ? '../..' : false,
  envPrefix: ['VITE_', 'WEB_ORIGIN_'],
  plugins: [
    // Server-side rendering, the file routes of src/routes and the server routes.
    tanstackStart({
      router: {
        generatedRouteTree: 'route-tree.gen.ts',
        quoteStyle: 'single',
        semicolons: true,
      },
    }),
    react(),
    tailwindcss(),
    phoneSession({ api: 'http://localhost:3000' }),
  ],
  server: {
    port: 4202,
    host: 'localhost',
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  preview: {
    port: 4302,
    host: 'localhost',
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
  },
  // The production server bundles its dependencies: it runs from dist/ without the
  // workspace's node_modules (see deploy/), which only hold the app's direct dependencies.
  ...(command === 'build' ? { ssr: { noExternal: true } } : {}),
  test: {
    name: 'portfolio',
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
}));
