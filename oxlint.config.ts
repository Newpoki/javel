import { defineConfig } from 'oxlint';

/**
 * Architecture rules enforced by `@nx/enforce-module-boundaries`.
 *
 * Every project carries one `type:*` tag (what kind of code it holds) and one
 * `platform:*` tag (where that code runs). See the README for the full list.
 */
const depConstraints = [
  // Library types.
  { sourceTag: 'type:app', onlyDependOnLibsWithTags: ['*'] },
  {
    sourceTag: 'type:feature',
    onlyDependOnLibsWithTags: ['type:feature', 'type:router', 'type:ui', 'type:data', 'type:util'],
  },
  {
    sourceTag: 'type:router',
    onlyDependOnLibsWithTags: ['type:router', 'type:data', 'type:util'],
  },
  { sourceTag: 'type:ui', onlyDependOnLibsWithTags: ['type:ui', 'type:util'] },
  { sourceTag: 'type:data', onlyDependOnLibsWithTags: ['type:data', 'type:util'] },
  { sourceTag: 'type:util', onlyDependOnLibsWithTags: ['type:util'] },
  { sourceTag: 'type:api', onlyDependOnLibsWithTags: ['type:api', 'type:db', 'type:util'] },
  { sourceTag: 'type:db', onlyDependOnLibsWithTags: ['type:util'] },

  // Runtime platforms: browser code and Node code never import each other.
  { sourceTag: 'platform:web', onlyDependOnLibsWithTags: ['platform:web', 'platform:shared'] },
  { sourceTag: 'platform:node', onlyDependOnLibsWithTags: ['platform:node', 'platform:shared'] },
  { sourceTag: 'platform:shared', onlyDependOnLibsWithTags: ['platform:shared'] },
];

export default defineConfig({
  jsPlugins: ['@nx/oxlint/boundaries-plugin', 'eslint-plugin-i18next'],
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
  overrides: [
    {
      // Router libraries are the only ones allowed to use TanStack Router directly,
      // with the portfolio, whose routes live in the app as TanStack Start expects.
      files: ['libs/*/router/**', 'apps/portfolio/src/**'],
      rules: {
        'no-restricted-imports': 'off',
      },
    },
    {
      // Tests may render literal fixtures.
      files: ['**/*.test.ts', '**/*.test.tsx'],
      rules: {
        'i18next/no-literal-string': 'off',
      },
    },
  ],
  rules: {
    // Written for Express: Fastify awaits async handlers and reports their errors.
    'oxc/no-async-endpoint-handlers': 'off',

    // Monorepo architecture.
    '@nx/enforce-module-boundaries': [
      'error',
      {
        enforceBuildableLibDependency: true,
        banTransitiveDependencies: true,
        // Plugins of the Vite configurations, which run in Node.js even for the web apps.
        allow: ['@javel/shared-dev-server'],
        depConstraints,
      },
    ],

    // Packages that must be consumed through a workspace library.
    'no-restricted-imports': [
      'error',
      {
        paths: [
          {
            name: '@tanstack/react-router',
            message:
              "Import from the application's router library (or @javel/shared-router in shared libraries), which makes links type-safe.",
          },
        ],
      },
    ],

    // Every text shown to users must go through i18n: no literal strings in JSX
    // text nor in user-facing attributes.
    'i18next/no-literal-string': [
      'error',
      {
        mode: 'jsx-only',
        // Only attributes rendered to users are checked; technical ones (className, variant…) are not.
        'jsx-attributes': {
          exclude: ['^(?!(aria-label|aria-description|title|alt|placeholder|label)$).*$'],
        },
      },
    ],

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
    'typescript/only-throw-error': [
      'error',
      {
        // TanStack Router navigates by throwing `redirect()` and `notFound()`.
        allow: [
          {
            from: 'package',
            package: '@tanstack/router-core',
            name: ['Redirect', 'NotFoundError'],
          },
        ],
      },
    ],

    // General hygiene.
    eqeqeq: 'error',
    // TanStack Router's identifier of the root route, and position of a page in the history.
    'no-underscore-dangle': ['error', { allow: ['__root__', '__TSR_index'] }],
    'no-console': ['error', { allow: ['warn', 'error'] }],
    'import/no-cycle': 'error',
    'import/no-unassigned-import': [
      'error',
      { allow: ['**/*.css', '@testing-library/jest-dom/vitest'] },
    ],
    'import/no-default-export': 'off',
    'unicorn/prefer-node-protocol': 'error',
  },
});
