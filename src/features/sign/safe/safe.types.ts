import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import type { Hex, Address, DecodeFunctionDataReturnType } from 'viem';
import type { KdfParameters } from '#src/protocol/openpgp/card.types.ts';
import type { KNOWN_FUNCTIONS_ABI, SUPPORTED_SAFE_VERSIONS } from '#src/features/sign/safe/safe.constants.ts';

/**
 * Receives progress notifications from the signing step.
 * Keeps user-facing output out of the signing logic.
 */
export interface SigningObserver {
  /** Called right before the card waits for a touch to confirm the signature. */
  readonly onAwaitingTouch: () => void;
}

/** A Safe version whose EIP-712 domain this tool supports. */
export type SafeVersion = (typeof SUPPORTED_SAFE_VERSIONS)[number];

/** A published Safe MultiSend or MultiSendCallOnly deployment, the only kind of contract a Safe may DELEGATECALL. */
export interface MultiSendDeployment {
  /** Contract and version, e.g. `Safe MultiSendCallOnly 1.4.1`. */
  readonly label: string;
  /** Whether it sends an inner transaction whose `to` is `address(0)` to the Safe itself (only 1.5.0 does). */
  readonly defaultsZeroToSelf: boolean;
}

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
  /** `multiSend(bytes)` inside a MultiSend: not decoded. */
  | { readonly kind: 'nestedMultiSend' }
  /** Anything else. */
  | { readonly kind: 'unknown'; readonly selector: Hex | undefined; readonly reason: string };

/** Inputs for signing a Safe transaction hash in an open, already checked card session. */
export interface SignSafeTxHashRequest {
  /** Sends APDUs to the connected card (OpenPGP already selected). */
  readonly transmit: Transmit;
  /** The 32-byte safeTxHash to sign. */
  readonly hash: Hex;
  /** Address of the chosen key; the signature must recover to it. */
  readonly signer: Hex;
  /** KDF configured on the card. */
  readonly kdf: KdfParameters;
  /**
   * Reads the user PIN (PW1).
   *
   * @returns The PIN bytes; ownership passes to the signer, which zeroes them after VERIFY.
   */
  readonly readPin: () => Promise<Buffer>;
  /** Receives progress notifications. */
  readonly observer: SigningObserver;
}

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
