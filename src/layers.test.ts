import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { globSync, readFileSync } from 'node:fs';
import { expect, describe, test as it } from 'vitest';
import { LAYER_RANK, SOURCE_IMPORT_PATTERN } from '#src/testing/layers.constants.ts';

/** The `src/` folder: this test sits at its root. */
const SOURCE_DIR: string = import.meta.dirname;

/**
 * Names the layer of a source file: its top folder under `src/`, or `features/<name>` inside a feature.
 *
 * @param {string} file - Path relative to `src/`, with `/` separators.
 *
 * @returns {string} The layer name, as a key of `LAYER_RANK`.
 */
function layerOf(file: string): string {
  const [top = '', feature = ''] = file.split('/');
  return top === 'features' ? `features/${feature}` : top;
}

/**
 * Looks up the rank of a layer.
 *
 * @param {string} layer - A layer name from {@link layerOf}.
 *
 * @returns {number} Its rank; a lower rank sits lower in the dependency order.
 * @throws {Error} If the layer has no rank (a new top folder must be ranked in `LAYER_RANK` first).
 */
function rankOf(layer: string): number {
  const rank = LAYER_RANK.get(layer);
  if (rank === undefined) {
    throw new Error(`Layer ${layer} has no rank in LAYER_RANK`);
  }
  return rank;
}

/**
 * Lists the imports of one file that break the layer order.
 *
 * @param {string} file - The importing file, relative to `src/`.
 * @param {readonly string[]} imports - The paths it imports, relative to `src/`.
 *
 * @returns {string[]} One `file -> import` line per forbidden import; empty when the file follows the order.
 * @throws {Error} If the file or an import sits in a layer without a rank.
 */
function violations(file: string, imports: readonly string[]): string[] {
  const layer = layerOf(file);
  return imports
    .filter((path) => {
      const target = layerOf(path);
      return target !== layer && rankOf(target) >= rankOf(layer);
    })
    .map((path) => `${file} -> ${path}`);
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
  it('keeps every import in the same or a lower layer', () => {
    const imports = sourceImports();
    expect(imports.size).toBeGreaterThan(0);
    expect([...imports].flatMap(([file, paths]) => violations(file, paths))).toEqual([]);
  });

  it('refuses an import from a higher layer, the other feature or the test helpers', () => {
    const module = faker.system.commonFileName('ts');
    expect(violations(`protocol/${module}`, [`device/${module}`])).toHaveLength(1);
    expect(violations(`features/setup/${module}`, [`features/sign/${module}`])).toHaveLength(1);
    expect(violations(`features/address/${module}`, [`features/sign/${module}`])).toHaveLength(1);
    expect(violations(`device/${module}`, [`testing/${module}`])).toHaveLength(1);
  });

  it('allows an import from the same or a lower layer', () => {
    const module = faker.system.commonFileName('ts');
    const imports = [`features/sign/${module}`, `features/common/${module}`, `shared/${module}`];
    expect(violations(`features/sign/${module}`, imports)).toEqual([]);
  });

  it('refuses a folder that has no rank', () => {
    const module = faker.system.commonFileName('ts');
    expect(() => violations(`${faker.string.alpha(12)}/${module}`, [`shared/${module}`])).toThrow('has no rank');
  });
});
