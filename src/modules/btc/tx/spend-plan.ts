// Which outputs a payment spends, and how much goes to the recipient, the change and the fee. Pure arithmetic.
import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { dustLimitOf } from '#src/modules/btc/tx/dust-limit.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { totalValue, byValueDescending } from '#src/modules/btc/tx/unspent-outputs.ts';
import type { SpendPlan, SpendRequest, UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import {
  MIN_FEE_RATE,
  TX_OVERHEAD_VBYTES,
  P2WPKH_INPUT_VBYTES,
  OUTPUT_OVERHEAD_VBYTES,
} from '#src/modules/btc/tx/tx.constants.ts';

/**
 * The largest virtual size of a signed transaction spending P2WPKH outputs.
 *
 * @param {number} inputCount - The inputs, each a P2WPKH output of the wallet.
 * @param {readonly Uint8Array[]} outputScripts - The output scripts.
 *
 * @returns {number} Virtual bytes, rounded up.
 */
function vsizeOf(inputCount: number, outputScripts: readonly Uint8Array[]): number {
  const outputs = outputScripts.reduce((sum, script) => sum + OUTPUT_OVERHEAD_VBYTES + script.length, 0);
  return Math.ceil(TX_OVERHEAD_VBYTES + P2WPKH_INPUT_VBYTES * inputCount + outputs);
}

/**
 * The fee of a transaction size at a rate.
 *
 * @param {number} vsize - Virtual bytes.
 * @param {number} feeRate - Satoshis per virtual byte.
 *
 * @returns {bigint} Satoshis, rounded up so the rate is met.
 */
function feeFor(vsize: number, feeRate: number): bigint {
  return BigInt(Math.ceil(vsize * feeRate));
}

/**
 * Plans sending everything confirmed: every confirmed output, one output to the recipient, no change.
 *
 * @param {SpendRequest} request - The payment.
 * @param {readonly UnspentOutput[]} confirmed - The confirmed outputs, largest first.
 *
 * @returns {SpendPlan} The plan.
 * @throws {Error} `noFundsAfterFee` if less than the dust limit is left once the fee is paid.
 */
function planMax(request: SpendRequest, confirmed: readonly UnspentOutput[]): SpendPlan {
  const vsize = vsizeOf(confirmed.length, [request.recipientScript]);
  const fee = feeFor(vsize, request.feeRate);
  const recipientValue = totalValue(confirmed) - fee;
  if (recipientValue < dustLimitOf(request.recipientScript)) {
    throw new Error(BTC_TX_MESSAGES.noFundsAfterFee);
  }
  return { inputs: confirmed, recipientValue, changeValue: undefined, fee, vsize };
}

/**
 * Tries to pay an amount from a set of inputs: with change when the change is at least the dust limit, else without
 * change, the rest going to the fee.
 *
 * @param {SpendRequest} request - The payment.
 * @param {readonly UnspentOutput[]} inputs - The inputs to try.
 * @param {bigint} amount - The satoshis to send.
 *
 * @returns {SpendPlan | undefined} The plan, or `undefined` when the inputs do not cover the amount and the fee.
 */
function planWith(request: SpendRequest, inputs: readonly UnspentOutput[], amount: bigint): SpendPlan | undefined {
  const total = totalValue(inputs);
  const withChange = vsizeOf(inputs.length, [request.recipientScript, request.changeScript]);
  const changeValue = total - amount - feeFor(withChange, request.feeRate);
  if (changeValue >= dustLimitOf(request.changeScript)) {
    return { inputs, recipientValue: amount, changeValue, fee: feeFor(withChange, request.feeRate), vsize: withChange };
  }
  const withoutChange = vsizeOf(inputs.length, [request.recipientScript]);
  if (total >= amount + feeFor(withoutChange, request.feeRate)) {
    return { inputs, recipientValue: amount, changeValue: undefined, fee: total - amount, vsize: withoutChange };
  }
  return undefined;
}

/**
 * Plans paying an amount: adds confirmed outputs largest first until they cover the amount and the fee.
 *
 * @param {SpendRequest} request - The payment.
 * @param {readonly UnspentOutput[]} confirmed - The confirmed outputs, largest first.
 * @param {bigint} amount - The satoshis to send, at least the dust limit.
 *
 * @returns {SpendPlan} The plan.
 * @throws {Error} `insufficientFunds`, naming what can be spent and what the payment needs, if all of them fall short.
 */
function planAmount(request: SpendRequest, confirmed: readonly UnspentOutput[], amount: bigint): SpendPlan {
  for (let count = 1; count <= confirmed.length; count += 1) {
    const plan = planWith(request, confirmed.slice(0, count), amount);
    if (plan !== undefined) {
      return plan;
    }
  }
  const needed = amount + feeFor(vsizeOf(Math.max(confirmed.length, 1), [request.recipientScript]), request.feeRate);
  throw new Error(BTC_TX_MESSAGES.insufficientFunds(formatBtc(totalValue(confirmed)), formatBtc(needed)));
}

/**
 * Plans a payment from the wallet's address. Only confirmed outputs are spent, largest first. Change under the dust
 * limit of its script (294 sat for P2WPKH) is not made: it goes to the fee. The amount must reach the dust limit of
 * the recipient's script type. The fee is paid for the largest size the signed transaction can
 * have, so the rate is always met.
 *
 * @param {SpendRequest} request - The outputs, the amount (or `max`), the fee rate and the two output scripts.
 *
 * @returns {SpendPlan} The inputs, the values of the outputs, the fee and the size.
 * @throws {Error} If the fee rate is below 1 sat/vB or not a number, the amount is under the dust limit, or the
 * confirmed outputs do not cover it.
 */
export function planSpend(request: SpendRequest): SpendPlan {
  if (!(Number.isFinite(request.feeRate) && request.feeRate >= MIN_FEE_RATE)) {
    throw new Error(BTC_TX_MESSAGES.feeRateTooLow);
  }
  const confirmed = request.outputs.filter((output) => output.confirmed).toSorted(byValueDescending);
  if (request.amount === 'max') {
    return planMax(request, confirmed);
  }
  const dustLimit = dustLimitOf(request.recipientScript);
  if (request.amount < dustLimit) {
    throw new Error(BTC_TX_MESSAGES.belowDust(formatBtc(dustLimit)));
  }
  return planAmount(request, confirmed, request.amount);
}
