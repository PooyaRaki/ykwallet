/** The confirmation target, in blocks, whose fee estimate sets the default fee rate. */
export const ESPLORA_TARGET_BLOCKS = '3';

/** Path of the fee estimates. */
export const FEE_ESTIMATES_PATH = '/fee-estimates';

/** Path that takes a raw transaction to broadcast. */
export const BROADCAST_PATH = '/tx';

/** A transaction id: 64 hex digits. */
export const TXID_PATTERN = /^[0-9a-f]{64}$/u;

/** Most characters of the server's own error text shown to the user. */
export const MAX_ERROR_DETAIL_LENGTH = 300;

/** The request headers the client sends. */
export const HEADER = { ACCEPT: 'accept', CONTENT_TYPE: 'content-type' } as const;

/** The media type of the JSON answers. */
export const JSON_MEDIA_TYPE = 'application/json';

/** The media type of a raw transaction sent as hex, and of the txid answered. */
export const TEXT_MEDIA_TYPE = 'text/plain';
