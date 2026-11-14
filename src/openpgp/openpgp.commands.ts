import { extractEcPoint } from './public-key.ts';
import { parseWith } from '../utils/validation.ts';
import type { Transmit } from '../types/apdu.types.ts';
import { sendCommand } from '../apdu/apdu.transport.ts';
import { rawSignatureSchema } from '../signature/signature.schemas.ts';
import { pinSchema, digestSchema, ecPointSchema } from './openpgp.schemas.ts';
import { OPENPGP_AID, OPENPGP_INS, OPENPGP_PARAMS, SIGNATURE_KEY_CRT } from './openpgp.constants.ts';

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
 * Verifies the user PIN (PW1) for signing.
 *
 * @param transmit - Card transport.
 * @param pin - The user PIN.
 * @throws If the PIN is malformed or wrong (the message includes the remaining tries).
 */
export async function verifySigningPin(transmit: Transmit, pin: string): Promise<void> {
  await sendCommand(transmit, {
    ins: OPENPGP_INS.VERIFY,
    params: OPENPGP_PARAMS.VERIFY_PW1_SIGN,
    data: Buffer.from(parseWith(pinSchema, pin, 'PIN'), 'utf8'),
    description: 'PIN',
  });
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
