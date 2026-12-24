import { expect, describe, test as it } from 'vitest';
import { p2wpkhScript } from '#src/core/crypto/bitcoin-address.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import type { FundedOutput } from '#src/testing/btc-send-run.types.ts';
import { fakeWord, fakeCompressedPublicKey } from '#src/testing/faker.ts';
import { assertFundingOutput } from '#src/modules/btc/tx/funding-output.ts';
import { fundOutput, fakeUnspentOutput, legacyTransaction } from '#src/testing/faker-bitcoin.ts';

/**
 * An output of a random key, the transaction that made it, and the key's script.
 *
 * @returns {FundedOutput & { script: Uint8Array }} The output, its transaction and its script.
 */
function fundedByRandomKey(): FundedOutput & { script: Uint8Array } {
  const publicKey = fakeCompressedPublicKey();
  return { ...fundOutput(fakeUnspentOutput(), publicKey), script: p2wpkhScript(publicKey) };
}

describe('assertFundingOutput', () => {
  it('accepts an output its transaction made', () => {
    const { output, rawTransaction, script } = fundedByRandomKey();
    expect(() => assertFundingOutput(rawTransaction, output, script)).not.toThrow();
  });

  it('accepts one made by a transaction from before SegWit', () => {
    const { output, rawTransaction, script } = fundedByRandomKey();
    const legacy = legacyTransaction(rawTransaction);
    expect(legacy).not.toBe(rawTransaction);
    expect(() => assertFundingOutput(legacy, output, script)).not.toThrow();
  });

  it.each([1n, -1n])('refuses a value %d satoshi off', (difference) => {
    const { output, rawTransaction, script } = fundedByRandomKey();
    const listed = { ...output, value: output.value + difference };
    const message = BTC_TX_MESSAGES.outputMismatch(`${output.txid}:${output.vout}`);
    expect(() => assertFundingOutput(rawTransaction, listed, script)).toThrow(message);
  });

  it('refuses an index the transaction does not have', () => {
    const { output, rawTransaction, script } = fundedByRandomKey();
    const listed = { ...output, vout: output.vout + 1 };
    expect(() => assertFundingOutput(rawTransaction, listed, script)).toThrow('does not match');
  });

  it('refuses an output that pays another key', () => {
    const { output, rawTransaction } = fundedByRandomKey();
    const script = p2wpkhScript(fakeCompressedPublicKey());
    expect(() => assertFundingOutput(rawTransaction, output, script)).toThrow('does not match');
  });

  it('refuses a transaction with another id, though it pays the same', () => {
    const publicKey = fakeCompressedPublicKey();
    const { output } = fundOutput(fakeUnspentOutput(), publicKey);
    const { rawTransaction } = fundOutput(output, publicKey);
    expect(() => assertFundingOutput(rawTransaction, output, p2wpkhScript(publicKey))).toThrow('does not match');
  });

  it.each(['', fakeWord()])('refuses %j, which is no transaction', (rawTransaction) => {
    const { output, script } = fundedByRandomKey();
    expect(() => assertFundingOutput(rawTransaction, output, script)).toThrow('does not match');
  });
});
