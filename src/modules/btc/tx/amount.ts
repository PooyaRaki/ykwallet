// Bitcoin amounts: text in BTC to satoshis and back. Satoshis are bigints, so no amount is ever rounded.
import { Decimal } from '@scure/btc-signer';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { MAX_SATS, BTC_DECIMALS, SATS_PER_BTC } from '#src/modules/btc/tx/tx.constants.ts';

/**
 * Reads an amount written in BTC, such as `0.015`.
 *
 * @param {string} text - Digits with at most 8 decimals; no exponent, sign, spaces or thousands separators.
 *
 * @returns {bigint} The amount in satoshis, more than 0 and at most 21 million BTC.
 * @throws {Error} If the text is no such amount, is not positive, or is more than 21 million BTC.
 */
export function parseBtcAmount(text: string): bigint {
  let sats: bigint;
  try {
    sats = Decimal.decode(text);
  } catch (error) {
    throw new Error(BTC_TX_MESSAGES.amountFormat, { cause: error });
  }
  if (sats <= 0n) {
    throw new Error(BTC_TX_MESSAGES.amountNotPositive);
  }
  if (sats > MAX_SATS) {
    throw new Error(BTC_TX_MESSAGES.amountTooLarge);
  }
  return sats;
}

/**
 * Writes an amount in BTC, always with 8 decimals so amounts line up.
 *
 * @param {bigint} sats - The amount in satoshis, 0 or more.
 *
 * @returns {string} The amount in BTC, such as `0.01500000`.
 */
export function formatBtc(sats: bigint): string {
  const fraction = (sats % SATS_PER_BTC).toString().padStart(BTC_DECIMALS, '0');
  return `${sats / SATS_PER_BTC}.${fraction}`;
}
