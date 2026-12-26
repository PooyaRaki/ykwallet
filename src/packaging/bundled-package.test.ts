import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import type { ReadText } from '#src/shared/files/files.types.ts';
import { fakeBundledPackage, fakePackageName } from '#src/testing/faker.ts';
import { LICENSE_FILE } from '#src/packaging/packaging.constants.ts';
import { chunkName, packageFolder, readBundledPackage } from '#src/packaging/bundled-package.ts';

/**
 * Reads files from a table instead of the disk.
 *
 * @param {ReadonlyMap<string, string>} files - The content of each file, by path.
 *
 * @returns {ReadText} The reader; it rejects for a path not in the table.
 */
function readFrom(files: ReadonlyMap<string, string>): ReadText {
  return (path: string): Promise<string> => {
    const text = files.get(path);
    return text === undefined ? Promise.reject(new Error(`no such file: ${path}`)) : Promise.resolve(text);
  };
}

describe('packageFolder', () => {
  it.each([false, true])('finds the folder of the package a module belongs to (scoped: %j)', (isScoped) => {
    const folder = `/${faker.string.alpha(6)}/node_modules/${fakePackageName(isScoped)}`;
    expect(packageFolder(`${folder}/dist/${faker.string.alpha(5)}.js`)).toBe(folder);
  });

  it('finds the innermost package of a nested one', () => {
    const folder = `/node_modules/${fakePackageName(false)}/node_modules/${fakePackageName(true)}`;
    expect(packageFolder(`${folder}/index.js`)).toBe(folder);
  });

  it('reads Windows paths', () => {
    const name = fakePackageName(false);
    expect(packageFolder(`C:\\app\\node_modules\\${name}\\index.js`)).toBe(`C:/app/node_modules/${name}`);
  });

  it('finds none for a source file', () => {
    expect(packageFolder(`/${faker.string.alpha(6)}/src/main.ts`)).toBeUndefined();
  });
});

describe('readBundledPackage', () => {
  it('reads the name, version and license of a package, and the text of its license', async () => {
    const folder = `/node_modules/${fakePackageName(false)}`;
    const { licenseText, ...manifest } = fakeBundledPackage(fakePackageName(true));
    const files = new Map([
      [join(folder, 'package.json'), JSON.stringify({ ...manifest, main: faker.system.fileName() })],
      [join(folder, LICENSE_FILE), licenseText],
    ]);
    expect(await readBundledPackage(folder, readFrom(files))).toStrictEqual({ ...manifest, licenseText });
  });

  it('fails for a package without a license file', async () => {
    const folder = `/node_modules/${fakePackageName(false)}`;
    const { licenseText: _, ...manifest } = fakeBundledPackage();
    const files = new Map([[join(folder, 'package.json'), JSON.stringify(manifest)]]);
    await expect(readBundledPackage(folder, readFrom(files))).rejects.toThrow(LICENSE_FILE);
  });

  it('refuses a license that is not one identifier', async () => {
    const folder = `/node_modules/${fakePackageName(false)}`;
    const { licenseText, ...manifest } = { ...fakeBundledPackage(), license: 'MIT OR Apache-2.0' };
    const files = new Map([
      [join(folder, 'package.json'), JSON.stringify(manifest)],
      [join(folder, LICENSE_FILE), licenseText],
    ]);
    await expect(readBundledPackage(folder, readFrom(files))).rejects.toThrow('license');
  });
});

describe('chunkName', () => {
  it('names a chunk after its package and version, without the characters of a scope', () => {
    const version = faker.system.semver();
    expect(chunkName({ name: '@noble/curves', version })).toBe(`npm-noble-curves-${version}`);
  });
});
