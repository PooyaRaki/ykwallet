// Random Bitcoin test data: amounts, outputs, addresses and fee rates.
import { faker } from '@faker-js/faker';
import { fakeCompressedPublicKey } from '#src/testing/faker.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';

/**
 * A random amount in satoshis.
 *
 * @param {bigint} [min] - The smallest amount; the dust limit (294) by default.
 * @param {bigint} [max] - The largest amount; 1 BTC by default.
 *
 * @returns {bigint} Satoshis in `[min, max]`.
 */
export function fakeSats(min?: bigint, max?: bigint): bigint {
  return faker.number.bigInt({ min: min ?? 294n, max: max ?? 100_000_000n });
}

/**
 * A random transaction id, as block explorers show it.
 *
 * @returns {string} 64 lower-case hex digits.
 */
export function fakeTxid(): string {
  return faker.string.hexadecimal({ length: 64, casing: 'lower', prefix: '' });
}

/**
 * A random confirmed output the wallet can spend.
 *
 * @param {Partial<UnspentOutput>} [overrides] - Fields to replace.
 *
 * @returns {UnspentOutput} An output of 0.0001 to 0.1 BTC.
 */
export function fakeUnspentOutput(overrides: Partial<UnspentOutput> = {}): UnspentOutput {
  return {
    txid: fakeTxid(),
    vout: faker.number.int({ min: 0, max: 20 }),
    value: fakeSats(10_000n, 10_000_000n),
    confirmed: true,
    ...overrides,
  };
}

/**
 * A random native SegWit (P2WPKH) address.
 *
 * @param {BitcoinNetwork} network - `bc1q…` on mainnet, `tb1q…` on signet.
 *
 * @returns {string} The address of a random key.
 */
export function fakeP2wpkhAddress(network: BitcoinNetwork): string {
  return p2wpkhAddress(fakeCompressedPublicKey(), network);
}

/**
 * A random fee rate.
 *
 * @returns {number} 1 to 50 sat/vB, a whole number.
 */
export function fakeFeeRate(): number {
  return faker.number.int({ min: 1, max: 50 });
}
