import type { Version } from '#src/shared/version/version.types.ts';

/**
 * Formats a version as `major.minor.patch`.
 *
 * @param {Version} version - The version.
 *
 * @returns {string} E.g. `5.7.1`.
 */
export function formatVersion(version: Version): string {
  return `${version.major}.${version.minor}.${version.patch}`;
}

/**
 * Checks whether `version` is older than `minimum`.
 *
 * @param {Version} version - The version to check.
 * @param {Version} minimum - The version to compare against.
 *
 * @returns {boolean} `true` when `version` comes strictly before `minimum`.
 */
export function isVersionOlderThan(version: Version, minimum: Version): boolean {
  if (version.major !== minimum.major) {
    return version.major < minimum.major;
  }
  if (version.minor !== minimum.minor) {
    return version.minor < minimum.minor;
  }
  return version.patch < minimum.patch;
}
