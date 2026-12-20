import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { parseRawSignature } from '#src/core/crypto/signature.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import type { AuthenticationSigningRequest } from '#src/core/card/card.types.ts';
import { verifyUserPin, internalAuthenticate } from '#src/core/openpgp/openpgp-commands.ts';

/**
 * Normalises a raw `r ‖ s` signature to low-S, as Bitcoin's standardness rules require.
 *
 * @param {Buffer} rawSignature - The 64-byte `r ‖ s` signature from the card.
 *
 * @returns {Buffer} A new 64-byte `r ‖ s` with `s` in the lower half of the curve order.
 */
function normalizeSignature(rawSignature: Buffer): Buffer {
  const { r, s } = parseRawSignature(rawSignature);
  return Buffer.from(`${r}${s}`, 'hex');
}

/**
 * Reads the user PIN, verifies it in mode 82 (KDF applied if enabled) and zeroes it on every path.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {() => Promise<Buffer>} readPin - Reads the PIN; the buffer it returns is zeroed here.
 * @param {KdfParameters} kdf - KDF configured on the card.
 *
 * @throws {Error} If the PIN is wrong or malformed.
 */
async function verifyPinOnce(transmit: Transmit, readPin: () => Promise<Buffer>, kdf: KdfParameters): Promise<void> {
  const pin = await readPin();
  try {
    await verifyUserPin(transmit, pin, kdf);
  } finally {
    pin.fill(0);
  }
}

/**
 * Has the card sign one digest with the authentication key, normalised to low-S and checked against the slot's key.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} digest - The 32-byte digest.
 * @param {Buffer} publicKey - The authentication key's public key (33 or 65 bytes).
 *
 * @returns {Promise<Buffer>} The 64-byte compact low-S signature.
 * @throws {Error} If the card command fails or the signature does not verify against `publicKey`.
 */
async function signDigest(transmit: Transmit, digest: Buffer, publicKey: Buffer): Promise<Buffer> {
  const signature = normalizeSignature(await internalAuthenticate(transmit, digest));
  if (!secp256k1.verify(signature, digest, publicKey, { prehash: false })) {
    throw new Error(CARD_MESSAGES.bitcoinSignatureMismatch);
  }
  return signature;
}

/**
 * Signs digests with the authentication key in an open card session whose identity has been checked: reads the PIN
 * once, verifies it in mode 82 (KDF applied if enabled) and zeroes it, then for each digest announces the touch, runs
 * INTERNAL AUTHENTICATE, normalises to low-S and checks the signature against the slot's public key. It stops at the
 * first signature that does not verify.
 *
 * @param {AuthenticationSigningRequest} request - The card transport, digests, public key, KDF, PIN reader and touch
 * notice.
 *
 * @returns {Promise<Buffer[]>} One 64-byte compact low-S signature per digest, in digest order.
 * @throws {Error} If the PIN is wrong or malformed, a card command fails, or a signature does not verify.
 */
export async function signWithAuthenticationKey(request: AuthenticationSigningRequest): Promise<Buffer[]> {
  const { transmit, digests, publicKey, kdf, readPin, onAwaitingTouch } = request;

  await verifyPinOnce(transmit, readPin, kdf);
  const signatures: Buffer[] = [];
  for (const [index, digest] of digests.entries()) {
    onAwaitingTouch(index + 1, digests.length);
    // One at a time, in order: each waits for its own touch, and a bad signature stops the rest.
    signatures.push(await signDigest(transmit, digest, publicKey));
  }
  return signatures;
}
