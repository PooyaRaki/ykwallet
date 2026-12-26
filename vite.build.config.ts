// Vite builds the published package: src/main.ts and the PC/SC worker become plain ES modules in dist/, flat,
// unminified and with source maps, so the code users run reads like the reviewed source. The runtime dependencies are
// bundled too, at the versions yarn.lock pins, in files apart from this project's code, so an install runs the
// versions CI tested; src/packaging/bundle.system.test.ts builds with this file and runs the result. The build also
// writes their licenses and an SBOM that lists them, the `ykwallet` command, which loads the bundle, and the Tab
// completion scripts, generated from the commands.
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import packageJson from './package.json' with { type: 'json' };
import { completionFiles } from '#src/completion/completion-files.ts';
import type { BundledPackage } from '#src/packaging/packaging.types.ts';
import { SBOM_FILE, NOTICES_FILE } from '#src/packaging/packaging.constants.ts';
import { type Plugin, defineConfig, type Rolldown, type UserConfig } from 'vite';
import { sbom, uniquePackages, thirdPartyNotices } from '#src/packaging/package-lists.ts';
import { chunkName, packageFolder, readBundledPackage } from '#src/packaging/bundled-package.ts';

/** The absolute path of this package's `package.json`, which `src/main.ts` imports for its version. */
const PACKAGE_JSON_PATH: string = resolve(import.meta.dirname, 'package.json');

/** The module id the `package.json` import is bundled as: the version and the supported Node.js only. */
const PACKAGE_VERSION_ID = '\0ykwallet-package-version';

/**
 * Bundles the import of `package.json` as an object holding only `version` and `engines`, so the rest of the file
 * (scripts, dev dependencies, resolutions) stays out of the bundle. Running from a clone still reads the whole file.
 *
 * @returns {Plugin} The Vite plugin.
 */
function packageVersionOnly(): Plugin {
  return {
    name: 'ykwallet-package-version-only',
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
 * Writes the `ykwallet` command: a file that only loads the bundle, in a folder named `bin`. bash-completion looks for
 * a command's completion in `share/bash-completion/completions` next to the `bin` folder the command really sits in,
 * so this path is what makes Tab work in bash without any setup.
 *
 * @returns {Plugin} The Vite plugin.
 */
function commandFile(): Plugin {
  return {
    name: 'ykwallet-command-file',
    generateBundle(this: Rolldown.PluginContext): void {
      const source = "#!/usr/bin/env node\nimport '../ykwallet.js';\n";
      this.emitFile({ type: 'asset', fileName: 'bin/ykwallet.js', source });
    },
  };
}

/**
 * Writes the zsh and bash completion scripts under `share/`, where each shell's own tools look for them.
 *
 * @returns {Plugin} The Vite plugin.
 */
function shellCompletion(): Plugin {
  return {
    name: 'ykwallet-shell-completion',
    async generateBundle(this: Rolldown.PluginContext): Promise<void> {
      const files = await completionFiles();
      for (const { name, source } of files) {
        this.emitFile({ type: 'asset', fileName: name, source });
      }
    },
  };
}

/** The package in each folder a bundled module came from, filled while the modules load. */
const packagesByFolder = new Map<string, BundledPackage>();

/**
 * Finds the package a loaded module belongs to.
 *
 * @param {string} moduleId - The path of the module.
 *
 * @returns {BundledPackage | undefined} The package, or `undefined` for this project's code.
 */
function packageOf(moduleId: string): BundledPackage | undefined {
  return packagesByFolder.get(packageFolder(moduleId) ?? '');
}

/**
 * Picks the file a module is bundled into: one per dependency, so this project's code stays apart from
 * them. The bundler may put a package that a dependency builds on in the dependency's file.
 *
 * @param {string} moduleId - The path of the module.
 *
 * @returns {string | undefined} The name of its package's file, or `undefined` for this project's code.
 */
function dependencyChunk(moduleId: string): string | undefined {
  const bundled = packageOf(moduleId);
  return bundled === undefined ? undefined : chunkName(bundled);
}

/**
 * Reads the package of every module as it loads, then writes the licenses of the bundled packages and the SBOM that
 * lists them. The build fails on a package that does not say its version and license, or ships no license file.
 *
 * @returns {Plugin} The Vite plugin.
 */
function packageLists(): Plugin {
  return {
    name: 'ykwallet-package-lists',
    async transform(_: string, id: string): Promise<void> {
      const folder = packageFolder(id);
      if (folder !== undefined && !packagesByFolder.has(folder)) {
        packagesByFolder.set(folder, await readBundledPackage(folder, (path) => readFile(path, 'utf8')));
      }
    },
    generateBundle(
      this: Rolldown.PluginContext,
      _: Rolldown.NormalizedOutputOptions,
      bundle: Rolldown.OutputBundle,
    ): void {
      const moduleIds = Object.values(bundle).flatMap((file) => (file.type === 'chunk' ? file.moduleIds : []));
      const packages = uniquePackages(moduleIds.map(packageOf).filter((bundled) => bundled !== undefined));
      this.emitFile({ type: 'asset', fileName: NOTICES_FILE, source: thirdPartyNotices(packages) });
      this.emitFile({ type: 'asset', fileName: SBOM_FILE, source: sbom(packages, packageJson.version) });
    },
  };
}

const config: UserConfig = defineConfig({
  plugins: [packageVersionOnly(), commandFile(), shellCompletion(), packageLists()],
  // Vite leaves dependencies out of a Node build unless told otherwise; Node's own modules always stay imports.
  ssr: { noExternal: true },
  build: {
    ssr: true,
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    sourcemap: true,
    target: 'node26',
    rolldownOptions: {
      input: { ykwallet: 'src/main.ts', 'pcsc-worker': 'src/core/pcsc/pcsc-worker.ts' },
      output: {
        format: 'es',
        // Every bundled file sits flat in dist/, so pcscWorkerUrl(import.meta.url) finds the worker from any chunk.
        entryFileNames: '[name].js',
        chunkFileNames: '[name]-[hash].js',
        codeSplitting: { groups: [{ debugName: 'dependencies', name: dependencyChunk }] },
      },
    },
  },
});

export default config;
