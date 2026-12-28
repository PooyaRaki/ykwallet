import { type Hex, hashTypedData } from 'viem';
import { SAFE_TX_TYPES } from '#src/modules/safe/tx/tx.constants.ts';
import type { HashedTransaction } from '#src/modules/safe/tx/tx.types.ts';

/**
 * Computes the Safe transaction hash (EIP-712, domain `{ chainId, verifyingContract }`, Safe 1.3.0 and later).
 *
 * @param {HashedTransaction} transaction - The validated transaction; its Safe's version is not part of the hash.
 *
 * @returns {Hex} The 32-byte safeTxHash.
 */
export function computeSafeTxHash(transaction: HashedTransaction): Hex {
  return hashTypedData({
    domain: { chainId: transaction.chainId, verifyingContract: transaction.safeAddress },
    types: SAFE_TX_TYPES,
    primaryType: 'SafeTx',
    message: {
      to: transaction.to,
      value: transaction.value,
      data: transaction.data,
      operation: transaction.operation,
      safeTxGas: transaction.safeTxGas,
      baseGas: transaction.baseGas,
      gasPrice: transaction.gasPrice,
      gasToken: transaction.gasToken,
      refundReceiver: transaction.refundReceiver,
      nonce: transaction.nonce,
    },
  });
}
