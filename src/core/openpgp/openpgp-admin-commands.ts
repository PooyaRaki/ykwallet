import { formatTag } from '#src/shared/encoding/hex.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import { parsePublicKey } from '#src/core/openpgp/public-key.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import type { KeySlot, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { pinBytesSchema, adminPinBytesSchema } from '#src/core/openpgp/openpgp.schemas.ts';
import {
  KEY_SLOT,
  OPENPGP_INS,
  PUT_DATA_P1,
  OPENPGP_PARAMS,
  DATA_OBJECT_TAG,
  SECP256K1_KEY_BYTES,
  KEY_IMPORT_HEADER_END,
  KEY_IMPORT_HEADER_START,
} from '#src/core/openpgp/openpgp.constants.ts';

/**
 * Builds the data of an admin PIN change, `oldVerifier ‖ newVerifier`. Both verifiers are zeroed here.
 *
 * @param {Buffer} oldPin - The current raw admin PIN bytes, already checked; not modified.
 * @param {Buffer} newPin - The new raw admin PIN bytes, already checked; not modified.
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @returns {Buffer} The concatenated verifiers; the caller must zero it.
 * @throws {Error} If the KDF iteration count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
function adminPinChangeData(oldPin: Buffer, newPin: Buffer, kdf: KdfParameters): Buffer {
  let oldVerifier: Buffer | undefined;
  let newVerifier: Buffer | undefined;
  try {
    oldVerifier = derivePinVerifier(oldPin, kdf, 'admin');
    newVerifier = derivePinVerifier(newPin, kdf, 'admin');
    return Buffer.concat([oldVerifier, newVerifier]);
  } finally {
    oldVerifier?.fill(0);
    newVerifier?.fill(0);
  }
}

/**
 * Verifies the admin PIN (PW3), applying the card's KDF first. The derived verifier and the encoded APDU are zeroed
 * after transmit; the caller owns `pin` and must zero it.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} pin - The raw admin PIN bytes (8–127; not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @throws {Error} If the PIN is malformed or wrong (the message includes the remaining tries, never the PIN).
 */
export async function verifyAdminPin(transmit: Transmit, pin: Buffer, kdf: KdfParameters): Promise<void> {
  const verifier = derivePinVerifier(
    parseWith(adminPinBytesSchema, pin, OPENPGP_MESSAGES.command.adminPin),
    kdf,
    'admin',
  );
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.VERIFY,
      params: OPENPGP_PARAMS.VERIFY_PW3,
      data: verifier,
      description: OPENPGP_MESSAGES.command.adminPin,
      sensitive: true,
    });
  } finally {
    verifier.fill(0);
  }
}

/**
 * Writes a data object with PUT DATA. Needs the admin PIN verified first.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {number} tag - Single-byte data object tag (sent as P2).
 * @param {Buffer} data - The data object's new value (not modified).
 * @param {string} description - Names the write in error messages.
 *
 * @throws {ApduStatusError} If the card rejects the write.
 */
export async function putData(transmit: Transmit, tag: number, data: Buffer, description: string): Promise<void> {
  await sendCommand(transmit, {
    ins: OPENPGP_INS.PUT_DATA,
    params: [PUT_DATA_P1, tag],
    data,
    description: OPENPGP_MESSAGES.putData(description, formatTag(tag)),
  });
}

/**
 * Generates a new key pair in a key slot, on the card, replacing the key it held. The private key never leaves the
 * card. Needs the admin PIN verified and the slot's secp256k1 key attributes written first.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {KeySlot} slot - The slot to generate: signature (Ethereum) or authentication (Bitcoin).
 *
 * @returns {Promise<Buffer>} The new public key, as an uncompressed secp256k1 point (`04 ‖ x ‖ y`).
 * @throws {ApduStatusError} If the card refuses the generation.
 * @throws {Error} If the card does not return a 65-byte uncompressed point.
 */
export async function generateKey(transmit: Transmit, slot: KeySlot): Promise<Buffer> {
  const response = await sendCommand(transmit, {
    ins: OPENPGP_INS.GENERATE_ASYMMETRIC_KEY_PAIR,
    params: OPENPGP_PARAMS.GENERATE_KEY,
    data: KEY_SLOT[slot].crt,
    description: OPENPGP_MESSAGES.command.generateKey[slot],
    expectResponse: true,
  });
  return parsePublicKey(response);
}

/**
 * The extended header list that precedes a private key in PUT DATA (card spec 3.4 §4.4.3.12): `4D 2A`, the slot's
 * CRT, then the private key template of one 32-byte entry.
 *
 * @param {KeySlot} slot - The slot the key goes into.
 *
 * @returns {Buffer} The 12-byte header, a new buffer.
 */
export function keyImportHeader(slot: KeySlot): Buffer {
  return Buffer.concat([KEY_IMPORT_HEADER_START, KEY_SLOT[slot].crt, KEY_IMPORT_HEADER_END]);
}

/**
 * Builds the PUT DATA payload that imports a secp256k1 private key into a key slot.
 *
 * @param {KeySlot} slot - The slot the key goes into.
 * @param {SealedSecret} key - The 32-byte private key; opened straight into the returned buffer.
 *
 * @returns {Buffer} The 12-byte header followed by the key (44 bytes). It holds the plaintext key, so the caller
 * zeroes it after sending.
 * @throws {Error} If the key is not 32 bytes.
 */
export function buildKeyImportData(slot: KeySlot, key: SealedSecret): Buffer {
  if (key.length !== SECP256K1_KEY_BYTES) {
    throw new Error(OPENPGP_MESSAGES.privateKeyLength);
  }
  const header = keyImportHeader(slot);
  const data = Buffer.alloc(header.length + key.length);
  header.copy(data);
  try {
    key.openInto(data, header.length);
  } catch (error) {
    data.fill(0);
    throw error;
  }
  return data;
}

/**
 * Imports a private key into a key slot. The plaintext import data and the encoded APDU are zeroed after transmit.
 * Needs the admin PIN verified first.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {KeySlot} slot - The slot the key goes into.
 * @param {SealedSecret} key - The 32-byte private key; the caller destroys it.
 *
 * @throws {ApduStatusError} If the card rejects the import.
 */
export async function importKey(transmit: Transmit, slot: KeySlot, key: SealedSecret): Promise<void> {
  const data = buildKeyImportData(slot, key);
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.PUT_DATA_ODD,
      params: OPENPGP_PARAMS.PUT_DATA_KEY_IMPORT,
      data,
      description: OPENPGP_MESSAGES.command.importKey[slot],
      sensitive: true,
    });
  } finally {
    data.fill(0);
  }
}

/**
 * Sets a new user PIN (PW1) with RESET RETRY COUNTER. Needs the admin PIN verified first. The derived verifier and
 * the encoded APDU are zeroed after transmit; the caller owns `newPin` and must zero it.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} newPin - The new raw user PIN bytes (6–127; not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @throws {Error} If the PIN is malformed (the message never includes the PIN) or the card rejects the change.
 */
export async function resetUserPin(transmit: Transmit, newPin: Buffer, kdf: KdfParameters): Promise<void> {
  const verifier = derivePinVerifier(parseWith(pinBytesSchema, newPin, OPENPGP_MESSAGES.command.newPin), kdf);
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.RESET_RETRY_COUNTER,
      params: OPENPGP_PARAMS.RESET_PW1,
      data: verifier,
      description: OPENPGP_MESSAGES.command.setUserPin,
      sensitive: true,
    });
  } finally {
    verifier.fill(0);
  }
}

/**
 * Replaces the Resetting Code (DO D3), which can set a new user PIN without the admin PIN. Needs the admin PIN verified
 * first. The derived verifier and the encoded APDU are zeroed; the caller owns `code` and must zero it.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} code - The new raw code (`RESETTING_CODE_BYTES`; not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @throws {ApduStatusError} If the card rejects the write.
 */
export async function replaceResettingCode(transmit: Transmit, code: Buffer, kdf: KdfParameters): Promise<void> {
  const verifier = derivePinVerifier(code, kdf);
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.PUT_DATA,
      params: [PUT_DATA_P1, DATA_OBJECT_TAG.RESETTING_CODE],
      data: verifier,
      description: OPENPGP_MESSAGES.command.replaceResettingCode,
      sensitive: true,
    });
  } finally {
    verifier.fill(0);
  }
}

/**
 * Changes the admin PIN (PW3), sending `oldVerifier ‖ newVerifier`. Both verifiers, their concatenation and the
 * encoded APDU are zeroed; the caller owns both raw PINs and must zero them.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} oldPin - The current raw admin PIN bytes (8–127; not modified).
 * @param {Buffer} newPin - The new raw admin PIN bytes (8–127; not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @throws {Error} If a PIN is malformed (the message never includes the PIN) or the card rejects the change.
 */
export async function changeAdminPin(
  transmit: Transmit,
  oldPin: Buffer,
  newPin: Buffer,
  kdf: KdfParameters,
): Promise<void> {
  const checkedOld = parseWith(adminPinBytesSchema, oldPin, OPENPGP_MESSAGES.command.oldAdminPin);
  const checkedNew = parseWith(adminPinBytesSchema, newPin, OPENPGP_MESSAGES.command.newAdminPin);
  const data = adminPinChangeData(checkedOld, checkedNew, kdf);
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.CHANGE_REFERENCE_DATA,
      params: OPENPGP_PARAMS.CHANGE_PW3,
      data,
      description: OPENPGP_MESSAGES.command.changeAdminPin,
      sensitive: true,
    });
  } finally {
    data.fill(0);
  }
}
