// Vite builds the published package: src/bin/yksafe.ts and the PC/SC worker become plain ES modules in dist/, flat,
// unminified and with source maps, so the code users run reads like the reviewed source. Every runtime dependency and
// every Node builtin stays an import, installed from npm as a normal dependency, never inlined.
import { defineConfig } from 'vite';
import { dirname, resolve } from 'node:path';
import type { Plugin, UserConfig } from 'vite';
import packageJson from './package.json' with { type: 'json' };

/** The runtime dependencies, which the bundle imports instead of inlining. */
const DEPENDENCIES: readonly string[] = Object.keys(packageJson.dependencies);

/** The absolute path of this package's `package.json`, which `src/bin/yksafe.ts` imports for its version. */
const PACKAGE_JSON_PATH: string = resolve(import.meta.dirname, 'package.json');

/** The module id the `package.json` import is bundled as: the version and the supported Node.js only. */
const PACKAGE_VERSION_ID = '\0yksafe-package-version';

/**
 * Bundles the import of `package.json` as an object holding only `version` and `engines`, so the rest of the file
 * (scripts, dev dependencies, resolutions) stays out of the bundle. Running from a clone still reads the whole file.
 *
 * @returns {Plugin} The Vite plugin.
 */
function packageVersionOnly(): Plugin {
  return {
    name: 'yksafe-package-version-only',
    enforce: 'pre',
    resolveId: (source: string, importer: string | undefined): string | undefined =>
      importer !== undefined && resolve(dirname(importer), source) === PACKAGE_JSON_PATH
        ? PACKAGE_VERSION_ID
        : undefined,
    load: (id: string): string | undefined =>
      id === PACKAGE_VERSION_ID
        ? `export default ${JSON.stringify({ version: packageJson.version, engines: packageJson.engines })};`
        : undefined,
  };
}

/**
 * Tells whether an import stays an import in the bundle: a Node builtin, a runtime dependency or one of its subpaths.
 *
 * @param {string} id - The import specifier, as written in the source.
 *
 * @returns {boolean} `true` when the bundle keeps the import as it is.
 */
function isExternal(id: string): boolean {
  return id.startsWith('node:') || DEPENDENCIES.some((name) => id === name || id.startsWith(`${name}/`));
}

/**
 * The first line of a bundled file: the shebang for the `yksafe` command, nothing for the other files.
 *
 * @param {{ readonly name: string }} chunk - The chunk being written.
 *
 * @returns {string} `#!/usr/bin/env node` for the `yksafe` entry, otherwise an empty string.
 */
function bannerFor(chunk: { readonly name: string }): string {
  return chunk.name === 'yksafe' ? '#!/usr/bin/env node' : '';
}

const config: UserConfig = defineConfig({
  plugins: [packageVersionOnly()],
  build: {
    ssr: true,
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    sourcemap: true,
    target: 'node26',
    rolldownOptions: {
      input: { yksafe: 'src/bin/yksafe.ts', 'pcsc-worker': 'src/device/pcsc/pcsc-worker.ts' },
      external: isExternal,
      output: {
        format: 'es',
        // Every file sits flat in dist/, so pcscWorkerUrl(import.meta.url) finds the worker from any chunk.
        entryFileNames: '[name].js',
        chunkFileNames: '[name]-[hash].js',
        banner: bannerFor,
      },
    },
  },
});

export default config;
