import { parseFirmwareVersion } from '#src/device/firmware.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import { sendCommand } from '#src/protocol/apdu/apdu-transport.ts';
import type { FirmwareVersion } from '#src/device/yubikey.types.ts';
import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';
import { GET_VERSION_COMMAND } from '#src/device/yubikey.constants.ts';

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
      throw new Error(YUBIKEY_MESSAGES.notYubiKey, { cause: error });
    }
    throw error;
  }
  return parseFirmwareVersion(version);
}
