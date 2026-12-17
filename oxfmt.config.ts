import { defineConfig } from 'oxfmt';

export default defineConfig({
  printWidth: 100,
  singleQuote: true,
  semi: true,
  trailingComma: 'all',
  sortImports: true,
  sortPackageJson: true,
  ignorePatterns: ['pnpm-lock.yaml', '**/*.gen.ts', '**/mockServiceWorker.js', '**/generated/**'],
});
