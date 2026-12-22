// The flow of `ykwallet btc address`: a proof that the card holds the Bitcoin key, then its address. No stdout here.
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { BITCOIN_SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import type { InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import { CHALLENGE_BYTES } from '#src/modules/btc/address/address.constants.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import type { BtcAddressModuleDependencies } from '#src/modules/btc/address/address.types.ts';

/**
 * Proves a YubiKey holds the key of its Bitcoin address, with the terminal already in raw mode. Reading the key needs
 * no PIN, so a card could report any key; signing a fresh random challenge that verifies against it proves the key is
 * really on the card. The flow:
 *
 * 1. Load the configuration and name the Bitcoin network on stderr.
 * 2. Discover the connected YubiKeys, read-only, and apply the Bitcoin card policy to each: a card that breaks it, or
 *    has no key in the authentication slot, is listed as unavailable.
 * 3. Pick one: the user's choice, or the only one once confirmed.
 * 4. Open one exclusive session to it (Bitcoin signing allowlist) and check it is still the same key.
 * 5. Read and verify the user PIN, then sign 32 random bytes (the card waits for a touch); the signature must verify.
 *
 * No server is contacted and nothing is written to the card.
 *
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 * @param {BtcAddressModuleDependencies} deps - The streams, the YubiKey and config modules, and the random source.
 *
 * @returns {Promise<string>} The address the card proved it holds the key of.
 * @throws {Error} If the configuration is invalid, no key is chosen, the card changed, the PIN is refused, a card
 * command fails, or the signature does not verify.
 */
export async function proveBitcoinAddress(
  phase: InteractivePhase,
  deps: BtcAddressModuleDependencies,
): Promise<string> {
  const { yubiKey } = deps;
  const io = { terminal: phase.terminal, stderr: deps.stderr };
  const { network } = (await deps.config.load({ io, guard: phase.signalHandlers.guardSession })).bitcoin;
  io.stderr.write(`${BTC_TX_MESSAGES.networkNotice(network)}\n`);

  const keys = await yubiKey.discoverBitcoin('refuse', network);
  const key = await yubiKey.select(keys, undefined, io);

  const access = { allowlist: BITCOIN_SIGN_COMMANDS, guard: phase.signalHandlers.guardSession };
  return await yubiKey.withVerifiedBitcoinSession(key, access, async (transmit, identity) => {
    io.stderr.write(`${EMOJI.key} ${BTC_ADDRESS_MESSAGES.proofNotice}\n`);
    await yubiKey.signDigestsWithPin({ transmit, identity, digests: [deps.random(CHALLENGE_BYTES)], io });
    writeLine(io.stderr, `${EMOJI.success} ${BTC_ADDRESS_MESSAGES.proven}`, 'success');
    return key.address;
  });
}
