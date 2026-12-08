import type { Hex } from 'viem';
import { hexToBuffer } from '#src/shared/encoding/hex.ts';
import type { CardSigningRequest } from '#src/core/card/card.types.ts';
import { parseRawSignature, toRecoverableSignature } from '#src/core/crypto/signature.ts';
import { verifySigningPin, computeDigitalSignature } from '#src/core/openpgp/openpgp-commands.ts';

/**
 * Signs a 32-byte hash in an open card session whose identity has been checked: reads the PIN, verifies it (KDF
 * applied if enabled) and zeroes it, then runs PSO:CDS, normalises to low-s and checks that the signature recovers to
 * the chosen signer.
 *
 * @param {CardSigningRequest} request - The card transport, hash, signer, KDF, PIN reader and touch notice.
 *
 * @returns {Promise<Hex>} A 65-byte signature (r‖s‖v, v = 27/28) that recovers to `signer`.
 * @throws {Error} If the PIN is wrong or malformed, a card command fails, or the signature does not recover to `signer`.
 */
export async function signWithCard(request: CardSigningRequest): Promise<Hex> {
  const { transmit, hash, signer, kdf, readPin, onAwaitingTouch } = request;

  const pin = await readPin();
  try {
    await verifySigningPin(transmit, pin, kdf);
  } finally {
    pin.fill(0);
  }
  onAwaitingTouch();
  const rawSignature = await computeDigitalSignature(transmit, hexToBuffer(hash));

  return await toRecoverableSignature(hash, parseRawSignature(rawSignature), signer);
}
