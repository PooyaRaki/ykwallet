import type { Hex, Address } from 'viem';
import type { SUPPORTED_SAFE_VERSIONS } from '#src/core/safe-tx/safe-tx.constants.ts';

/** A Safe version whose EIP-712 domain this tool supports. */
export type SafeVersion = (typeof SUPPORTED_SAFE_VERSIONS)[number];

/** Safe operation: 0 CALL, 1 DELEGATECALL. */
export type SafeOperation = 0 | 1;

/** A validated Safe transaction, as parsed from the transaction JSON. */
export interface SafeTransaction {
  readonly safeAddress: Address;
  readonly chainId: number;
  readonly safeVersion: SafeVersion;
  readonly to: Address;
  /** Wei. */
  readonly value: bigint;
  /** Calldata, lower-case hex. */
  readonly data: Hex;
  readonly operation: SafeOperation;
  readonly safeTxGas: bigint;
  readonly baseGas: bigint;
  readonly gasPrice: bigint;
  readonly gasToken: Address;
  readonly refundReceiver: Address;
  readonly nonce: bigint;
  /** The hash the JSON claims (lower-case); it must equal the locally computed one. */
  readonly safeTxHash?: Hex | undefined;
}
