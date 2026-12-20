import { HDKey } from '@scure/bip32';
import { faker } from '@faker-js/faker';
import { it, expect, describe } from 'vitest';
import { fakeBytes } from '#src/testing/faker.ts';
import { derivePrivateKey } from '#src/core/crypto/bip32.ts';
import { HARDENED_OFFSET, ETHEREUM_DERIVATION_PATH } from '#src/core/crypto/crypto.constants.ts';

/** BIP-32 test vector 1: its seed, and the private keys of two of its published chains. */
const VECTOR_1_SEED = Buffer.from('000102030405060708090a0b0c0d0e0f', 'hex');
const VECTOR_1_CHAINS: readonly (readonly [string, readonly number[], string])[] = [
  ["m/0'", [HARDENED_OFFSET], 'edb2e14f9ee77d26dd93b4ecede8d16ed408ce149b6cd80b0715a2d911a0afea'],
  [
    "m/0'/1/2'/2/1000000000",
    [HARDENED_OFFSET, 1, HARDENED_OFFSET + 2, 2, 1_000_000_000],
    '471b76e389e528d6de6d816857e012c5455051cad6660850e58372a6c3e6e7c8',
  ],
];

describe('derivePrivateKey', () => {
  it.each(VECTOR_1_CHAINS)('derives the published key of %s from test vector 1', (_name, path, privateKey) => {
    expect(derivePrivateKey(VECTOR_1_SEED, path).toString('hex')).toBe(privateKey);
  });

  it('derives the same Ethereum key as @scure/bip32 for random seeds', () => {
    // A child key wraps around the curve order about half the time, so a few seeds cover both branches of the sum.
    const seeds = faker.helpers.multiple(() => fakeBytes(64), { count: 16 });
    for (const seed of seeds) {
      const expected = HDKey.fromMasterSeed(seed).derive("m/44'/60'/0'/0/0").privateKey ?? new Uint8Array();

      expect(derivePrivateKey(seed, ETHEREUM_DERIVATION_PATH).toString('hex')).toBe(
        Buffer.from(expected).toString('hex'),
      );
    }
  });

  it('leaves the seed untouched', () => {
    const seed = fakeBytes(64);
    const copy = Buffer.from(seed);

    derivePrivateKey(seed, ETHEREUM_DERIVATION_PATH);

    expect(seed).toStrictEqual(copy);
  });

  it('returns a 32-byte buffer of its own, so zeroing it leaves nothing behind', () => {
    const privateKey = derivePrivateKey(fakeBytes(64), ETHEREUM_DERIVATION_PATH);

    expect(privateKey).toHaveLength(32);
    expect(privateKey.buffer.byteLength).toBe(32);
  });
});
