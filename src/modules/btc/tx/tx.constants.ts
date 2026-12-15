/** Satoshis in one bitcoin. */
export const SATS_PER_BTC = 100_000_000n;

/** Decimals of an amount written in BTC. */
export const BTC_DECIMALS = 8;

/** The most satoshis there will ever be: 21 million BTC. */
export const MAX_SATS: bigint = 21_000_000n * SATS_PER_BTC;

/**
 * The smallest output nodes relay, in satoshis, by output script type as btc-signer names it (Bitcoin Core's dust
 * limits at its default dust relay fee): P2PKH, P2SH, P2WPKH, P2WSH and P2TR.
 */
export const DUST_LIMIT_BY_TYPE: Readonly<Record<string, bigint>> = {
  pkh: 546n,
  sh: 540n,
  wpkh: 294n,
  wsh: 330n,
  tr: 330n,
};

/** The dust limit of an output type not in {@link DUST_LIMIT_BY_TYPE}: the highest one, so it is never too low. */
export const DEFAULT_DUST_LIMIT_SATS = 546n;

/**
 * The lowest fee rate the wallet pays, in satoshis per virtual byte: a typed `--fee-rate` below it is refused, and a
 * lower server estimate is raised to it, so the transaction relays on nodes that keep the long-standing minimum.
 */
export const MIN_FEE_RATE = 1;

/** Version of the transactions the wallet builds (2 allows relative lock times, as every wallet now uses). */
export const TX_VERSION = 2;

/** Input sequence that signals replace-by-fee (BIP 125) and nothing else. */
export const RBF_SEQUENCE = 0xff_ff_ff_fd;

/** Virtual bytes of a transaction without inputs or outputs: version, counts, lock time, and the SegWit marker. */
export const TX_OVERHEAD_VBYTES = 10.5;

/** Largest virtual bytes of one signed P2WPKH input: outpoint, sequence and a 72-byte signature with its public key. */
export const P2WPKH_INPUT_VBYTES = 68;

/** Virtual bytes of an output besides its script: the 8-byte value and the 1-byte script length. */
export const OUTPUT_OVERHEAD_VBYTES = 9;

/** The whole, in percent. */
export const PERCENT = 100n;

/** A fee above this percentage of the amount sent gets a warning. */
export const FEE_SHARE_WARNING_PERCENT = 10n;

/** A fee rate above this many times the fastest estimate gets a warning. */
export const FEE_RATE_WARNING_FACTOR = 2;
