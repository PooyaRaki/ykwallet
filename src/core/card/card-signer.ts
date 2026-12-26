import type { Hex } from 'viem';
import { hexToBuffer } from '#src/shared/encoding/hex.ts';
import type { CardSigningRequest } from '#src/core/card/card.types.ts';
import { computeDigitalSignature } from '#src/core/openpgp/openpgp-commands.ts';
import { parseRawSignature, toRecoverableSignature } from '#src/core/crypto/signature.ts';

/**
 * Signs a 32-byte hash in a checked card session whose user PIN is verified in mode 81: announces the touch, runs
 * PSO:CDS, normalises to low-s and checks that the signature recovers to the chosen signer.
 *
 * @param {CardSigningRequest} request - The card transport, hash, signer and touch notice.
 *
 * @returns {Promise<Hex>} A 65-byte signature (r‖s‖v, v = 27/28) that recovers to `signer`.
 * @throws {Error} If the card command fails (the PIN is not verified, say), or the signature does not recover to `signer`.
 */
export async function signWithCard(request: CardSigningRequest): Promise<Hex> {
  const { transmit, hash, signer, onAwaitingTouch } = request;

  onAwaitingTouch();
  const rawSignature = await computeDigitalSignature(transmit, hexToBuffer(hash));

  return await toRecoverableSignature(hash, parseRawSignature(rawSignature), signer);
}
