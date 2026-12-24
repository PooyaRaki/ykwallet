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
 * Makes the transaction that funds outputs: a SegWit one with a random input, and a
 * random payment at every earlier index that none of them has.
 *
 * @param {readonly UnspentOutput[]} outputs - The outputs to fund, each with its own index.
 * @param {Buffer} publicKey - The key the outputs pay, by P2WPKH.
 *
 * @returns {{ txid: string; rawTransaction: string }} Its id, and the transaction as raw hex.
 */
function fundingTransaction(
  outputs: readonly UnspentOutput[],
  publicKey: Buffer,
): { txid: string; rawTransaction: string } {
  const length = Math.max(...outputs.map((output) => output.vout)) + 1;
  const made = Array.from({ length }, (_, index) => {
    const own = outputs.find((output) => output.vout === index);
    return own === undefined
      ? { amount: fakeSats(), script: p2wpkhScript(fakeCompressedPublicKey()) }
      : { amount: own.value, script: p2wpkhScript(publicKey) };
  });
  const raw = RawTx.encode({
    version: 2,
    segwitFlag: true,
    inputs: [{ txid: fakeBytes(32), index: 0, finalScriptSig: Buffer.alloc(0), sequence: 0xff_ff_ff_ff }],
    outputs: made,
    witnesses: [[fakeBytes(71), fakeCompressedPublicKey()]],
    lockTime: 0,
  });
  return { txid: Transaction.fromRaw(raw).id, rawTransaction: Buffer.from(raw).toString('hex') };
}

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
 * Makes the transaction that funds one output, so the server can prove it.
 *
 * @param {UnspentOutput} output - The output to fund; its value, index and confirmation are kept.
 * @param {Buffer} publicKey - The key the output pays, by P2WPKH.
 *
 * @returns {FundedOutput} The output under the id of that transaction, and the transaction as raw hex.
 */
export function fundOutput(output: UnspentOutput, publicKey: Buffer): FundedOutput {
  const { txid, rawTransaction } = fundingTransaction([output], publicKey);
  return { output: { ...output, txid }, rawTransaction };
}

/**
 * Makes one transaction that funds several outputs.
 *
 * @param {readonly UnspentOutput[]} outputs - The outputs to fund, each with its own index.
 * @param {Buffer} publicKey - The key the outputs pay, by P2WPKH.
 *
 * @returns {FundedOutput[]} The outputs under the id of that transaction, each with the transaction as raw hex.
 */
export function fundTogether(outputs: readonly UnspentOutput[], publicKey: Buffer): FundedOutput[] {
  const { txid, rawTransaction } = fundingTransaction(outputs, publicKey);
  return outputs.map((output) => ({ output: { ...output, txid }, rawTransaction }));
}

/**
 * Rewrites a transaction in the format from before SegWit, as older wallets send it. Its id stays the same.
 *
 * @param {string} rawTransaction - The transaction as raw hex.
 *
 * @returns {string} The transaction as raw hex, without the SegWit marker and witnesses.
 */
export function legacyTransaction(rawTransaction: string): string {
  const { version, inputs, outputs, lockTime } = RawTx.decode(Buffer.from(rawTransaction, 'hex'));
  return Buffer.from(RawTx.encode({ version, segwitFlag: false, inputs, outputs, lockTime })).toString('hex');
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
