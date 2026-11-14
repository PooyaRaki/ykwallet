import { derivePinVerifier } from './kdf.ts';
import { extractEcPoint } from './public-key.ts';
import { parseWith } from '../utils/validation.ts';
import { HEX_RADIX } from '../utils/encoding.constants.ts';
import type { Transmit } from '../types/apdu.types.ts';
import type { KdfParameters } from '../types/card.types.ts';
import { sendCommand } from '../apdu/apdu.transport.ts';
import { rawSignatureSchema } from '../signature/signature.schemas.ts';
import { digestSchema, ecPointSchema, pinBytesSchema } from './openpgp.schemas.ts';
import { GET_DATA_P1, OPENPGP_AID, OPENPGP_INS, OPENPGP_PARAMS, SIGNATURE_KEY_CRT } from './openpgp.constants.ts';

/**
 * Selects the OpenPGP application on the card.
 *
 * @param transmit - Card transport.
 */
export async function selectOpenPgp(transmit: Transmit): Promise<void> {
  await sendCommand(transmit, {
    ins: OPENPGP_INS.SELECT,
    params: OPENPGP_PARAMS.SELECT_BY_AID,
    data: OPENPGP_AID,
    description: 'Select OpenPGP',
  });
}

/**
 * Reads the public key of the signature slot.
 *
 * @param transmit - Card transport.
 * @returns The uncompressed EC point of the signature key.
 * @throws If the card does not return a 65-byte uncompressed point.
 */
export async function readSignaturePublicKey(transmit: Transmit): Promise<Buffer> {
  const response = await sendCommand(transmit, {
    ins: OPENPGP_INS.GENERATE_ASYMMETRIC_KEY_PAIR,
    params: OPENPGP_PARAMS.READ_PUBLIC_KEY,
    data: SIGNATURE_KEY_CRT,
    description: 'Read public key',
    expectResponse: true,
  });
  return parseWith(ecPointSchema, extractEcPoint(response), 'public key from card');
}

/**
 * Reads a simple data object with GET DATA.
 *
 * @param transmit - Card transport.
 * @param tag - Single-byte data object tag (sent as P2).
 * @returns The data object value.
 * @throws If the card rejects the read (`ApduStatusError`) or the transport fails.
 */
export async function getData(transmit: Transmit, tag: number): Promise<Buffer> {
  return await sendCommand(transmit, {
    ins: OPENPGP_INS.GET_DATA,
    params: [GET_DATA_P1, tag],
    data: Buffer.alloc(0),
    description: `GET DATA ${tag.toString(HEX_RADIX).toUpperCase()}`,
    expectResponse: true,
  });
}

/**
 * Reads the firmware version with the Yubico GET VERSION command.
 *
 * @param transmit - Card transport.
 * @returns The raw response (major, minor, patch).
 * @throws If the card rejects the command (`ApduStatusError`) or the transport fails.
 */
export async function getYubicoVersion(transmit: Transmit): Promise<Buffer> {
  return await sendCommand(transmit, {
    ins: OPENPGP_INS.GET_VERSION,
    params: OPENPGP_PARAMS.GET_VERSION,
    data: Buffer.alloc(0),
    description: 'GET VERSION',
    expectResponse: true,
  });
}

/**
 * Verifies the user PIN (PW1) for signing, applying the card's KDF first.
 * The PIN length (6–127 bytes) is checked on the raw PIN. The derived verifier and the encoded APDU are zeroed
 * after transmit; the caller owns `pin` and must zero it.
 *
 * @param transmit - Card transport.
 * @param pin - The raw user PIN bytes (not modified).
 * @param kdf - KDF configured on the card (from `readCardInfo`).
 * @throws If the PIN is malformed or wrong (the message includes the remaining tries, never the PIN).
 */
export async function verifySigningPin(transmit: Transmit, pin: Buffer, kdf: KdfParameters): Promise<void> {
  const verifier = derivePinVerifier(parseWith(pinBytesSchema, pin, 'PIN'), kdf);
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.VERIFY,
      params: OPENPGP_PARAMS.VERIFY_PW1_SIGN,
      data: verifier,
      description: 'PIN',
      sensitive: true,
    });
  } finally {
    verifier.fill(0);
  }
}

/**
 * Signs a digest with the signature key. The card may wait for a touch before answering.
 *
 * @param transmit - Card transport.
 * @param digest - Digest to sign.
 * @returns The raw 64-byte r‖s signature returned by the card.
 * @throws If the digest is not 32 bytes or the card returns a malformed signature.
 */
export async function computeDigitalSignature(transmit: Transmit, digest: Buffer): Promise<Buffer> {
  const response = await sendCommand(transmit, {
    ins: OPENPGP_INS.PERFORM_SECURITY_OPERATION,
    params: OPENPGP_PARAMS.COMPUTE_DIGITAL_SIGNATURE,
    data: parseWith(digestSchema, digest, 'digest'),
    description: 'Sign',
    expectResponse: true,
  });
  return parseWith(rawSignatureSchema, response, 'signature from card');
}
