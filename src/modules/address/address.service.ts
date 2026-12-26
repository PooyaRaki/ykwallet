// The flow of `ykwallet address`: a proof that the card holds the key, then its address. It knows nothing of stdout.
import type { Hex } from 'viem';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { ProofAccess } from '#src/core/guard/guard.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { CHALLENGE_BYTES } from '#src/modules/address/address.constants.ts';

/**
 * Proves the unlocked YubiKey holds the key of its address. A card could report any address; signing a fresh random
 * challenge that recovers to it proves the key is really on the card. The PIN that unlocked the card covers this one
 * signature, and the card waits for a touch.
 *
 * @param {ProofAccess} access - The unlocked YubiKey and the terminal.
 * @param {RandomBytes} random - Source of the challenge.
 *
 * @returns {Promise<Hex>} The address the card proved it holds the key of.
 * @throws {Error} If a card command fails, or the signature does not recover to the address.
 */
export async function proveAddress(access: ProofAccess, random: RandomBytes): Promise<Hex> {
  const { stderr } = access.io;
  stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.proofNotice}\n`);
  await access.sign(bufferToHex(random(CHALLENGE_BYTES)));
  writeLine(stderr, `${EMOJI.success} ${ADDRESS_MESSAGES.proven}`, 'success');
  return access.key.address;
}
