import type { Hex, Address, DecodeFunctionDataReturnType } from 'viem';
import type { SafeOperation, SafeTransaction } from '#src/modules/safe/tx/tx.types.ts';
import type { KNOWN_FUNCTIONS_ABI } from '#src/modules/safe/sign/safe/safe.constants.ts';

/** A published Safe MultiSend or MultiSendCallOnly deployment, the only kind of contract a Safe may DELEGATECALL. */
export interface MultiSendDeployment {
  /** Contract and version, e.g. `Safe MultiSendCallOnly 1.4.1`. */
  readonly label: string;
  /** Whether it sends an inner transaction whose `to` is `address(0)` to the Safe itself (only 1.5.0 does). */
  readonly defaultsZeroToSelf: boolean;
}

/** What is about to be signed. */
export interface SigningRequest {
  /** The transaction, validated. */
  readonly transaction: SafeTransaction;
  /** The safeTxHash computed locally from the transaction; this is what gets signed. */
  readonly hash: Hex;
  /** The calldata, decoded (and validated) once when the JSON is parsed. */
  readonly call: DecodedCall;
}

/** One transaction packed in a MultiSend payload. */
export interface MultiSendTransaction {
  readonly operation: SafeOperation;
  readonly to: Address;
  readonly value: bigint;
  readonly data: Hex;
}

/** A decoded argument of a known function. */
export interface DecodedArgument {
  readonly name: string;
  readonly value: Address | bigint;
}

/** A known function call, decoded by viem against the known functions. */
export type KnownCall = DecodeFunctionDataReturnType<typeof KNOWN_FUNCTIONS_ABI>;

/** Calldata, decoded as far as this tool can. */
export type DecodedCall =
  /** No calldata (a plain transfer of value). */
  | { readonly kind: 'none' }
  /** A known ERC-20 or Safe function with canonically encoded arguments. */
  | { readonly kind: 'function'; readonly name: string; readonly args: readonly DecodedArgument[] }
  /** `multiSend(bytes)` with its inner transactions, each decoded one level. */
  | {
      readonly kind: 'multiSend';
      /** The published MultiSend the Safe DELEGATECALLs, which runs the batch. */
      readonly deployment: MultiSendDeployment;
      readonly transactions: readonly { readonly transaction: MultiSendTransaction; readonly call: DecodedCall }[];
    }
  /** Anything else. */
  | { readonly kind: 'unknown'; readonly selector: Hex | undefined; readonly reason: string };

/** What the user is shown before confirming. */
export interface TransactionReport {
  /** The decoded transaction, one field per line. */
  readonly lines: readonly string[];
  /** Risks to point out prominently. */
  readonly warnings: readonly string[];
}

/** One call to describe: the Safe transaction itself or a MultiSend inner transaction. */
export interface CallSite {
  readonly operation: SafeOperation;
  readonly to: Address;
  readonly data: Hex;
  readonly call: DecodedCall;
}

/** What {@link callLines} needs to know about the outer transaction. */
export interface DisplayContext {
  /** Native currency symbol for inner transaction values. */
  readonly currency: string;
  /** The Safe, shown for inner targets encoded as 0x0. */
  readonly safeAddress: Address;
}
