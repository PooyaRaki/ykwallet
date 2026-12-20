import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import type { SpendPlan, FeeEstimates } from '#src/modules/btc/tx/tx.types.ts';
import { PERCENT, FEE_RATE_WARNING_FACTOR, FEE_SHARE_WARNING_PERCENT } from '#src/modules/btc/tx/tx.constants.ts';

/**
 * Lists what looks unusual about a payment's fee, for the confirmation screen. It warns and never refuses: a high fee
 * can be what the user wants.
 *
 * @param {SpendPlan} plan - The planned payment.
 * @param {FeeEstimates} estimates - The server's fee rate estimates; none means the rate is not compared.
 *
 * @returns {readonly string[]} A warning when the fee is more than 10% of the amount, and one when its rate is more
 * than twice the fastest estimate; none for a normal fee.
 */
export function feeWarnings(plan: SpendPlan, estimates: FeeEstimates): readonly string[] {
  const warnings: string[] = [];
  if (plan.fee * PERCENT > plan.recipientValue * FEE_SHARE_WARNING_PERCENT) {
    warnings.push(BTC_TX_MESSAGES.feeShareWarning(formatBtc(plan.fee), formatBtc(plan.recipientValue)));
  }
  const rates = Object.values(estimates);
  const fastest = Math.max(...rates);
  const rate = Number(plan.fee) / plan.vsize;
  if (rates.length > 0 && rate > FEE_RATE_WARNING_FACTOR * fastest) {
    warnings.push(BTC_TX_MESSAGES.feeRateWarning(rate.toFixed(1), fastest.toFixed(1)));
  }
  return warnings;
}
