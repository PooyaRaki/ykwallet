// The flow of `yksafe address`: a proof that the card holds the key, then its address. It knows nothing of stdout.
import type { Hex } from 'viem';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { CHALLENGE_BYTES } from '#src/modules/address/address.constants.ts';
import type { InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import type { AddressModuleDependencies } from '#src/modules/address/address.types.ts';

/**
 * Proves a YubiKey holds the key of its address, with the terminal already in raw mode. Reading the address needs no
 * PIN, so a card could report any address; signing a fresh random challenge that recovers to it proves the key is
 * really on the card. The flow:
 *
 * 1. Discover the connected YubiKeys, read-only, and apply the card policy to each, as `yksafe sign` does: a card
 *    that breaks it (a blocked PIN or old firmware included) is listed as unavailable and cannot be chosen.
 * 2. Pick one: the user's choice, or the only one once confirmed.
 * 3. Open one exclusive session to it and check it is still the same key.
 * 4. Show the PIN tries left, read the user PIN and verify it.
 * 5. Sign 32 random bytes (the card waits for a touch), check the signature recovers to the address, and close the
 *    session with a card reset.
 *
 * The session may send only what `yksafe sign` may: it never writes to the card.
 *
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 * @param {AddressModuleDependencies} deps - The streams, the YubiKey module and the random source.
 *
 * @returns {Promise<Hex>} The address the card proved it holds the key of.
 * @throws {Error} If no key is chosen, the card changed, the PIN is refused, a card command fails, or the signature
 * does not recover to the address.
 */
export async function proveAddress(phase: InteractivePhase, deps: AddressModuleDependencies): Promise<Hex> {
  const { yubiKey } = deps;
  const io = { terminal: phase.terminal, stderr: deps.stderr };

  const keys = await yubiKey.discoverCompliant('refuse');
  const key = await yubiKey.select(keys, undefined, io);

  const access = { allowlist: SIGN_COMMANDS, guard: phase.signalHandlers.guardSession };
  return await yubiKey.withVerifiedSession(key, access, async (transmit, identity) => {
    io.stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.proofNotice}\n`);
    const hash = bufferToHex(deps.random(CHALLENGE_BYTES));
    await yubiKey.signWithPin({ transmit, identity, hash, io });
    io.stderr.write(`${painterFor(io.stderr)(`${EMOJI.success} ${ADDRESS_MESSAGES.proven}`, 'success')}\n`);
    return identity.address;
  });
}
