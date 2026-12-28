import type { Hex, Address } from 'viem';
import type { SUPPORTED_SAFE_VERSIONS } from '#src/modules/safe/tx/tx.constants.ts';

/** A Safe version whose EIP-712 domain this tool supports. */
export type SafeVersion = (typeof SUPPORTED_SAFE_VERSIONS)[number];

/** Safe operation: 0 CALL, 1 DELEGATECALL. */
export type SafeOperation = 0 | 1;

/** The validated fields a safeTxHash is computed from, and the hash claimed for them. */
export interface HashedTransaction {
  readonly safeAddress: Address;
  readonly chainId: number;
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

/** A validated Safe transaction, as parsed from the transaction JSON. */
export interface SafeTransaction extends HashedTransaction {
  /** Not part of the hash, but it tells whether the Safe hashes the way this tool does. */
  readonly safeVersion: SafeVersion;
}
