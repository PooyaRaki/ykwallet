import { parseWith } from '#src/shared/validation/validation.ts';
import { packageVersionSchema } from '#src/modules/version/version.schemas.ts';

/**
 * Reads the package's version from its `package.json`.
 *
 * @param {unknown} packageJson - The parsed `package.json`, untrusted.
 *
 * @returns {string} The semantic version.
 * @throws {Error} If `package.json` has no semantic `version`.
 */
export function packageVersion(packageJson: unknown): string {
  return parseWith(packageVersionSchema, packageJson, 'package.json');
}
