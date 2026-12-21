import { formatTag } from '#src/shared/encoding/hex.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import { parsePublicKey } from '#src/core/openpgp/public-key.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { rawSignatureSchema } from '#src/core/crypto/crypto.schemas.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import type { KeySlot, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { digestSchema, pinBytesSchema } from '#src/core/openpgp/openpgp.schemas.ts';
import {
  KEY_SLOT,
  GET_DATA_P1,
  OPENPGP_AID,
  OPENPGP_INS,
  OPENPGP_PARAMS,
} from '#src/core/openpgp/openpgp.constants.ts';

/**
 * Verifies the user PIN (PW1) in one of its two modes, applying the card's KDF first. The PIN length (6–127 bytes) is
 * checked on the raw PIN. The derived verifier and the encoded APDU are zeroed after transmit; the caller owns `pin`
 * and must zero it.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} pin - The raw user PIN bytes (not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 * @param {readonly [number, number]} params - P1/P2: `00 81` for the signature key, `00 82` for the other keys.
 *
 * @throws {Error} If the PIN is malformed or wrong (the message includes the remaining tries, never the PIN).
 */
async function verifyPw1(
  transmit: Transmit,
  pin: Buffer,
  kdf: KdfParameters,
  params: readonly [number, number],
): Promise<void> {
  const verifier = derivePinVerifier(parseWith(pinBytesSchema, pin, OPENPGP_MESSAGES.command.pin), kdf);
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.VERIFY,
      params,
      data: verifier,
      description: OPENPGP_MESSAGES.command.pin,
      sensitive: true,
    });
  } finally {
    verifier.fill(0);
  }
}

/**
 * Selects the OpenPGP application on the card.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @throws {ApduStatusError} If the card has no OpenPGP application.
 */
export async function selectOpenPgp(transmit: Transmit): Promise<void> {
  await sendCommand(transmit, {
    ins: OPENPGP_INS.SELECT,
    params: OPENPGP_PARAMS.SELECT_BY_AID,
    data: OPENPGP_AID,
    description: OPENPGP_MESSAGES.command.selectOpenPgp,
  });
}

/**
 * Reads the public key of a key slot.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {KeySlot} slot - The slot to read: signature (Ethereum) or authentication (Bitcoin).
 *
 * @returns {Promise<Buffer>} The uncompressed secp256k1 point (`04 ‖ x ‖ y`).
 * @throws {Error} If the card does not return a 65-byte uncompressed point.
 */
export async function readPublicKey(transmit: Transmit, slot: KeySlot): Promise<Buffer> {
  const response = await sendCommand(transmit, {
    ins: OPENPGP_INS.GENERATE_ASYMMETRIC_KEY_PAIR,
    params: OPENPGP_PARAMS.READ_PUBLIC_KEY,
    data: KEY_SLOT[slot].crt,
    description: OPENPGP_MESSAGES.command.readPublicKey,
    expectResponse: true,
  });
  return parsePublicKey(response);
}

/**
 * Reads a simple data object with GET DATA.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {number} tag - Single-byte data object tag (sent as P2).
 *
 * @returns {Promise<Buffer>} The data object's value.
 * @throws {Error} If the card rejects the read (`ApduStatusError`) or the transport fails.
 */
export async function getData(transmit: Transmit, tag: number): Promise<Buffer> {
  return await sendCommand(transmit, {
    ins: OPENPGP_INS.GET_DATA,
    params: [GET_DATA_P1, tag],
    data: Buffer.alloc(0),
    description: `GET DATA ${formatTag(tag)}`,
    expectResponse: true,
  });
}

/**
 * Verifies the user PIN (PW1) for signing with the signature key (mode 81), applying the card's KDF first. The caller
 * owns `pin` and must zero it.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} pin - The raw user PIN bytes (not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @throws {Error} If the PIN is malformed or wrong (the message includes the remaining tries, never the PIN).
 */
export async function verifySigningPin(transmit: Transmit, pin: Buffer, kdf: KdfParameters): Promise<void> {
  await verifyPw1(transmit, pin, kdf, OPENPGP_PARAMS.VERIFY_PW1_SIGN);
}

/**
 * Verifies the user PIN (PW1) in mode 82, which authorises INTERNAL AUTHENTICATE (the authentication key) and unlocks
 * private-use DO 0103 (the configuration key). It stays verified until the session ends with a card reset. Applies the
 * card's KDF first; the caller owns `pin` and must zero it.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} pin - The raw user PIN bytes (not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @throws {Error} If the PIN is malformed or wrong (the message includes the remaining tries, never the PIN).
 */
export async function verifyUserPin(transmit: Transmit, pin: Buffer, kdf: KdfParameters): Promise<void> {
  await verifyPw1(transmit, pin, kdf, OPENPGP_PARAMS.VERIFY_PW1_OTHER);
}

/**
 * Signs a digest with the signature key. The card may wait for a touch before answering.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} digest - The 32-byte hash to sign.
 *
 * @returns {Promise<Buffer>} The raw 64-byte `r ‖ s` signature.
 * @throws {Error} If the digest is not 32 bytes or the card returns a malformed signature.
 */
export async function computeDigitalSignature(transmit: Transmit, digest: Buffer): Promise<Buffer> {
  const response = await sendCommand(transmit, {
    ins: OPENPGP_INS.PERFORM_SECURITY_OPERATION,
    params: OPENPGP_PARAMS.COMPUTE_DIGITAL_SIGNATURE,
    data: parseWith(digestSchema, digest, OPENPGP_MESSAGES.command.digest),
    description: OPENPGP_MESSAGES.command.sign,
    expectResponse: true,
  });
  return parseWith(rawSignatureSchema, response, OPENPGP_MESSAGES.command.signatureFromCard);
}

/**
 * Signs a digest with the authentication key (INTERNAL AUTHENTICATE). Needs PW1 verified in mode 82; the card may wait
 * for a touch before answering.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} digest - The 32-byte hash to sign.
 *
 * @returns {Promise<Buffer>} The raw 64-byte `r ‖ s` signature, not yet normalised to low-S.
 * @throws {Error} If the digest is not 32 bytes or the card returns a malformed signature.
 */
export async function internalAuthenticate(transmit: Transmit, digest: Buffer): Promise<Buffer> {
  const response = await sendCommand(transmit, {
    ins: OPENPGP_INS.INTERNAL_AUTHENTICATE,
    params: OPENPGP_PARAMS.INTERNAL_AUTHENTICATE,
    data: parseWith(digestSchema, digest, OPENPGP_MESSAGES.command.digest),
    description: OPENPGP_MESSAGES.command.internalAuthenticate,
    expectResponse: true,
  });
  return parseWith(rawSignatureSchema, response, OPENPGP_MESSAGES.command.signatureFromCard);
}
