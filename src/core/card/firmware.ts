import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { FirmwareVersion } from '#src/core/card/card.types.ts';
import { firmwareVersionSchema } from '#src/core/card/card.schemas.ts';

/**
 * Decodes the Yubico GET VERSION response.
 *
 * @param {Buffer} version - The response data.
 *
 * @returns {FirmwareVersion} The major, minor and patch numbers.
 * @throws {Error} If the response is not exactly 3 bytes.
 */
export function parseFirmwareVersion(version: Buffer): FirmwareVersion {
  return parseWith(firmwareVersionSchema, version, CARD_MESSAGES.firmwareContext);
}
