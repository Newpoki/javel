import { defineConfig } from 'oxlint';

export default defineConfig({
  plugins: ['typescript', 'unicorn', 'oxc', 'import', 'promise', 'node'],
  categories: {
    correctness: 'error',
    suspicious: 'error',
    perf: 'warn',
  },
  options: {
    // Type-aware rules and full TypeScript diagnostics, powered by oxlint-tsgolint.
    typeAware: true,
    typeCheck: true,
  },
  env: {
    es2024: true,
  },
  ignorePatterns: ['**/dist/**', '**/coverage/**', '**/*.gen.ts', '**/generated/**'],
  rules: {
    // TypeScript strictness.
    'typescript/no-explicit-any': 'error',
    'typescript/no-non-null-assertion': 'error',
    'typescript/ban-ts-comment': 'error',
    'typescript/consistent-type-imports': 'error',
    'typescript/consistent-type-definitions': ['error', 'type'],
    'typescript/no-floating-promises': 'error',
    'typescript/no-misused-promises': 'error',
    'typescript/await-thenable': 'error',
    'typescript/no-unsafe-argument': 'error',
    'typescript/no-unsafe-assignment': 'error',
    'typescript/no-unsafe-call': 'error',
    'typescript/no-unsafe-member-access': 'error',
    'typescript/no-unsafe-return': 'error',
    'typescript/strict-boolean-expressions': 'error',
    'typescript/switch-exhaustiveness-check': 'error',
    'typescript/no-unnecessary-condition': 'error',
    'typescript/prefer-nullish-coalescing': 'error',
    'typescript/restrict-template-expressions': 'error',
    'typescript/only-throw-error': 'error',

    // General hygiene.
    eqeqeq: 'error',
    'no-console': ['error', { allow: ['warn', 'error'] }],
    'import/no-cycle': 'error',
    'import/no-default-export': 'off',
    'unicorn/prefer-node-protocol': 'error',
  },
});
