import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { getData } from '#src/core/openpgp/openpgp-commands.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { ApduStatusError } from '#src/core/apdu/apdu-response.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import { firmwareVersionSchema } from '#src/core/card/card.schemas.ts';
import type { CardInfo, FirmwareVersion } from '#src/core/card/card.types.ts';
import { MIN_KDF_FIRMWARE, GET_VERSION_COMMAND } from '#src/core/card/card.constants.ts';
import { DATA_OBJECT_TAG, ABSENT_STATUS_WORDS } from '#src/core/openpgp/openpgp.constants.ts';
import { parseKdfDo, parseSerial, parsePwStatus, parseTouchPolicy } from '#src/core/openpgp/card-data.ts';

/**
 * Reads a data object the card may not have. Only for data objects whose absence fails closed (D6 → `unknown`).
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {number} tag - Single-byte data object tag.
 *
 * @returns {Promise<Buffer | undefined>} The value, or `undefined` if the card rejected the read with a status word.
 * @throws {Error} On any other failure (transport errors, malformed responses).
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
 * Reads the KDF-DO, failing closed: a wrong guess of "no KDF" would send the plaintext PIN and burn a PIN try.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {FirmwareVersion} firmwareVersion - The card's firmware; 5.2.0 and later must have a KDF-DO.
 *
 * @returns {Promise<Buffer | undefined>} The KDF-DO value, or `undefined` if a pre-5.2.0 card reports it absent
 *   (6A88, 6A82, 6B00, 6D00).
 * @throws {Error} On firmware 5.2.0 or later if the card rejects the read at all; on older firmware for any other status
 *   word; and on transport failures.
 */
async function readKdfDo(transmit: Transmit, firmwareVersion: FirmwareVersion): Promise<Buffer | undefined> {
  try {
    return await getData(transmit, DATA_OBJECT_TAG.KDF);
  } catch (error) {
    if (!(error instanceof ApduStatusError)) {
      throw error;
    }
    if (!isVersionOlderThan(firmwareVersion, MIN_KDF_FIRMWARE)) {
      throw new Error(CARD_MESSAGES.kdfMissing, { cause: error });
    }
    if (ABSENT_STATUS_WORDS.includes(error.statusWord)) {
      return undefined;
    }
    throw new Error(CARD_MESSAGES.kdfReadFailed(error.message), { cause: error });
  }
}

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
  return parseWith(firmwareVersionSchema, version, CARD_MESSAGES.firmwareContext);
}

/**
 * Reads the card serial, firmware version, signature and authentication touch policies, PW1 validity and retry counter, and KDF. Read-only.
 * The OpenPGP application must already be selected.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<CardInfo>} What the card reports about its identity, PIN, touch policy and KDF.
 * @throws {Error} If the card is not an OpenPGP YubiKey, or a mandatory data object is missing or malformed.
 */
export async function readCardInfo(transmit: Transmit): Promise<CardInfo> {
  const serial = parseSerial(await getData(transmit, DATA_OBJECT_TAG.AID));
  const firmwareVersion = await readFirmwareVersion(transmit);
  const signatureTouchPolicy = parseTouchPolicy(await readOptionalData(transmit, DATA_OBJECT_TAG.UIF_SIGNATURE));
  const authenticationTouchPolicy = parseTouchPolicy(
    await readOptionalData(transmit, DATA_OBJECT_TAG.UIF_AUTHENTICATION),
  );
  const pwStatus = parsePwStatus(await getData(transmit, DATA_OBJECT_TAG.PW_STATUS));
  const kdf = parseKdfDo(await readKdfDo(transmit, firmwareVersion));
  return { serial, firmwareVersion, signatureTouchPolicy, authenticationTouchPolicy, ...pwStatus, kdf };
}
