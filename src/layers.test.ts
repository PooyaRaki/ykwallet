import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { globSync, readFileSync } from 'node:fs';
import { expect, describe, test as it } from 'vitest';
import {
  LAYER_RANK,
  OPEN_LAYERS,
  GROUP_FOLDERS,
  PUBLIC_FILE_PATTERN,
  SOURCE_IMPORT_PATTERN,
} from '#src/testing/testing.constants.ts';

/** The `src/` folder: this test sits at its root. */
const SOURCE_DIR: string = import.meta.dirname;

/**
 * Names the layer of a source file: `app` for a file at the root of `src/`, `core/<name>` or `modules/<name>` inside a
 * core or feature module, otherwise its top folder under `src/`.
 *
 * @param {string} file - Path relative to `src/`, with `/` separators.
 *
 * @returns {string} The layer name, as a key of `LAYER_RANK`.
 */
function layerOf(file: string): string {
  const [top = '', name = '', ...rest] = file.split('/');
  if (name === '') {
    return 'app';
  }
  return GROUP_FOLDERS.has(top) && rest.length > 0 ? `${top}/${name}` : top;
}

/**
 * Looks up the rank of a layer.
 *
 * @param {string} layer - A layer name from {@link layerOf}.
 *
 * @returns {number} Its rank; a lower rank sits lower in the dependency order.
 * @throws {Error} If the layer has no rank (a new folder must be ranked in `LAYER_RANK` first).
 */
function rankOf(layer: string): number {
  const rank = LAYER_RANK.get(layer);
  if (rank === undefined) {
    throw new Error(`Layer ${layer} has no rank in LAYER_RANK`);
  }
  return rank;
}

/**
 * Tells whether one file may import another across layers: the target must sit lower, and unless its layer is open,
 * the import must reach the module's public face (its `<name>.module.ts`, types, constants, schemas or text).
 *
 * @param {string} layer - The importing file's layer.
 * @param {string} path - The imported file, relative to `src/`.
 *
 * @returns {boolean} `true` when the import breaks the layer order or reaches past the module's public face.
 */
function isForbidden(layer: string, path: string): boolean {
  const target = layerOf(path);
  if (target === layer) {
    return false;
  }
  if (rankOf(target) >= rankOf(layer)) {
    return true;
  }
  return !(OPEN_LAYERS.has(target) || layer === 'testing' || PUBLIC_FILE_PATTERN.test(path));
}

/**
 * Lists the imports of one file that break the layer order or a module boundary.
 *
 * @param {string} file - The importing file, relative to `src/`.
 * @param {readonly string[]} imports - The paths it imports, relative to `src/`.
 *
 * @returns {string[]} One `file -> import` line per forbidden import; empty when the file follows the rules.
 * @throws {Error} If the file or an import sits in a layer without a rank.
 */
function violations(file: string, imports: readonly string[]): string[] {
  const layer = layerOf(file);
  return imports.filter((path) => isForbidden(layer, path)).map((path) => `${file} -> ${path}`);
}

/**
 * Reads every source file except the tests, which may import the test helpers from any layer.
 *
 * @returns {Map<string, string[]>} Each file, relative to `src/`, with the `#src/` paths it imports.
 */
function sourceImports(): Map<string, string[]> {
  const files = globSync('**/*.ts', { cwd: SOURCE_DIR }).filter((file) => !file.endsWith('.test.ts'));
  return new Map(
    files.map((file) => {
      const source = readFileSync(join(SOURCE_DIR, file), 'utf8');
      return [file, Array.from(source.matchAll(SOURCE_IMPORT_PATTERN), ([path]) => path)];
    }),
  );
}

describe('layers', () => {
  it('keeps every import in the same or a lower layer, through the public face of a module', () => {
    const imports = sourceImports();
    expect(imports.size).toBeGreaterThan(0);
    expect([...imports].flatMap(([file, paths]) => violations(file, paths))).toEqual([]);
  });

  it('refuses an import from a higher layer, another feature module or the test helpers', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`core/apdu/${module}`, ['core/yubikey/yubikey.module.ts'])).toHaveLength(1);
    expect(violations(`modules/setup/${module}`, ['modules/sign/sign.module.ts'])).toHaveLength(1);
    expect(violations(`modules/address/${module}`, ['modules/sign/sign.types.ts'])).toHaveLength(1);
    expect(violations(`core/yubikey/${module}`, [`testing/${module}`])).toHaveLength(1);
    expect(violations(module, [`testing/${module}`])).toHaveLength(1);
  });

  it('refuses an import that reaches past the public face of a lower module', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`modules/sign/${module}`, [`core/yubikey/${module}`])).toHaveLength(1);
    expect(violations('app.module.ts', [`core/pcsc/${module}`, `modules/setup/${module}`])).toHaveLength(2);
  });

  it('allows the same module, the public face of a lower one, and any file of a library', () => {
    const module = faker.system.commonFileName('ts');
    const imports = [
      `modules/sign/${module}`,
      `modules/sign/safe/${module}`,
      'core/yubikey/yubikey.module.ts',
      'core/yubikey/yubikey.types.ts',
      `core/apdu/${module}`,
      `core/terminal/${module}`,
      `shared/${faker.system.directoryPath().slice(1)}/${module}`,
    ];
    expect(violations(`modules/sign/${module}`, imports)).toEqual([]);
    expect(violations(`testing/${module}`, [`core/yubikey/${module}`])).toEqual([]);
    expect(violations('app.module.ts', ['modules/sign/sign.module.ts', 'cli/cli.module.ts'])).toEqual([]);
  });

  it('refuses a folder that has no rank', () => {
    const module = faker.system.commonFileName('ts');
    expect(() => violations(`${faker.string.alpha(12)}/${module}`, [`shared/${module}`])).toThrow('has no rank');
  });
});
