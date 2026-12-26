import type { Version } from '#src/shared/version/version.types.ts';
import { VERSION_PATTERN } from '#src/shared/version/version.constants.ts';
import { NODE_ENGINE_PREFIX } from '#src/shared/version/node-engine.constants.ts';
import { VERSION_FORMAT_MESSAGES } from '#src/shared/version/version.messages.ts';

/**
 * Reads a `major.minor.patch` version string, dropping any pre-release part. A plain function, not a zod schema: every
 * start needs it.
 *
 * @param {string} text - The version, `26.15.0`.
 *
 * @returns {Version} Its three numbers.
 * @throws {Error} If the text is not a version.
 */
export function parseVersion(text: string): Version {
  const parts = VERSION_PATTERN.exec(text)?.groups;
  if (parts === undefined) {
    throw new Error(VERSION_FORMAT_MESSAGES.notVersion(text));
  }
  return { major: Number(parts['major']), minor: Number(parts['minor']), patch: Number(parts['patch']) };
}

/**
 * Reads the oldest supported Node.js from the `engines.node` of this package.
 *
 * @param {string} range - The range, written `>=major.minor.patch`.
 *
 * @returns {Version} The version after `>=`.
 * @throws {Error} If the range is written another way.
 */
export function parseNodeEngine(range: string): Version {
  if (!range.startsWith(NODE_ENGINE_PREFIX)) {
    throw new Error(VERSION_FORMAT_MESSAGES.notVersion(range));
  }
  return parseVersion(range.slice(NODE_ENGINE_PREFIX.length));
}
