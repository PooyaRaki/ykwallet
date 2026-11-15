import type { Hex } from 'viem';
import { hexToBuffer } from '#src/shared/encoding/hex.ts';
import { parseRawSignature } from '#src/protocol/signature/ecdsa.ts';
import { toRecoverableSignature } from '#src/protocol/signature/recovery.ts';
import type { SignSafeTxHashRequest } from '#src/features/sign/safe/safe.types.ts';
import { verifySigningPin, computeDigitalSignature } from '#src/protocol/openpgp/openpgp-commands.ts';

/**
 * Signs a Safe safeTxHash in an open card session whose identity and policy have been checked: reads the PIN,
 * verifies it (KDF applied if enabled) and zeroes it, then runs PSO:CDS, normalises to low-s and checks that the
 * signature recovers to the chosen signer.
 *
 * @param {SignSafeTxHashRequest} request - The card transport, hash, signer, KDF, PIN reader and touch observer.
 *
 * @returns {Promise<Hex>} A 65-byte signature (r‖s‖v, v = 27/28) that Safe accepts for that owner.
 * @throws {Error} If the PIN is wrong or malformed, a card command fails, or the signature does not recover to `signer`.
 */
export async function signSafeTxHash(request: SignSafeTxHashRequest): Promise<Hex> {
  const { transmit, hash, signer, kdf, readPin, observer } = request;

  const pin = await readPin();
  try {
    await verifySigningPin(transmit, pin, kdf);
  } finally {
    pin.fill(0);
  }
  observer.onAwaitingTouch();
  const rawSignature = await computeDigitalSignature(transmit, hexToBuffer(hash));

  return await toRecoverableSignature(hash, parseRawSignature(rawSignature), signer);
}
