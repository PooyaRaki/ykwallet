import type { Hex, Address } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';

/** One call to a Safe service. */
export interface ServiceRequest {
  readonly url: string;
  readonly apiKey: string | undefined;
  /** Sent as JSON in a POST; a GET is sent when it is left out. */
  readonly body?: unknown;
}

/** Which pending transaction to fetch. */
export interface TransactionRequest {
  /** The transaction's hash, lower-case. */
  readonly safeTxHash: Hex;
  /** The chain whose Transaction Service is asked. */
  readonly chainId: number;
}

/** A signature to add to a pending transaction. */
export interface SignatureRequest {
  /** The transaction the signature confirms, lower-case. */
  readonly safeTxHash: Hex;
  /** A 65-byte owner signature (`r‖s‖v`, `v` 27 or 28), as `ykwallet safe sign` prints it, lower-case. */
  readonly signature: Hex;
}

/**
 * A multisig transaction as the Transaction Service sends it, read only as far as turning it into the transaction JSON
 * needs: the JSON is then validated with the Safe transaction schema, and its hash checked.
 */
export interface ServiceTransaction {
  readonly safe: Address;
  readonly to: Address;
  readonly value: string;
  readonly data: string | null;
  readonly operation: number;
  readonly safeTxGas: string;
  readonly baseGas: string;
  readonly gasPrice: string;
  readonly gasToken: Address | null;
  readonly refundReceiver: Address | null;
  readonly nonce: string;
  readonly isExecuted: boolean;
}

/** The transaction JSON `ykwallet safe sign` takes (see docs/transaction-json.md), in its field order. */
export interface TransactionJson {
  readonly safeAddress: Address;
  readonly chainId: number;
  readonly safeVersion: string;
  readonly to: Address;
  readonly value: string;
  readonly data: string;
  readonly operation: number;
  readonly safeTxGas: string;
  readonly baseGas: string;
  readonly gasPrice: string;
  readonly gasToken: Address;
  readonly refundReceiver: Address;
  readonly nonce: string;
  /** The hash that was asked for, never the service's own: the fields must hash to it. */
  readonly safeTxHash: Hex;
}

/** A service the configuration lacks: the Transaction Service of a chain, or the Queue Service. */
export type MissingService =
  | { readonly kind: 'txService'; readonly chainId: number }
  | { readonly kind: 'queueService' };

/** What a call to the Safe services needs: the configuration, the network, and a terminal to ask for a service. */
export interface UpstreamDependencies {
  /** Says whether `ykwallet` is online and where the services are; saves a service the user gives. */
  readonly config: ConfigModule<PromptContext>;
  readonly http: HttpFetch;
  /**
   * Asks for a service missing from the configuration, and for the card PIN of an encrypted one; `undefined` without a
   * terminal, when that is an error.
   */
  readonly prompts: PromptContext | undefined;
}
