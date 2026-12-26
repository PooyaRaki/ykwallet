// The flow of `ykwallet address`: a proof that the wallet holds the key, then its address. It knows nothing of stdout.
import type { Hex } from 'viem';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { AddressWallet } from '#src/core/wallet/wallet.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { CHALLENGE_BYTES } from '#src/modules/address/address.constants.ts';

/**
 * Proves the wallet holds the key of its address. A wallet could report any address; signing a fresh random challenge
 * that recovers to it proves the key is really there.
 *
 * @param {AddressWallet} wallet - The wallet the command works with.
 * @param {RandomBytes} random - Source of the challenge.
 *
 * @returns {Promise<Hex>} The address the wallet proved it holds the key of.
 * @throws {Error} If the wallet cannot prove its address.
 */
export async function proveAddress(wallet: AddressWallet, random: RandomBytes): Promise<Hex> {
  const { stderr } = wallet.io;
  stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.proofNotice}\n`);
  await wallet.prove(bufferToHex(random(CHALLENGE_BYTES)));
  writeLine(stderr, `${EMOJI.success} ${ADDRESS_MESSAGES.proven}`, 'success');
  return wallet.address;
}
