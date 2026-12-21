import type { Hex } from 'viem';
import { hexToBuffer } from '#src/shared/encoding/hex.ts';
import { verifyTypedPin } from '#src/core/card/pin-verification.ts';
import type { CardSigningRequest } from '#src/core/card/card.types.ts';
import { parseRawSignature, toRecoverableSignature } from '#src/core/crypto/signature.ts';
import { verifySigningPin, computeDigitalSignature } from '#src/core/openpgp/openpgp-commands.ts';

/**
 * Signs a 32-byte hash in an open card session whose identity has been checked: reads the PIN, verifies it (KDF
 * applied if enabled; a wrong PIN is asked again while tries are left) and zeroes it, then runs PSO:CDS, normalises to
 * low-s and checks that the signature recovers to the chosen signer.
 *
 * @param {CardSigningRequest} request - The card transport, hash, signer, KDF, PIN entry and touch notice.
 *
 * @returns {Promise<Hex>} A 65-byte signature (r‖s‖v, v = 27/28) that recovers to `signer`.
 * @throws {Error} If the PIN is blocked or malformed, a card command fails, or the signature does not recover to
 * `signer`.
 */
export async function signWithCard(request: CardSigningRequest): Promise<Hex> {
  const { transmit, hash, signer, kdf, pinEntry, onAwaitingTouch } = request;

  await verifyTypedPin(transmit, pinEntry, (pin) => verifySigningPin(transmit, pin, kdf));
  onAwaitingTouch();
  const rawSignature = await computeDigitalSignature(transmit, hexToBuffer(hash));

  return await toRecoverableSignature(hash, parseRawSignature(rawSignature), signer);
}
