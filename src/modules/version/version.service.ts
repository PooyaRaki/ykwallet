import { parseVersion } from '#src/shared/version/parse-version.ts';
import type { PackageJson } from '#src/shared/version/version.types.ts';

/**
 * Reads the package's version from its `package.json`.
 *
 * @param {PackageJson} packageJson - The parsed `package.json`.
 *
 * @returns {string} The semantic version, with its pre-release part.
 * @throws {Error} If `version` is not a semantic version.
 */
export function packageVersion(packageJson: PackageJson): string {
  const { version } = packageJson;
  parseVersion(version);
  return version;
}
