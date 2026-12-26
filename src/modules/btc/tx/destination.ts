// Where a payment goes: a Bitcoin address turned into the output script it stands for.
import { btcNetworkOf } from '#src/core/crypto/bitcoin-address.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { OutScript, Address as addressCoder } from '@scure/btc-signer';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';

/**
 * Decodes an address of one network, checksum included.
 *
 * @param {string} address - The address.
 * @param {BitcoinNetwork} network - The network it must belong to.
 *
 * @returns {Uint8Array | undefined} The output script, or `undefined` when the address is not one of that network.
 */
function scriptOn(address: string, network: BitcoinNetwork): Uint8Array | undefined {
  try {
    return OutScript.encode(addressCoder(btcNetworkOf(network)).decode(address));
  } catch {
    return undefined;
  }
}

/**
 * Whether a text is an address of any network ykwallet knows, so a typo is caught before the configured one is known.
 *
 * @param {string} text - The recipient as typed.
 *
 * @returns {boolean} `true` for a valid address, checksum included.
 */
export function isBitcoinAddress(text: string): boolean {
  return Object.values(BITCOIN_NETWORK).some((network) => scriptOn(text, network) !== undefined);
}

/**
 * Turns a recipient's address into the output script to pay. Any standard address type is accepted (P2PKH, P2SH,
 * P2WPKH, P2WSH, P2TR); its checksum guards against a typo.
 *
 * @param {string} address - The recipient's address.
 * @param {BitcoinNetwork} network - The configured network; an address of the other one is refused.
 *
 * @returns {Uint8Array} The output script.
 * @throws {Error} `wrongNetwork` for an address of the other network, `invalidAddress` for anything else.
 */
export function outputScriptFor(address: string, network: BitcoinNetwork): Uint8Array {
  const script = scriptOn(address, network);
  if (script !== undefined) {
    return script;
  }
  const other = network === BITCOIN_NETWORK.MAINNET ? BITCOIN_NETWORK.SIGNET : BITCOIN_NETWORK.MAINNET;
  if (scriptOn(address, other) !== undefined) {
    throw new Error(BTC_TX_MESSAGES.wrongNetwork(network));
  }
  throw new Error(BTC_TX_MESSAGES.invalidAddress);
}
