import type { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';

/** A Bitcoin network ykwallet works on: `mainnet` (`bc1q…`) or `signet` (`tb1q…`). */
export type BitcoinNetwork = (typeof BITCOIN_NETWORK)[keyof typeof BITCOIN_NETWORK];
