import { MAX_KDF_ITERATION_OCTETS, S2K_BLOCK_BYTES, HASHES } from '#src/openpgp/card.constants.ts';
import type { KdfParameters } from '#src/types/card.types.ts';

/**
 * Builds a block of whole repetitions of `unit`, about `S2K_BLOCK_BYTES` long (at least one repetition).
 *
 * @param {Buffer} unit - The `salt ‖ PIN` bytes to repeat.
 *
 * @returns {Buffer} The block; the caller must zero it. Any prefix of it is a prefix of `unit` repeated.
 */
function repeatToBlock(unit: Buffer): Buffer {
  const repetitions = Math.max(1, Math.floor(S2K_BLOCK_BYTES / unit.length));
  return Buffer.alloc(unit.length * repetitions, unit);
}

/**
 * OpenPGP iterated and salted S2K (RFC 4880 §3.7.1.3): hashes `salt ‖ pin` repeated and truncated to
 * `max(count, salt.length + pin.length)` octets. Every intermediate buffer is zeroed before returning.
 *
 * @param {Buffer} pin - Raw PIN bytes (not modified).
 * @param {Extract<KdfParameters, { kind: 'iterated-salted-s2k' }>} kdf - The card's S2K parameters.
 *
 * @returns {Buffer} The digest; the caller must zero it.
 * @throws {Error} If the iteration count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
function iteratedSaltedS2k(pin: Buffer, kdf: Extract<KdfParameters, { kind: 'iterated-salted-s2k' }>): Buffer {
  assertKdfWithinCap(kdf);
  const unit = Buffer.concat([kdf.pw1Salt, pin]);
  const block = repeatToBlock(unit);
  const hash = HASHES[kdf.hashAlgorithm].create();
  try {
    let remaining = Math.max(kdf.iterationCount, unit.length);
    while (remaining >= block.length) {
      hash.update(block);
      remaining -= block.length;
    }
    hash.update(block.subarray(0, remaining));
    const digest = hash.digest();
    const verifier = Buffer.from(digest);
    digest.fill(0);
    return verifier;
  } finally {
    unit.fill(0);
    block.fill(0);
    hash.destroy();
  }
}

/**
 * Refuses a KDF whose iteration count would make the S2K hash an unreasonable amount of data. Called when the KDF-DO
 * is parsed, and again right before hashing, so no caller can make the S2K hash an unbounded amount of data.
 *
 * @param {KdfParameters} kdf - The KDF parameters to check.
 *
 * @throws {Error} "KDF iteration count too large" if the count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
export function assertKdfWithinCap(kdf: KdfParameters): void {
  if (kdf.kind === 'iterated-salted-s2k' && kdf.iterationCount > MAX_KDF_ITERATION_OCTETS) {
    throw new Error(`KDF iteration count too large (${kdf.iterationCount} > ${MAX_KDF_ITERATION_OCTETS} octets)`);
  }
}

/**
 * Derives what VERIFY must send for PW1: the PIN itself without KDF, or its S2K digest with KDF.
 *
 * @param {Buffer} pin - Raw PIN bytes (not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @returns {Buffer} A new buffer the caller must zero after use.
 * @throws {Error} If the KDF iteration count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
export function derivePinVerifier(pin: Buffer, kdf: KdfParameters): Buffer {
  return kdf.kind === 'none' ? Buffer.from(pin) : iteratedSaltedS2k(pin, kdf);
}
