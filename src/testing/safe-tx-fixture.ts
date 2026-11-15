import { zeroAddress } from 'viem';
import type { TransactionJson } from '#src/testing/testing.types.ts';
import { NONCE, SAFE_ADDRESS, TOKEN_ADDRESS, TRANSFER_DATA } from '#src/testing/safe-tx-fixture.constants.ts';

/**
 * A valid transaction: an ERC-20 transfer on Ethereum mainnet.
 *
 * @param {TransactionJson} [overrides] - Fields to replace or add.
 *
 * @returns {TransactionJson} The transaction as it would appear in the JSON argument.
 */
export function transactionJson(overrides: TransactionJson = {}): TransactionJson {
  return {
    safeAddress: SAFE_ADDRESS,
    chainId: 1,
    safeVersion: '1.4.1',
    to: TOKEN_ADDRESS,
    value: '0',
    data: TRANSFER_DATA,
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: zeroAddress,
    refundReceiver: zeroAddress,
    nonce: NONCE,
    ...overrides,
  };
}
