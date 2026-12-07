import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import { MIN_KDF_FIRMWARE } from '#src/device/yubikey.constants.ts';
import { getData } from '#src/protocol/openpgp/openpgp-commands.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';
import { readFirmwareVersion } from '#src/device/yubikey-commands.ts';
import type { CardInfo, FirmwareVersion } from '#src/device/yubikey.types.ts';
import { DATA_OBJECT_TAG, ABSENT_STATUS_WORDS } from '#src/protocol/openpgp/card.constants.ts';
import { parseKdfDo, parseSerial, parsePwStatus, parseTouchPolicy } from '#src/protocol/openpgp/card-data.ts';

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
      throw new Error(YUBIKEY_MESSAGES.kdfMissing, { cause: error });
    }
    if (ABSENT_STATUS_WORDS.includes(error.statusWord)) {
      return undefined;
    }
    throw new Error(YUBIKEY_MESSAGES.kdfReadFailed(error.message), { cause: error });
  }
}

/**
 * Reads the card serial, firmware version, signature touch policy, PW1 validity and retry counter, and KDF. Read-only.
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
  const pwStatus = parsePwStatus(await getData(transmit, DATA_OBJECT_TAG.PW_STATUS));
  const kdf = parseKdfDo(await readKdfDo(transmit, firmwareVersion));
  return { serial, firmwareVersion, signatureTouchPolicy, ...pwStatus, kdf };
}
