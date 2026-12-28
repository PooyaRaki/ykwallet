/** Most characters of a service's error message shown to the user. */
export const MAX_ERROR_DETAIL_LENGTH = 300;

/** HTTP statuses that mean the API key is missing or refused. */
export const AUTH_FAILURE_STATUSES: ReadonlySet<number> = new Set([401, 403]);

/** Most confirmations read from one transaction: far more than a Safe has owners, and quick to check. */
export const MAX_CONFIRMATIONS = 500;

/** HTTP status of a service that does not know what was asked for. */
export const NOT_FOUND_STATUS = 404;

/** The Queue Service's message, with a 404, for a transaction it does not know; a wrong path gets another one. */
export const UNKNOWN_TRANSACTION_DETAIL = 'MultisigTransaction not found.';

/** The request headers this tool sends. */
export const HEADER = {
  ACCEPT: 'accept',
  AUTHORIZATION: 'authorization',
  CONTENT_TYPE: 'content-type',
} as const;

/** The media type of every request and response body. */
export const JSON_MEDIA_TYPE = 'application/json';

/** Starts the `Authorization` header; the API key follows. */
export const BEARER_PREFIX = 'Bearer ';

/** Path of one multisig transaction on the Transaction Service; the safeTxHash and a final `/` follow. */
export const TX_SERVICE_TRANSACTION_PATH = '/api/v2/multisig-transactions/';

/** Path of one Safe on the Transaction Service; the checksummed address and a final `/` follow. */
export const SAFE_PATH = '/api/v1/safes/';

/** A Safe version as the Transaction Service reports it: the L2 deployments may carry a `+L2` suffix. */
export const SERVICE_VERSION_PATTERN = /^\d+\.\d+\.\d+(?:\+L2)?$/u;

/** The `+L2` suffix of an L2 deployment's version, which shares the EIP-712 domain of the plain one. */
export const L2_VERSION_SUFFIX = /\+L2$/u;

/** Path of a multisig transaction on the Queue Service; the safeTxHash follows, without a final `/`. */
export const QUEUE_TRANSACTION_PATH = '/api/v1/multisig-transactions/';

/** Ends the path that adds signatures to a transaction (no final `/` on the Queue Service). */
export const SIGNATURES_SUFFIX = '/signatures';

/** The hex digits of an owner signature after `0x`: r and s (64 bytes), then v as 27 (`1b`) or 28 (`1c`). */
export const SIGNATURE_DIGITS_PATTERN = /^[0-9a-fA-F]{128}1[bcBC]$/u;

/** Where Safe hosts the Transaction Service of a chain: this, then the chain's EIP-3770 short name. */
export const HOSTED_TX_SERVICE_PREFIX = 'https://api.safe.global/tx-service/';

/** The EIP-3770 short names of chains Safe hosts a Transaction Service for, offered when one is asked for. */
export const HOSTED_CHAIN_NAMES: ReadonlyMap<number, string> = new Map([
  [1, 'eth'],
  [10, 'oeth'],
  [100, 'gno'],
  [8453, 'base'],
  [42_161, 'arb1'],
  [11_155_111, 'sep'],
]);

/** Safe's hosted Queue Service, which serves every chain; offered when one is asked for. */
export const HOSTED_QUEUE_SERVICE = 'https://api.safe.global/queue';

/** The longest service URL accepted at a prompt. */
export const MAX_URL_LENGTH = 2048;
