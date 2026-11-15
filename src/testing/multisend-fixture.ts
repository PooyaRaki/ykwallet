import { type Hex, encodeFunctionData } from 'viem';
import { testAbi } from '#src/testing/test-abi.constants.ts';
import type { PackableTransaction } from '#src/testing/testing.types.ts';

/**
 * Packs MultiSend transactions (operation uint8, to, value uint256, data length uint256, data).
 *
 * @param {readonly PackableTransaction[]} transactions - The inner transactions, in order.
 *
 * @returns {Hex} The packed `transactions` argument of `multiSend(bytes)`.
 */
export function packMultiSend(transactions: readonly PackableTransaction[]): Hex {
  const parts = transactions.map((transaction) => {
    const data = transaction.data.slice(2);
    return [
      transaction.operation.toString(16).padStart(2, '0'),
      transaction.to.slice(2).toLowerCase(),
      transaction.value.toString(16).padStart(64, '0'),
      (data.length / 2).toString(16).padStart(64, '0'),
      data,
    ].join('');
  });
  return `0x${parts.join('')}`;
}

/**
 * Wraps a packed payload in `multiSend(bytes)` calldata.
 *
 * @param {Hex} payload - A packed MultiSend payload.
 *
 * @returns {Hex} The ABI-encoded call.
 */
export function multiSendData(payload: Hex): Hex {
  return encodeFunctionData({ abi: testAbi, functionName: 'multiSend', args: [payload] });
}
