import { expect, describe, test as it } from 'vitest';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { planSpend } from '#src/modules/btc/tx/spend-plan.ts';
import type { SpendPlan } from '#src/modules/btc/tx/tx.types.ts';
import { p2wpkhScript } from '#src/core/crypto/bitcoin-address.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { fakeBytes, fakeCompressedPublicKey } from '#src/testing/faker.ts';
import { TX_VERSION, RBF_SEQUENCE } from '#src/modules/btc/tx/tx.constants.ts';
import { fakeSats, fakeFeeRate, fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';
import { inputDigests, buildTransaction, finalizeTransaction } from '#src/modules/btc/tx/transaction.ts';

/**
 * A random key pair, as the card holds it.
 *
 * @returns {{ privateKey: Uint8Array; publicKey: Buffer }} The private key and its compressed public key.
 */
function fakeKeyPair(): { privateKey: Uint8Array; publicKey: Buffer } {
  const privateKey = secp256k1.utils.randomSecretKey(fakeBytes(48));
  return { privateKey, publicKey: Buffer.from(secp256k1.getPublicKey(privateKey, true)) };
}

/**
 * A payment from a key's own outputs to a random recipient, with change.
 *
 * @param {Buffer} publicKey - The wallet's key.
 *
 * @returns {{ plan: SpendPlan; recipientScript: Uint8Array }} The plan and where it pays.
 */
function fakePayment(publicKey: Buffer): { plan: SpendPlan; recipientScript: Uint8Array } {
  const recipientScript = p2wpkhScript(fakeCompressedPublicKey());
  const outputs = [fakeUnspentOutput(), fakeUnspentOutput(), fakeUnspentOutput()];
  const amount = outputs.reduce((sum, output) => sum + output.value, 0n) / 2n;
  const changeScript = p2wpkhScript(publicKey);
  const plan = planSpend({ outputs, amount, feeRate: fakeFeeRate(), recipientScript, changeScript });
  return { plan, recipientScript };
}

/**
 * Signs digests the way the card does: plain ECDSA over the digest, low-S, as 64 bytes `r‖s`.
 *
 * @param {readonly Buffer[]} digests - The digests to sign.
 * @param {Uint8Array} privateKey - The key.
 *
 * @returns {Buffer[]} One compact signature per digest.
 */
function signAll(digests: readonly Buffer[], privateKey: Uint8Array): Buffer[] {
  return digests.map((digest) => Buffer.from(secp256k1.sign(digest, privateKey, { prehash: false })));
}

describe('buildTransaction', () => {
  it('signals RBF on every input, in a version 2 transaction', () => {
    const { publicKey } = fakeKeyPair();
    const { plan, recipientScript } = fakePayment(publicKey);
    const tx = buildTransaction(plan, recipientScript, publicKey);
    expect(tx.version).toBe(TX_VERSION);
    expect(tx.inputsLength).toBe(plan.inputs.length);
    for (let index = 0; index < tx.inputsLength; index += 1) {
      expect(tx.getInput(index).sequence).toBe(RBF_SEQUENCE);
    }
  });

  it('pays the recipient, then the change back to the wallet', () => {
    const { publicKey } = fakeKeyPair();
    const { plan, recipientScript } = fakePayment(publicKey);
    const tx = buildTransaction(plan, recipientScript, publicKey);
    expect(tx.getOutput(0)).toMatchObject({ script: recipientScript, amount: plan.recipientValue });
    expect(tx.getOutput(1)).toMatchObject({ script: p2wpkhScript(publicKey), amount: plan.changeValue });
  });
});

/**
 * A plan whose first input claims more satoshis than it holds, as a lying server would report it.
 *
 * @param {SpendPlan} plan - The true plan.
 * @param {bigint} extra - Satoshis added to the first input's value.
 *
 * @returns {SpendPlan} The plan with the first input's value raised.
 */
function withFirstInputRaised(plan: SpendPlan, extra: bigint): SpendPlan {
  const inputs = plan.inputs.map((input, index) => (index === 0 ? { ...input, value: input.value + extra } : input));
  return { ...plan, inputs };
}

describe('inputDigests', () => {
  it('commits each input to its amount, so a server lying about one gets a signature the network refuses', () => {
    const { privateKey, publicKey } = fakeKeyPair();
    const { plan, recipientScript } = fakePayment(publicKey);
    const lied = withFirstInputRaised(plan, fakeSats(1n, 1000n));
    const truth = inputDigests(buildTransaction(plan, recipientScript, publicKey), plan, publicKey);
    const shown = inputDigests(buildTransaction(lied, recipientScript, publicKey), lied, publicKey);
    expect(shown[0]).not.toStrictEqual(truth[0]);
    expect(shown.slice(1)).toStrictEqual(truth.slice(1));
    const [signature = Buffer.alloc(0)] = signAll(shown.slice(0, 1), privateKey);
    expect(secp256k1.verify(signature, truth[0] ?? Buffer.alloc(0), publicKey, { prehash: false })).toBe(false);
  });
});

describe('finalizeTransaction', () => {
  it("matches btc-signer's own signing", () => {
    const { privateKey, publicKey } = fakeKeyPair();
    const { plan, recipientScript } = fakePayment(publicKey);
    const tx = buildTransaction(plan, recipientScript, publicKey);
    const signatures = signAll(inputDigests(tx, plan, publicKey), privateKey);
    const signed = finalizeTransaction(tx, plan, publicKey, signatures);
    const reference = buildTransaction(plan, recipientScript, publicKey);
    reference.sign(privateKey);
    reference.finalize();
    expect(signed).toStrictEqual({ hex: reference.hex, txid: reference.id, fee: plan.fee, vsize: reference.vsize });
    expect(signed.vsize).toBeLessThanOrEqual(plan.vsize);
  });

  it('refuses signatures from another key', () => {
    const { publicKey } = fakeKeyPair();
    const other = fakeKeyPair();
    const { plan, recipientScript } = fakePayment(publicKey);
    const tx = buildTransaction(plan, recipientScript, publicKey);
    const signatures = signAll(inputDigests(tx, plan, publicKey), other.privateKey);
    expect(() => finalizeTransaction(tx, plan, publicKey, signatures)).toThrow(BTC_TX_MESSAGES.signatureMismatch);
  });

  it('refuses a missing signature', () => {
    const { privateKey, publicKey } = fakeKeyPair();
    const { plan, recipientScript } = fakePayment(publicKey);
    const tx = buildTransaction(plan, recipientScript, publicKey);
    const signatures = signAll(inputDigests(tx, plan, publicKey), privateKey).slice(1);
    expect(() => finalizeTransaction(tx, plan, publicKey, signatures)).toThrow(BTC_TX_MESSAGES.signatureMismatch);
  });

  it('refuses when the fee differs from the plan', () => {
    const { privateKey, publicKey } = fakeKeyPair();
    const { plan, recipientScript } = fakePayment(publicKey);
    const tx = buildTransaction(plan, recipientScript, publicKey);
    const signatures = signAll(inputDigests(tx, plan, publicKey), privateKey);
    const tampered = { ...plan, fee: plan.fee + 1n };
    expect(() => finalizeTransaction(tx, tampered, publicKey, signatures)).toThrow(BTC_TX_MESSAGES.feeMismatch);
  });
});
