import { formatTag } from '#src/shared/encoding/hex.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import type { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import { parseSignaturePublicKey } from '#src/core/openpgp/public-key.ts';
import { pinBytesSchema, adminPinBytesSchema } from '#src/core/openpgp/openpgp.schemas.ts';
import {
  OPENPGP_INS,
  PUT_DATA_P1,
  OPENPGP_PARAMS,
  KEY_IMPORT_HEADER,
  SIGNATURE_KEY_CRT,
  SECP256K1_KEY_BYTES,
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
 * Generates a new key pair in the signature slot, on the card, replacing the key it held. The private key never
 * leaves the card. Needs the admin PIN verified and the secp256k1 key attributes written first.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<Buffer>} The new public key, as an uncompressed secp256k1 point (`04 ‖ x ‖ y`).
 * @throws {ApduStatusError} If the card refuses the generation.
 * @throws {Error} If the card does not return a 65-byte uncompressed point.
 */
export async function generateSignatureKey(transmit: Transmit): Promise<Buffer> {
  const response = await sendCommand(transmit, {
    ins: OPENPGP_INS.GENERATE_ASYMMETRIC_KEY_PAIR,
    params: OPENPGP_PARAMS.GENERATE_KEY,
    data: SIGNATURE_KEY_CRT,
    description: OPENPGP_MESSAGES.command.generateKey,
    expectResponse: true,
  });
  return parseSignaturePublicKey(response);
}

/**
 * Builds the PUT DATA payload that imports a secp256k1 private key into the signature slot.
 *
 * @param {SealedSecret} key - The 32-byte private key; opened straight into the returned buffer.
 *
 * @returns {Buffer} The 12-byte header followed by the key (44 bytes). It holds the plaintext key, so the caller
 * zeroes it after sending.
 * @throws {Error} If the key is not 32 bytes.
 */
export function buildKeyImportData(key: SealedSecret): Buffer {
  if (key.length !== SECP256K1_KEY_BYTES) {
    throw new Error(OPENPGP_MESSAGES.privateKeyLength);
  }
  const data = Buffer.alloc(KEY_IMPORT_HEADER.length + key.length);
  KEY_IMPORT_HEADER.copy(data);
  try {
    key.openInto(data, KEY_IMPORT_HEADER.length);
  } catch (error) {
    data.fill(0);
    throw error;
  }
  return data;
}

/**
 * Imports the private key into the signature slot. The plaintext import data and the encoded APDU are zeroed after
 * transmit. Needs the admin PIN verified first.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SealedSecret} key - The 32-byte private key; the caller destroys it.
 *
 * @throws {ApduStatusError} If the card rejects the import.
 */
export async function importSignatureKey(transmit: Transmit, key: SealedSecret): Promise<void> {
  const data = buildKeyImportData(key);
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.PUT_DATA_ODD,
      params: OPENPGP_PARAMS.PUT_DATA_KEY_IMPORT,
      data,
      description: OPENPGP_MESSAGES.command.importKey,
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
