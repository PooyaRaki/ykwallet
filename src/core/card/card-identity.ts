import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { readCardInfo } from '#src/core/card/card-info.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { ApduStatusError } from '#src/core/apdu/apdu-response.ts';
import { DATA_OBJECT_TAG } from '#src/core/openpgp/openpgp.constants.ts';
import { parseSignatureFingerprint } from '#src/core/openpgp/card-data.ts';
import type { KeyIdentity, SlotIdentity } from '#src/core/card/card.types.ts';
import { getData, selectOpenPgp, readSignaturePublicKey } from '#src/core/openpgp/openpgp-commands.ts';

/**
 * Reads the signature public key. The slot counts as empty only when no fingerprint was written AND the card refuses
 * the read with a status word: a key imported without a fingerprint is still a key.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {boolean} hasNoFingerprint - Whether the signature fingerprint (first 20 bytes of DO C5) is all zero.
 *
 * @returns {Promise<Buffer | undefined>} The 65-byte public key, or `undefined` for an empty slot.
 * @throws {Error} If the read fails while a fingerprint is set, or fails other than with a card status word.
 */
async function readSlotPublicKey(transmit: Transmit, hasNoFingerprint: boolean): Promise<Buffer | undefined> {
  try {
    return await readSignaturePublicKey(transmit);
  } catch (error) {
    if (hasNoFingerprint && error instanceof ApduStatusError) {
      return undefined;
    }
    throw error;
  }
}

/**
 * Reads the card and its signature slot: SELECT, card info, the fingerprints (DO 6E), then the signature public key.
 * Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<SlotIdentity>} The card info, and the signer address or `undefined` for an empty slot (an all-zero
 * fingerprint and a public key the card refuses to read).
 * @throws {Error} If the card is not an OpenPGP YubiKey or returns malformed data.
 */
export async function readSlotIdentity(transmit: Transmit): Promise<SlotIdentity> {
  await selectOpenPgp(transmit);
  const info = await readCardInfo(transmit);
  const fingerprint = parseSignatureFingerprint(await getData(transmit, DATA_OBJECT_TAG.APPLICATION_RELATED));
  const publicKey = await readSlotPublicKey(
    transmit,
    fingerprint.every((byte) => byte === 0),
  );
  return { info, address: publicKey === undefined ? undefined : publicKeyToAddress(bufferToHex(publicKey)) };
}

/**
 * Reads what identifies the signing key on a card. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<KeyIdentity>} The card info and the signer address derived from the public key.
 * @throws {Error} If the card is not an OpenPGP YubiKey, returns malformed data, or its signature slot is empty.
 */
export async function readKeyIdentity(transmit: Transmit): Promise<KeyIdentity> {
  const { info, address } = await readSlotIdentity(transmit);
  if (address === undefined) {
    throw new Error(CARD_MESSAGES.emptySlot);
  }
  return { info, address };
}
