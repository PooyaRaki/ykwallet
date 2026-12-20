import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { planSpend } from '#src/modules/btc/tx/spend-plan.ts';
import { fakeCompressedPublicKey } from '#src/testing/faker.ts';
import { p2wpkhScript } from '#src/core/crypto/bitcoin-address.ts';
import type { SpendRequest } from '#src/modules/btc/tx/tx.types.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { p2ms, p2pk, p2sh, p2tr, p2pkh, p2wsh, p2wpkh } from '@scure/btc-signer';
import { fakeSats, fakeFeeRate, fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';

/** Virtual size of a P2WPKH payment with one input, a P2WPKH recipient and change: ceil(10.5 + 68 + 2 × 31). */
const ONE_INPUT_WITH_CHANGE = 141;

/** Virtual size of a P2WPKH payment with one input and a P2WPKH recipient only: ceil(10.5 + 68 + 31). */
const ONE_INPUT_NO_CHANGE = 110;

/** Virtual size of a P2WPKH payment with two inputs and a P2WPKH recipient only: ceil(10.5 + 2 × 68 + 31). */
const TWO_INPUTS_NO_CHANGE = 178;

/**
 * A payment request to a random P2WPKH recipient, change to a random P2WPKH address.
 *
 * @param {Partial<SpendRequest>} overrides - The outputs, the amount and the fee rate.
 *
 * @returns {SpendRequest} The request.
 */
function request(overrides: Partial<SpendRequest>): SpendRequest {
  return {
    outputs: [],
    amount: fakeSats(),
    feeRate: fakeFeeRate(),
    recipientScript: p2wpkhScript(fakeCompressedPublicKey()),
    changeScript: p2wpkhScript(fakeCompressedPublicKey()),
    ...overrides,
  };
}

/**
 * The fee of a size at a rate, rounded up as the planner does.
 *
 * @param {number} vsize - Virtual bytes.
 * @param {number} feeRate - Satoshis per virtual byte.
 *
 * @returns {bigint} Satoshis.
 */
function feeOf(vsize: number, feeRate: number): bigint {
  return BigInt(Math.ceil(vsize * feeRate));
}

describe('planSpend input choice', () => {
  it('picks the largest confirmed outputs first', () => {
    const amount = fakeSats(10_000n, 100_000n);
    const small = fakeUnspentOutput({ value: fakeSats(300n, 1000n) });
    const large = fakeUnspentOutput({ value: fakeSats(10_000_000n, 20_000_000n) });
    const medium = fakeUnspentOutput({ value: fakeSats(2_000_000n, 3_000_000n) });
    const plan = planSpend(request({ outputs: [small, large, medium], amount }));
    expect(plan.inputs).toStrictEqual([large]);
  });

  it('spends outputs of equal value together when one is not enough', () => {
    const value = fakeSats(100_000n, 1_000_000n);
    const outputs = [fakeUnspentOutput({ value }), fakeUnspentOutput({ value })];
    const plan = planSpend(request({ outputs, amount: value + 1000n, feeRate: 1 }));
    expect(new Set(plan.inputs)).toStrictEqual(new Set(outputs));
  });

  it('never spends unconfirmed outputs', () => {
    const confirmed = fakeUnspentOutput({ value: fakeSats(1000n, 5000n) });
    const unconfirmed = fakeUnspentOutput({ value: fakeSats(10_000_000n, 20_000_000n), confirmed: false });
    const amount = fakeSats(100_000n, 1_000_000n);
    expect(() => planSpend(request({ outputs: [unconfirmed, confirmed], amount }))).toThrow(
      'Not enough confirmed bitcoin',
    );
  });

  it('reports insufficient funds with available and needed', () => {
    const outputs = [fakeUnspentOutput(), fakeUnspentOutput()];
    const available = outputs.reduce((sum, output) => sum + output.value, 0n);
    const amount = available + fakeSats(1n, 1000n);
    const feeRate = fakeFeeRate();
    const needed = amount + feeOf(TWO_INPUTS_NO_CHANGE, feeRate);
    expect(() => planSpend(request({ outputs, amount, feeRate }))).toThrow(
      BTC_TX_MESSAGES.insufficientFunds(formatBtc(available), formatBtc(needed)),
    );
  });
});

describe('planSpend change', () => {
  it('adds change when it is at least 294 sat', () => {
    const amount = fakeSats();
    const feeRate = fakeFeeRate();
    const change = fakeSats(294n, 1_000_000n);
    const fee = feeOf(ONE_INPUT_WITH_CHANGE, feeRate);
    const output = fakeUnspentOutput({ value: amount + fee + change });
    expect(planSpend(request({ outputs: [output], amount, feeRate }))).toStrictEqual({
      inputs: [output],
      recipientValue: amount,
      changeValue: change,
      fee,
      vsize: ONE_INPUT_WITH_CHANGE,
    });
  });

  it('folds change under 294 sat into the fee', () => {
    const amount = fakeSats();
    const feeRate = fakeFeeRate();
    const rest = fakeSats(0n, 293n);
    const output = fakeUnspentOutput({ value: amount + feeOf(ONE_INPUT_WITH_CHANGE, feeRate) + rest });
    expect(planSpend(request({ outputs: [output], amount, feeRate }))).toStrictEqual({
      inputs: [output],
      recipientValue: amount,
      changeValue: undefined,
      fee: output.value - amount,
      vsize: ONE_INPUT_NO_CHANGE,
    });
  });

  it('pays without change when only the change output does not fit', () => {
    const amount = fakeSats();
    const feeRate = fakeFeeRate();
    const output = fakeUnspentOutput({ value: amount + feeOf(ONE_INPUT_NO_CHANGE, feeRate) });
    const plan = planSpend(request({ outputs: [output], amount, feeRate }));
    expect(plan).toMatchObject({ changeValue: undefined, fee: feeOf(ONE_INPUT_NO_CHANGE, feeRate) });
  });
});

describe('planSpend max', () => {
  it('max spends everything confirmed with no change', () => {
    const outputs = [fakeUnspentOutput(), fakeUnspentOutput()];
    const unconfirmed = fakeUnspentOutput({ confirmed: false });
    const feeRate = fakeFeeRate();
    const total = outputs.reduce((sum, output) => sum + output.value, 0n);
    const fee = feeOf(TWO_INPUTS_NO_CHANGE, feeRate);
    const plan = planSpend(request({ outputs: [...outputs, unconfirmed], amount: 'max', feeRate }));
    expect(plan).toMatchObject({
      recipientValue: total - fee,
      changeValue: undefined,
      fee,
      vsize: TWO_INPUTS_NO_CHANGE,
    });
    expect(new Set(plan.inputs)).toStrictEqual(new Set(outputs));
  });

  it('max refuses when the fee eats it', () => {
    const feeRate = fakeFeeRate();
    const output = fakeUnspentOutput({ value: feeOf(ONE_INPUT_NO_CHANGE, feeRate) + fakeSats(0n, 293n) });
    expect(() => planSpend(request({ outputs: [output], amount: 'max', feeRate }))).toThrow(
      BTC_TX_MESSAGES.noFundsAfterFee,
    );
  });

  it('max refuses an address with nothing confirmed', () => {
    const outputs = [fakeUnspentOutput({ confirmed: false })];
    expect(() => planSpend(request({ outputs, amount: 'max' }))).toThrow(BTC_TX_MESSAGES.noFundsAfterFee);
  });
});

describe('planSpend refusals', () => {
  it('refuses an amount of 293 sat and accepts 294', () => {
    const outputs = [fakeUnspentOutput()];
    expect(() => planSpend(request({ outputs, amount: 293n }))).toThrow(BTC_TX_MESSAGES.belowDust('0.00000294'));
    expect(planSpend(request({ outputs, amount: 294n })).recipientValue).toBe(294n);
  });

  it.each([
    ['P2PKH', (): Uint8Array => p2pkh(fakeCompressedPublicKey()).script, 546n],
    ['P2SH', (): Uint8Array => p2sh(p2wpkh(fakeCompressedPublicKey())).script, 540n],
    ['P2WSH', (): Uint8Array => p2wsh(p2pk(fakeCompressedPublicKey())).script, 330n],
    ['P2TR', (): Uint8Array => p2tr(fakeCompressedPublicKey().subarray(1)).script, 330n],
    ['bare multisig', (): Uint8Array => p2ms(1, [fakeCompressedPublicKey()]).script, 546n],
  ] as const)('holds a %s recipient to its own dust limit', (_type, script, limit) => {
    const outputs = [fakeUnspentOutput()];
    const recipientScript = script();
    expect(() => planSpend(request({ outputs, recipientScript, amount: limit - 1n }))).toThrow(
      BTC_TX_MESSAGES.belowDust(formatBtc(limit)),
    );
    expect(planSpend(request({ outputs, recipientScript, amount: limit })).recipientValue).toBe(limit);
  });

  it.each([0, Number.NaN, 0.5, Number.POSITIVE_INFINITY])('refuses a fee rate of %d', (feeRate) => {
    expect(() => planSpend(request({ outputs: [fakeUnspentOutput()], feeRate }))).toThrow(
      BTC_TX_MESSAGES.feeRateTooLow,
    );
  });

  it('accepts a fractional fee rate above 1', () => {
    const feeRate = faker.number.float({ min: 1, max: 20, fractionDigits: 2 });
    const output = fakeUnspentOutput({ value: fakeSats(1_000_000n, 10_000_000n) });
    const plan = planSpend(request({ outputs: [output], amount: fakeSats(1000n, 100_000n), feeRate }));
    expect(plan.fee).toBe(feeOf(plan.vsize, feeRate));
  });
});
