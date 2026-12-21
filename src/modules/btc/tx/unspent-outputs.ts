// Small helpers over unspent outputs, shared by the spend plan and the balance.
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';

/**
 * Orders outputs largest first, for `toSorted`.
 *
 * @param {UnspentOutput} first - One output.
 * @param {UnspentOutput} second - Another output.
 *
 * @returns {number} Negative when `first` is larger, positive when `second` is, 0 when they are equal.
 */
export function byValueDescending(first: UnspentOutput, second: UnspentOutput): number {
  if (first.value === second.value) {
    return 0;
  }
  return first.value > second.value ? -1 : 1;
}

/**
 * Adds up the value of outputs.
 *
 * @param {readonly UnspentOutput[]} outputs - The outputs.
 *
 * @returns {bigint} Satoshis.
 */
export function totalValue(outputs: readonly UnspentOutput[]): bigint {
  return outputs.reduce((sum, output) => sum + output.value, 0n);
}
