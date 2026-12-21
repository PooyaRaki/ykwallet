import { OutScript } from '@scure/btc-signer';
import { DUST_LIMIT_BY_TYPE, DEFAULT_DUST_LIMIT_SATS } from '#src/modules/btc/tx/tx.constants.ts';

/**
 * Gives the smallest value nodes relay for an output paying a script: 546 sat for P2PKH, 540 for P2SH, 294 for
 * P2WPKH, 330 for P2WSH and P2TR.
 *
 * @param {Uint8Array} script - The output script.
 *
 * @returns {bigint} The dust limit, in satoshis; the highest known one for any other script.
 */
export function dustLimitOf(script: Uint8Array): bigint {
  return DUST_LIMIT_BY_TYPE[OutScript.decode(script).type] ?? DEFAULT_DUST_LIMIT_SATS;
}
