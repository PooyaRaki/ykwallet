// The flow of `ykwallet address`: a proof that the wallet holds each key, then its address. It knows nothing of stdout.
import type { Hex } from 'viem';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { printableError } from '#src/shared/text/printable-error.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { CHALLENGE_BYTES } from '#src/modules/address/address.constants.ts';
import type { AddressWallet, ProvableBitcoinKey, ProvableEthereumKey } from '#src/core/wallet/wallet.types.ts';

/**
 * Proves the wallet holds its Ethereum key.
 *
 * @param {ProvableEthereumKey} key - The Ethereum key of the wallet.
 * @param {TextOutput} stderr - Where the proof is announced.
 * @param {RandomBytes} random - Source of the challenge.
 *
 * @returns {Promise<Hex>} The address the wallet proved it holds the key of.
 * @throws {Error} If the wallet cannot prove the key.
 */
async function proveEthereumAddress(key: ProvableEthereumKey, stderr: TextOutput, random: RandomBytes): Promise<Hex> {
  stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.ethereumProofNotice}\n`);
  await key.prove(bufferToHex(random(CHALLENGE_BYTES)));
  writeLine(stderr, `${EMOJI.success} ${ADDRESS_MESSAGES.ethereumProven}`, 'success');
  return key.address;
}

/**
 * Picks the network of the Bitcoin address: the one the settings name, or the default, with a warning, when they cannot
 * be used. The key is the same on every network, so a wrong guess costs a second look, never bitcoin.
 *
 * @param {AddressWallet} wallet - The wallet the command works with.
 *
 * @returns {Promise<BitcoinNetwork>} The network, already shown to the user.
 */
async function chooseNetwork({ settings, io }: AddressWallet): Promise<BitcoinNetwork> {
  let { network } = DEFAULT_SETTINGS.bitcoin;
  try {
    ({ network } = (await settings.load()).bitcoin);
  } catch (error) {
    writeLine(
      io.stderr,
      `${EMOJI.alert} ${ADDRESS_MESSAGES.defaultNetwork(network, printableError(error))}`,
      'warning',
    );
  }
  io.stderr.write(`${ADDRESS_MESSAGES.networkNotice(network)}\n`);
  return network;
}

/**
 * Proves the wallet holds its Bitcoin key.
 *
 * @param {ProvableBitcoinKey} key - The Bitcoin key of the wallet.
 * @param {AddressWallet} wallet - The wallet, whose settings name the network.
 * @param {RandomBytes} random - Source of the challenge.
 *
 * @returns {Promise<string>} The address the wallet proved it holds the key of.
 * @throws {Error} If the wallet cannot prove the key.
 */
async function proveBitcoinAddress(
  key: ProvableBitcoinKey,
  wallet: AddressWallet,
  random: RandomBytes,
): Promise<string> {
  const { stderr } = wallet.io;
  const network = await chooseNetwork(wallet);
  stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.bitcoinProofNotice}\n`);
  await key.prove(random(CHALLENGE_BYTES));
  writeLine(stderr, `${EMOJI.success} ${ADDRESS_MESSAGES.bitcoinProven}`, 'success');
  return p2wpkhAddress(key.publicKey, network);
}

/**
 * Proves the wallet holds its keys, one after the other. A wallet could report any address; signing a fresh random
 * challenge that matches it proves the key is really there. A key the wallet cannot use is left out, and a warning says
 * why. No server is contacted and nothing is saved.
 *
 * @param {AddressWallet} wallet - The wallet the command works with.
 * @param {RandomBytes} random - Source of the challenges, one per key.
 *
 * @returns {AsyncGenerator<string, void>} Each address once its key is proven: the Ethereum one, then the Bitcoin one.
 * @throws {Error} If the wallet cannot prove a key it has; the addresses given before that stand.
 */
export async function* proveAddresses(wallet: AddressWallet, random: RandomBytes): AsyncGenerator<string, void> {
  const { ethereum, bitcoin, io } = wallet;
  if (ethereum.available) {
    yield await proveEthereumAddress(ethereum, io.stderr, random);
  } else {
    writeLine(io.stderr, `${EMOJI.alert} ${ADDRESS_MESSAGES.noEthereumAddress(ethereum.reason)}`, 'warning');
  }
  if (bitcoin.available) {
    yield await proveBitcoinAddress(bitcoin, wallet, random);
  } else {
    writeLine(io.stderr, `${EMOJI.alert} ${ADDRESS_MESSAGES.noBitcoinAddress(bitcoin.reason)}`, 'warning');
  }
}
