import { parseWith } from '#src/shared/validation/validation.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import type { FirmwareVersion } from '#src/device/yubikey.types.ts';
import { firmwareVersionSchema } from '#src/device/yubikey.schemas.ts';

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
