import { parseWith } from '#src/shared/validation/validation.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import type { FirmwareVersion } from '#src/device/yubikey.types.ts';
import { firmwareVersionSchema } from '#src/device/yubikey.schemas.ts';

/**
 * Formats a firmware version as `major.minor.patch`.
 *
 * @param {FirmwareVersion} version - The firmware version.
 *
 * @returns {string} E.g. `5.7.1`.
 */
export function formatFirmware(version: FirmwareVersion): string {
  return `${version.major}.${version.minor}.${version.patch}`;
}

/**
 * Checks whether `version` is older than `minimum`.
 *
 * @param {FirmwareVersion} version - The card's firmware.
 * @param {FirmwareVersion} minimum - The version to compare against.
 *
 * @returns {boolean} `true` when `version` comes strictly before `minimum`.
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

/**
 * Decodes the Yubico GET VERSION response.
 *
 * @param {Buffer} version - The response data.
 *
 * @returns {FirmwareVersion} The major, minor and patch numbers.
 * @throws {Error} If the response is not exactly 3 bytes.
 */
export function parseFirmwareVersion(version: Buffer): FirmwareVersion {
  return parseWith(firmwareVersionSchema, version, YUBIKEY_MESSAGES.firmwareContext);
}
