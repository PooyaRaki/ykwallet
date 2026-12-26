// The flow of `ykwallet address`: a proof that the wallet holds each key, then their addresses. It knows nothing of stdout.
import type { Hex } from 'viem';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { CHALLENGE_BYTES } from '#src/modules/address/address.constants.ts';
import type { AddressWallet, ProvableBitcoinKey } from '#src/core/wallet/wallet.types.ts';

/**
 * Proves the wallet holds its Ethereum key.
 *
 * @param {AddressWallet} wallet - The wallet the command works with.
 * @param {RandomBytes} random - Source of the challenge.
 *
 * @returns {Promise<Hex>} The address the wallet proved it holds the key of.
 * @throws {Error} If the wallet cannot prove its address.
 */
async function proveEthereumAddress(wallet: AddressWallet, random: RandomBytes): Promise<Hex> {
  const { stderr } = wallet.io;
  stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.ethereumProofNotice}\n`);
  await wallet.prove(bufferToHex(random(CHALLENGE_BYTES)));
  writeLine(stderr, `${EMOJI.success} ${ADDRESS_MESSAGES.ethereumProven}`, 'success');
  return wallet.address;
}

/**
 * Proves the wallet holds its Bitcoin key.
 *
 * @param {ProvableBitcoinKey} key - The Bitcoin key of the wallet.
 * @param {TextOutput} stderr - Where the proof is announced.
 * @param {RandomBytes} random - Source of the challenge.
 *
 * @throws {Error} If the wallet cannot prove the key.
 */
async function proveBitcoinKey(key: ProvableBitcoinKey, stderr: TextOutput, random: RandomBytes): Promise<void> {
  stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.bitcoinProofNotice}\n`);
  await key.prove(random(CHALLENGE_BYTES));
  writeLine(stderr, `${EMOJI.success} ${ADDRESS_MESSAGES.bitcoinProven}`, 'success');
}

/**
 * Proves the wallet holds its keys. A wallet could report any address; signing a fresh random challenge that matches it
 * proves the key is really there. A wallet without a usable Bitcoin key proves only its Ethereum address, and a warning
 * says why. The settings name the network of the Bitcoin address. No server is contacted and nothing is saved.
 *
 * @param {AddressWallet} wallet - The wallet the command works with.
 * @param {RandomBytes} random - Source of the challenges, one per key.
 *
 * @returns {Promise<readonly string[]>} The proven addresses: the Ethereum one, then the Bitcoin one if there is one.
 * @throws {Error} If the settings are invalid, or the wallet cannot prove a key it has.
 */
export async function proveAddresses(wallet: AddressWallet, random: RandomBytes): Promise<readonly string[]> {
  const { bitcoin, settings, io } = wallet;
  if (!bitcoin.available) {
    const address = await proveEthereumAddress(wallet, random);
    writeLine(io.stderr, `${EMOJI.alert} ${ADDRESS_MESSAGES.noBitcoinAddress(bitcoin.reason)}`, 'warning');
    return [address];
  }
  // Before the first touch: settings that cannot be read stop the command here.
  const { network } = (await settings.load()).bitcoin;
  io.stderr.write(`${ADDRESS_MESSAGES.networkNotice(network)}\n`);
  const address = await proveEthereumAddress(wallet, random);
  await proveBitcoinKey(bitcoin, io.stderr, random);
  return [address, p2wpkhAddress(bitcoin.publicKey, network)];
}
