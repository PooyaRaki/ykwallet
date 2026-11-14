import type { Transmit } from '../types/apdu.types.ts';
import type { CardInfo } from '../types/card.types.ts';
import { ApduStatusError } from '../apdu/apdu.response.ts';
import { DATA_OBJECT_TAG } from './card.constants.ts';
import { getData, getYubicoVersion } from './openpgp.commands.ts';
import {
  parseKdfDo,
  parseSerial,
  parseTouchPolicy,
  parseFirmwareVersion,
  parsePinValidForMultipleSignatures,
} from './card-data.ts';

/**
 * Reads a data object the card may not have.
 *
 * @param transmit - Card transport.
 * @param tag - Data object tag.
 * @returns The value, or `undefined` if the card rejected the read with a status word.
 * @throws On any other failure (transport errors, malformed responses).
 */
async function readOptionalData(transmit: Transmit, tag: number): Promise<Buffer | undefined> {
  try {
    return await getData(transmit, tag);
  } catch (error) {
    if (error instanceof ApduStatusError) {
      return undefined;
    }
    throw error;
  }
}

/**
 * Reads the raw firmware version with Yubico GET VERSION.
 *
 * @param transmit - Card transport.
 * @returns The response data.
 * @throws "not a YubiKey" if the card rejects the command.
 */
async function readYubicoVersion(transmit: Transmit): Promise<Buffer> {
  try {
    return await getYubicoVersion(transmit);
  } catch (error) {
    if (error instanceof ApduStatusError) {
      throw new Error('Card is not a YubiKey (GET VERSION rejected)', { cause: error });
    }
    throw error;
  }
}

/**
 * Reads the card serial, firmware version, signature touch policy, PW1 validity and KDF. Read-only.
 * The OpenPGP application must already be selected.
 *
 * @param transmit - Card transport.
 * @returns The card info.
 * @throws If the card is not an OpenPGP YubiKey, or a mandatory data object is missing or malformed.
 */
export async function readCardInfo(transmit: Transmit): Promise<CardInfo> {
  const serial = parseSerial(await getData(transmit, DATA_OBJECT_TAG.AID));
  const firmwareVersion = parseFirmwareVersion(await readYubicoVersion(transmit));
  const signatureTouchPolicy = parseTouchPolicy(await readOptionalData(transmit, DATA_OBJECT_TAG.UIF_SIGNATURE));
  const pinValidForMultipleSignatures = parsePinValidForMultipleSignatures(
    await getData(transmit, DATA_OBJECT_TAG.PW_STATUS),
  );
  const kdf = parseKdfDo(await readOptionalData(transmit, DATA_OBJECT_TAG.KDF));
  return { serial, firmwareVersion, signatureTouchPolicy, pinValidForMultipleSignatures, kdf };
}
