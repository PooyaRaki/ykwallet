import { join } from 'node:path';
import type { ReadText } from '#src/shared/files/files.types.ts';
import { bundledManifestSchema } from '#src/packaging/packaging.schemas.ts';
import type { BundledPackage, PackageVersion } from '#src/packaging/packaging.types.ts';
import { LICENSE_FILE, PACKAGE_FOLDER_PATTERN } from '#src/packaging/packaging.constants.ts';

/**
 * Finds the npm package a bundled module comes from.
 *
 * @param {string} moduleId - The path of the module, with `/` or `\` separators.
 *
 * @returns {string | undefined} The folder of its package, with `/` separators, or `undefined` for this project's code.
 */
export function packageFolder(moduleId: string): string | undefined {
  return PACKAGE_FOLDER_PATTERN.exec(moduleId.replaceAll('\\', '/'))?.[0];
}

/**
 * Reads what the package lists say about a package.
 *
 * @param {string} folder - The folder the package is installed in.
 * @param {ReadText} readText - Reads the file system.
 *
 * @returns {Promise<BundledPackage>} The package.
 * @throws {Error} If its `package.json` has no name, version or single license identifier, or it ships no license file.
 */
export async function readBundledPackage(folder: string, readText: ReadText): Promise<BundledPackage> {
  const manifest = bundledManifestSchema.parse(JSON.parse(await readText(join(folder, 'package.json'))));
  return { ...manifest, licenseText: await readText(join(folder, LICENSE_FILE)) };
}

/**
 * Names the bundle file that holds one package.
 *
 * @param {PackageVersion} bundled - The package.
 *
 * @returns {string} The name, without a folder or an extension: `npm-noble-curves-2.5.0`.
 */
export function chunkName({ name, version }: PackageVersion): string {
  return `npm-${name.replaceAll('@', '').replaceAll('/', '-')}-${version}`;
}
