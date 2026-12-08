import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { ApduStatusError } from '#src/core/apdu/apdu-response.ts';
import { parseFirmwareVersion } from '#src/core/card/firmware.ts';
import type { FirmwareVersion } from '#src/core/card/card.types.ts';
import { GET_VERSION_COMMAND } from '#src/core/card/card.constants.ts';

/**
 * Reads the firmware version with the Yubico GET VERSION command. The OpenPGP application must already be selected.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<FirmwareVersion>} The major, minor and patch numbers.
 * @throws {Error} "not a YubiKey" if the card rejects GET VERSION; also if the response is not 3 bytes.
 */
export async function readFirmwareVersion(transmit: Transmit): Promise<FirmwareVersion> {
  let version: Buffer;
  try {
    version = await sendCommand(transmit, {
      ins: GET_VERSION_COMMAND.INS,
      params: GET_VERSION_COMMAND.PARAMS,
      data: Buffer.alloc(0),
      description: 'GET VERSION',
      expectResponse: true,
    });
  } catch (error) {
    if (error instanceof ApduStatusError) {
      throw new Error(CARD_MESSAGES.notYubiKey, { cause: error });
    }
    throw error;
  }
  return parseFirmwareVersion(version);
}
