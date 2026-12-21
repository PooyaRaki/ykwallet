import { expect, describe, test as it } from 'vitest';
import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import type { SpendPlan } from '#src/modules/btc/tx/tx.types.ts';
import { feeWarnings } from '#src/modules/btc/tx/fee-warnings.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { fakeSats, fakeFeeRate, fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';

/**
 * A plan paying an amount with a fee rate, at a random size.
 *
 * @param {bigint} recipientValue - Satoshis sent.
 * @param {number} feeRate - The fee rate, in sat/vB.
 *
 * @returns {SpendPlan} The plan; its fee is the size times the rate.
 */
function planOf(recipientValue: bigint, feeRate: number): SpendPlan {
  const vsize = 110;
  return { inputs: [fakeUnspentOutput()], recipientValue, changeValue: undefined, fee: BigInt(vsize * feeRate), vsize };
}

describe('feeWarnings', () => {
  it('warns when the fee is over 10% of the amount', () => {
    const plan = planOf(1000n, 1);
    expect(feeWarnings(plan, { 1: 1 })).toStrictEqual([
      BTC_TX_MESSAGES.feeShareWarning(formatBtc(plan.fee), formatBtc(plan.recipientValue)),
    ]);
  });

  it('does not warn at exactly 10% of the amount', () => {
    expect(feeWarnings(planOf(1100n, 1), { 1: 1 })).toStrictEqual([]);
  });

  it('warns when the rate is over twice the fastest estimate', () => {
    const fastest = fakeFeeRate();
    const rate = 2 * fastest + 1;
    const plan = planOf(fakeSats(10_000_000n, 100_000_000n), rate);
    expect(feeWarnings(plan, { 1: fastest, 6: fastest / 2 })).toStrictEqual([
      BTC_TX_MESSAGES.feeRateWarning(rate.toFixed(1), fastest.toFixed(1)),
    ]);
  });

  it('is silent for a normal fee', () => {
    const rate = fakeFeeRate();
    const plan = planOf(fakeSats(10_000_000n, 100_000_000n), rate);
    expect(feeWarnings(plan, { 1: 2 * rate, 3: rate })).toStrictEqual([]);
  });

  it('checks no rate without estimates', () => {
    expect(feeWarnings(planOf(fakeSats(10_000_000n, 100_000_000n), fakeFeeRate()), {})).toStrictEqual([]);
  });
});
