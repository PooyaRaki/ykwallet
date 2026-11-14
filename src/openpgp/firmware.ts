import type { FirmwareVersion } from '../types/card.types.ts';

/**
 * Formats a firmware version as `major.minor.patch`.
 *
 * @param version - Firmware version.
 * @returns The formatted version.
 */
export function formatFirmware(version: FirmwareVersion): string {
  return `${version.major}.${version.minor}.${version.patch}`;
}

/**
 * Checks whether `version` is older than `minimum`.
 *
 * @param version - Version to check.
 * @param minimum - Minimum version.
 * @returns True if `version` < `minimum`.
 */
export function isFirmwareOlderThan(version: FirmwareVersion, minimum: FirmwareVersion): boolean {
  if (version.major !== minimum.major) {
    return version.major < minimum.major;
  }
  if (version.minor !== minimum.minor) {
    return version.minor < minimum.minor;
  }
  return version.patch < minimum.patch;
}
