// The flow of `ykwallet btc address`: a proof that the card holds the Bitcoin key, then its address. No stdout here.
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { CHALLENGE_BYTES } from '#src/modules/btc/address/address.constants.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import type { BtcAddressModuleDependencies } from '#src/modules/btc/address/address.types.ts';

/**
 * Proves the unlocked YubiKey holds the key of its Bitcoin address. A card could report any key; signing a fresh random
 * challenge that verifies against it proves the key is really on the card, which waits for a touch. The configuration
 * names the network of the address. No server is contacted and nothing is written to the card.
 *
 * @param {BitcoinAccess} access - The unlocked YubiKey and the terminal.
 * @param {BtcAddressModuleDependencies} deps - The configuration and the random source.
 *
 * @returns {Promise<string>} The address the card proved it holds the key of.
 * @throws {Error} If the configuration is invalid, a card command fails, or the signature does not verify.
 */
export async function proveBitcoinAddress(access: BitcoinAccess, deps: BtcAddressModuleDependencies): Promise<string> {
  const { stderr } = access.io;
  const { network } = (await deps.config.load(access.configSlot)).bitcoin;
  stderr.write(`${BTC_TX_MESSAGES.networkNotice(network)}\n`);
  stderr.write(`${EMOJI.key} ${BTC_ADDRESS_MESSAGES.proofNotice}\n`);
  await access.sign([deps.random(CHALLENGE_BYTES)]);
  writeLine(stderr, `${EMOJI.success} ${BTC_ADDRESS_MESSAGES.proven}`, 'success');
  return p2wpkhAddress(access.key.publicKey, network);
}
