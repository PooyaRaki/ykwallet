import { sha256, sha512 } from '@noble/hashes/sha2';
import { MAX_KDF_ITERATION_OCTETS, S2K_BLOCK_BYTES } from './card.constants.ts';
import type { KdfParameters } from '../types/card.types.ts';

/** Hash constructors for the supported KDF hash algorithms. */
const HASHES = { sha256, sha512 } as const;

/**
 * Builds a block of whole repetitions of `unit`, about `S2K_BLOCK_BYTES` long (at least one repetition).
 *
 * @param unit - The bytes to repeat.
 * @returns The block. Any prefix of it is a prefix of `unit` repeated.
 */
function repeatToBlock(unit: Buffer): Buffer {
  const repetitions = Math.max(1, Math.floor(S2K_BLOCK_BYTES / unit.length));
  return Buffer.alloc(unit.length * repetitions, unit);
}

/**
 * OpenPGP iterated and salted S2K (RFC 4880 §3.7.1.3): hashes `salt ‖ pin` repeated and truncated to
 * `max(count, salt.length + pin.length)` octets. Every intermediate buffer is zeroed before returning.
 *
 * @param pin - Raw PIN bytes.
 * @param kdf - Iterated-salted S2K parameters.
 * @returns The digest.
 * @throws "KDF iteration count too large" above `MAX_KDF_ITERATION_OCTETS` (also checked when the KDF-DO is parsed;
 * repeated here so no caller can make it hash an unbounded amount of data).
 */
function iteratedSaltedS2k(pin: Buffer, kdf: Extract<KdfParameters, { kind: 'iterated-salted-s2k' }>): Buffer {
  if (kdf.iterationCount > MAX_KDF_ITERATION_OCTETS) {
    throw new Error(`KDF iteration count too large (${kdf.iterationCount} > ${MAX_KDF_ITERATION_OCTETS} octets)`);
  }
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
 * Derives what VERIFY must send for PW1: the PIN itself without KDF, or its S2K digest with KDF.
 *
 * @param pin - Raw PIN bytes (not modified).
 * @param kdf - KDF configured on the card.
 * @returns A new buffer the caller must zero after use.
 * @throws If the KDF iteration count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
export function derivePinVerifier(pin: Buffer, kdf: KdfParameters): Buffer {
  return kdf.kind === 'none' ? Buffer.from(pin) : iteratedSaltedS2k(pin, kdf);
}
