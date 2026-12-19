import { readFile } from 'node:fs/promises';
import { isBuiltin } from 'node:module';
import { resolve } from 'node:path';

import { build } from 'esbuild';
import { z } from 'zod';

const projectRoot = resolve(import.meta.dirname, '..');

const packageJsonSchema = z.object({ dependencies: z.record(z.string(), z.string()) });

function packageName(path: string): string {
  return path
    .split('/')
    .slice(0, path.startsWith('@') ? 2 : 1)
    .join('/');
}

/** The npm packages that the built API loads when it starts. */
async function importedPackages(): Promise<string[]> {
  const { metafile } = await build({
    entryPoints: [resolve(projectRoot, 'src/main.ts')],
    tsconfig: resolve(projectRoot, 'tsconfig.build.json'),
    bundle: true,
    write: false,
    metafile: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
    outfile: 'main.js',
    plugins: [
      {
        // Like the production build: the workspace is bundled, the npm packages are not.
        name: 'external-packages',
        setup(pluginBuild) {
          pluginBuild.onResolve({ filter: /^[^./]/ }, ({ kind, path }) =>
            kind === 'entry-point' || path.startsWith('@javel/')
              ? undefined
              : { path, external: true },
          );
        },
      },
    ],
  });

  const paths = Object.values(metafile.outputs).flatMap(({ imports }) =>
    imports.map(({ path }) => path),
  );
  return [...new Set(paths.filter((path) => !isBuiltin(path)).map(packageName))];
}

describe('API bundle', () => {
  // The image only holds the dependencies of the API itself: with any other package, the API
  // builds but stops at once in production, and nobody can sign in to any app.
  it('only imports packages declared by the API', async () => {
    const { dependencies } = packageJsonSchema.parse(
      JSON.parse(await readFile(resolve(projectRoot, 'package.json'), 'utf8')),
    );

    const imported = await importedPackages();

    expect(imported).toContain('fastify');
    expect(imported.filter((name) => !Object.hasOwn(dependencies, name))).toEqual([]);
  }, 30_000);
});
