import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { glob, readFile } from 'node:fs/promises';
import { expect, describe, test as it } from 'vitest';
import {
  LAYER_RANK,
  OPEN_LAYERS,
  GROUP_FOLDERS,
  LOCALES_FOLDER,
  PRIVATE_GROUPS,
  PUBLIC_FILE_PATTERN,
  SOURCE_IMPORT_PATTERN,
} from '#src/testing/testing.constants.ts';

/** The `src/` folder: this test sits at its root. */
const SOURCE_DIR: string = import.meta.dirname;

/**
 * Names the layer of a source file: `app` for a file at the root of `src/`; inside a group folder, the subfolder the file
 * sits in, descending through nested groups (`core/yubikey`, `modules/safe/sign`), or the group itself for a file
 * directly inside it (`modules/safe`); otherwise its top folder under `src/`.
 *
 * @param {string} file - Path relative to `src/`, with `/` separators.
 *
 * @returns {string} The layer name, as a key of `LAYER_RANK`.
 */
function layerOf(file: string): string {
  const [top = '', ...below] = file.split('/');
  if (below.length === 0) {
    return 'app';
  }
  let layer = top;
  // Descend while the layer so far is a group folder and a subfolder other than `locales/` (not just a file) follows it.
  while (GROUP_FOLDERS.has(layer) && below.length > 1 && below[0] !== LOCALES_FOLDER) {
    layer = `${layer}/${below.shift() ?? ''}`;
  }
  return layer;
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
  if (rankOf(target) >= rankOf(layer) || doesReachIntoPrivateGroup(layer, target)) {
    return true;
  }
  return !(OPEN_LAYERS.has(target) || layer === 'testing' || PUBLIC_FILE_PATTERN.test(path));
}

/**
 * Tells whether an import reaches into a subfolder of a private group from outside that group.
 *
 * @param {string} layer - The importing file's layer.
 * @param {string} target - The imported file's layer.
 *
 * @returns {boolean} `true` when the target sits under a private group the importer is not in; the test helpers are
 * exempt.
 */
function doesReachIntoPrivateGroup(layer: string, target: string): boolean {
  return [...PRIVATE_GROUPS].some(
    (group) =>
      target.startsWith(`${group}/`) && layer !== group && !layer.startsWith(`${group}/`) && layer !== 'testing',
  );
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
 * @returns {Promise<Map<string, string[]>>} Each file, relative to `src/`, with the `#src/` paths it imports.
 */
async function sourceImports(): Promise<Map<string, string[]>> {
  const files = (await Array.fromAsync(glob('**/*.ts', { cwd: SOURCE_DIR }))).filter(
    (file) => !file.endsWith('.test.ts'),
  );
  const entries = await Promise.all(
    files.map(async (file): Promise<[string, string[]]> => {
      const source = await readFile(join(SOURCE_DIR, file), 'utf8');
      return [file, Array.from(source.matchAll(SOURCE_IMPORT_PATTERN), ([path]) => path)];
    }),
  );
  return new Map(entries);
}

describe('layers', () => {
  it('keeps every import in the same or a lower layer, through the public face of a module', async () => {
    const imports = await sourceImports();
    expect(imports.size).toBeGreaterThan(0);
    expect([...imports].flatMap(([file, paths]) => violations(file, paths))).toStrictEqual([]);
  });

  it('refuses an import from a higher layer, another feature module or the test helpers', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`core/apdu/${module}`, ['core/yubikey/yubikey.module.ts'])).toHaveLength(1);
    expect(
      violations(`modules/setup/${module}`, ['modules/safe/safe.module.ts', 'modules/config/config.module.ts']),
    ).toHaveLength(2);
    expect(violations(`modules/address/${module}`, ['modules/config/config.types.ts'])).toHaveLength(1);
    expect(violations(`core/yubikey/${module}`, [`testing/${module}`])).toHaveLength(1);
    expect(violations(module, [`testing/${module}`])).toHaveLength(1);
  });

  it('refuses an import that reaches past the public face of a lower module', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`modules/safe/sign/${module}`, [`core/yubikey/${module}`])).toHaveLength(1);
    expect(violations('app.module.ts', [`core/pcsc/${module}`, `modules/setup/${module}`])).toHaveLength(2);
  });

  it('allows the same module, the public face of a lower one, and any file of a library', () => {
    const module = faker.system.commonFileName('ts');
    const imports = [
      `modules/safe/sign/${module}`,
      `modules/safe/sign/safe/${module}`,
      `modules/safe/api/${module}`,
      `modules/safe/tx/${module}`,
      'core/yubikey/yubikey.module.ts',
      'core/yubikey/yubikey.types.ts',
      `core/apdu/${module}`,
      `core/terminal/${module}`,
      `shared/${faker.system.directoryPath().slice(1)}/${module}`,
    ];
    expect(violations(`modules/safe/sign/${module}`, imports)).toStrictEqual([]);
    expect(violations(`testing/${module}`, [`core/yubikey/${module}`])).toStrictEqual([]);
    expect(violations('app.module.ts', ['modules/safe/safe.module.ts', 'cli/cli.module.ts'])).toStrictEqual([]);
  });
});

describe('layers in a nested group', () => {
  it('ranks a file in a nested group by its subfolder, and the group’s own files by the group', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`modules/safe/sign/safe/${module}`, [`modules/safe/api/${module}`])).toStrictEqual([]);
    expect(violations(`modules/safe/${module}`, ['modules/safe/sign/sign.module.ts'])).toStrictEqual([]);
    expect(violations(`modules/safe/api/${module}`, ['modules/safe/safe.types.ts'])).toHaveLength(1);
  });

  it('keeps the children of a nested group apart', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`modules/safe/push/${module}`, ['modules/safe/sign/sign.module.ts'])).toHaveLength(1);
  });

  it('refuses the inner files of a private group from outside it, but not its public face', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`modules/setup/${module}`, [`modules/safe/tx/${module}`])).toHaveLength(1);
    expect(violations('app.module.ts', ['modules/safe/sign/sign.module.ts'])).toHaveLength(1);
    expect(violations('app.module.ts', ['modules/safe/safe.module.ts'])).toStrictEqual([]);
    expect(violations(`testing/${module}`, [`modules/safe/tx/${module}`])).toStrictEqual([]);
  });
});

describe('layer ranks', () => {
  it('refuses a folder that has no rank', () => {
    const module = faker.system.commonFileName('ts');
    expect(() => violations(`${faker.string.alpha(12)}/${module}`, [`shared/${module}`])).toThrow('has no rank');
  });
});
