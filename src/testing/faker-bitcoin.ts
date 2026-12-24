// Random Bitcoin test data: amounts, outputs, addresses and fee rates.
import { faker } from '@faker-js/faker';
import { Transaction } from '@scure/btc-signer';
import { RawTx } from '@scure/btc-signer/script.js';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import type { FundedOutput } from '#src/testing/btc-send-run.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { fakeBytes, fakeCompressedPublicKey } from '#src/testing/faker.ts';
import { p2wpkhScript, p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';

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
 * Makes the transaction that funds an output, so the server can prove it: a SegWit one with a random input and a random
 * payment before the output.
 *
 * @param {UnspentOutput} output - The output to fund; its value, index and confirmation are kept.
 * @param {Buffer} publicKey - The key the output pays, by P2WPKH.
 *
 * @returns {FundedOutput} The output under the id of that transaction, and the transaction as raw hex.
 */
export function fundOutput(output: UnspentOutput, publicKey: Buffer): FundedOutput {
  const earlier = Array.from({ length: output.vout }, () => ({
    amount: fakeSats(),
    script: p2wpkhScript(fakeCompressedPublicKey()),
  }));
  const raw = RawTx.encode({
    version: 2,
    segwitFlag: true,
    inputs: [{ txid: fakeBytes(32), index: 0, finalScriptSig: Buffer.alloc(0), sequence: 0xff_ff_ff_ff }],
    outputs: [...earlier, { amount: output.value, script: p2wpkhScript(publicKey) }],
    witnesses: [[fakeBytes(71), fakeCompressedPublicKey()]],
    lockTime: 0,
  });
  const rawTransaction = Buffer.from(raw).toString('hex');
  return { output: { ...output, txid: Transaction.fromRaw(raw).id }, rawTransaction };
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
