import type { Hex, Address } from 'viem';
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';

/** One call to a Safe service. */
export interface ServiceRequest {
  readonly url: string;
  readonly apiKey: string | undefined;
  /** Sent as JSON in a POST; a GET is sent when it is left out. */
  readonly body?: unknown;
}

/** Which pending transaction to fetch from the Queue Service, which needs no chain to find it. */
export interface TransactionRequest {
  /** The transaction's hash, lower-case. */
  readonly safeTxHash: Hex;
  /** The chain the transaction must be on, when the user names one. */
  readonly chainId: number | undefined;
}

/** A signature to add to a pending transaction. */
export interface SignatureRequest {
  /** The transaction the signature confirms, lower-case. */
  readonly safeTxHash: Hex;
  /** A 65-byte owner signature (`r‖s‖v`, `v` 27 or 28), as `ykwallet safe sign` prints it, lower-case. */
  readonly signature: Hex;
}

/**
 * A multisig transaction as the Queue Service sends it, read only as far as turning it into the transaction JSON needs:
 * the JSON is then validated with the Safe transaction schema, and its hash checked.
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
  /** The service serves every chain, and says which one the transaction is on. */
  readonly chainId: number;
  /** The signatures the service holds, not validated: only signing reads them (see `readSignatures`). */
  readonly confirmations: unknown;
}

/** The part of the Queue Service's answer that holds the signatures, not validated. */
export type HeldConfirmations = Pick<ServiceTransaction, 'confirmations'>;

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

/** The transaction JSON before the Safe's version is known: every field its hash covers. */
export type UnversionedTransactionJson = Omit<TransactionJson, 'safeVersion'>;

/** A pending transaction fetched by its hash and checked against it, with the signatures that came along. */
export interface FetchedTransaction extends HeldConfirmations {
  readonly json: TransactionJson;
}

/** A service the settings lack: the Transaction Service of a chain, or the Queue Service. */
export type MissingService =
  { readonly kind: 'txService'; readonly chainId: number } | { readonly kind: 'queueService' };

/** A Safe service to call: where it is, and the API key, if there is one. */
export type ServiceAccount = Pick<ServiceRequest, 'apiKey'> & {
  /** Its base URL, without a final `/`. */
  readonly baseUrl: string;
};

/** What a call to the Safe services needs: the network and a wallet. */
export interface UpstreamDependencies {
  readonly http: HttpFetch;
  /** Its settings say where the services are and take one the user gives; its terminal asks for it. */
  readonly wallet: Wallet;
}
