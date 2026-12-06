import { it, expect, describe } from 'vitest';
import { asError } from '#src/testing/as-error.ts';
import { fakeBytes, fakeScalar } from '#src/testing/faker.ts';
import { derivePrivateKey } from '#src/features/setup/bip32.ts';
import type { HmacSha512 } from '#src/features/setup/setup.types.ts';
import { allZeroed, withAllocations } from '#src/testing/prompt-run.ts';
import { DERIVATION_PATH } from '#src/features/setup/bip32.constants.ts';
import { SECP256K1_N } from '#src/protocol/signature/signature.constants.ts';

const INVALID_KEY = 'The derived key is not a valid secp256k1 key; run setup again';

/**
 * Writes a number as a 32-byte big-endian buffer.
 *
 * @param {bigint} value - A number in [0, 2^256 - 1].
 *
 * @returns {Buffer} Its 32 bytes.
 */
function bytes32(value: bigint): Buffer {
  return Buffer.from(value.toString(16).padStart(64, '0'), 'hex');
}

/**
 * An HMAC-SHA512 stand-in that answers with the given digests, one per call, so a test can make derivation land on
 * an invalid key, which real HMAC outputs do with a probability below 2^-127.
 *
 * @param {readonly Buffer[]} digests - The 64-byte digests to return, in call order.
 *
 * @returns {HmacSha512} The scripted HMAC.
 */
function scriptedHmac(digests: readonly Buffer[]): HmacSha512 {
  let call = 0;
  return (): Buffer => {
    const digest = digests[call];
    call += 1;
    if (digest === undefined) {
      throw new TypeError('The scripted HMAC ran out of digests');
    }
    return digest;
  };
}

/**
 * Runs a derivation that must fail.
 *
 * @param {readonly Buffer[]} digests - The HMAC outputs the derivation gets, in order.
 *
 * @returns {Error} Why it failed, or an error saying it did not.
 */
function derivationError(digests: readonly Buffer[]): Error {
  try {
    derivePrivateKey(fakeBytes(64), DERIVATION_PATH, scriptedHmac(digests));
  } catch (error) {
    return asError(error);
  }
  return new Error('did not throw');
}

/**
 * Runs a derivation that must fail, recording every buffer it allocated.
 *
 * @param {readonly Buffer[]} digests - The HMAC outputs the derivation gets, in order.
 *
 * @returns {Promise<{ error: Error; buffers: Buffer[] }>} Why it failed, and the buffers it allocated.
 */
async function failedDerivation(digests: readonly Buffer[]): Promise<{ error: Error; buffers: Buffer[] }> {
  const { value, buffers } = await withAllocations(() => Promise.resolve(derivationError(digests)));
  return { error: value, buffers };
}

describe('derivePrivateKey on an invalid key', () => {
  it('refuses a master key that is not below n, and zeroes every buffer it made and the digest', async () => {
    const digest = Buffer.concat([bytes32(SECP256K1_N), fakeBytes(32)]);

    const { error, buffers } = await failedDerivation([digest]);

    expect(error.message).toBe(INVALID_KEY);
    expect(allZeroed(buffers)).toBe(true);
    expect(digest.every((byte) => byte === 0)).toBe(true);
  });

  it('refuses a child whose HMAC tweak is not below n, and zeroes every buffer it made', async () => {
    const master = Buffer.concat([fakeScalar(), fakeBytes(32)]);
    const tweak = Buffer.concat([bytes32(SECP256K1_N + 1n), fakeBytes(32)]);

    const { error, buffers } = await failedDerivation([master, tweak]);

    expect(error.message).toBe(INVALID_KEY);
    expect(allZeroed(buffers)).toBe(true);
  });

  it('refuses a child key that sums to zero, and zeroes every buffer it made', async () => {
    const masterKey = fakeScalar();
    const master = Buffer.concat([masterKey, fakeBytes(32)]);
    const tweak = Buffer.concat([bytes32(SECP256K1_N - BigInt(`0x${masterKey.toString('hex')}`)), fakeBytes(32)]);

    const { error, buffers } = await failedDerivation([master, tweak]);

    expect(error.message).toBe(INVALID_KEY);
    expect(allZeroed(buffers)).toBe(true);
  });
});
