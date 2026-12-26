// The flow of `ykwallet btc address`: a proof that the wallet holds the Bitcoin key, then its address. No stdout here.
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import { CHALLENGE_BYTES } from '#src/modules/btc/address/address.constants.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import type { BtcAddressModuleDependencies } from '#src/modules/btc/address/address.types.ts';

/**
 * Proves the wallet holds the key of its Bitcoin address. A wallet could report any key; signing a fresh random challenge
 * that verifies against it proves the key is really there. The settings name the network of the address. No server is
 * contacted and nothing is saved.
 *
 * @param {BitcoinWallet} wallet - The wallet the command works with.
 * @param {BtcAddressModuleDependencies} deps - The random source.
 *
 * @returns {Promise<string>} The address the wallet proved it holds the key of.
 * @throws {Error} If the settings are invalid, or the wallet cannot prove its key.
 */
export async function proveBitcoinAddress(wallet: BitcoinWallet, deps: BtcAddressModuleDependencies): Promise<string> {
  const { stderr } = wallet.io;
  const { network } = (await wallet.settings.load()).bitcoin;
  stderr.write(`${BTC_TX_MESSAGES.networkNotice(network)}\n`);
  stderr.write(`${EMOJI.key} ${BTC_ADDRESS_MESSAGES.proofNotice}\n`);
  await wallet.prove(deps.random(CHALLENGE_BYTES));
  writeLine(stderr, `${EMOJI.success} ${BTC_ADDRESS_MESSAGES.proven}`, 'success');
  return p2wpkhAddress(wallet.publicKey, network);
}
