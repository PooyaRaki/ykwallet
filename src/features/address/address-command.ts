// The `yksafe address` command. Read `runAddressCommand` (at the bottom) first: it lists the whole flow, step by step.
import type { Hex } from 'viem';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { RawTerminal } from '#src/terminal/raw-terminal.ts';
import { isSameKey } from '#src/features/common/same-key.ts';
import { EXIT_CODE } from '#src/terminal/terminal.constants.ts';
import { reportFailure } from '#src/terminal/report-failure.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { readKeyIdentity } from '#src/device/yubikey-discovery.ts';
import { signWithCard } from '#src/features/common/card-signer.ts';
import { withYubiKeySession } from '#src/device/yubikey-session.ts';
import { SIGN_COMMANDS } from '#src/protocol/apdu/apdu.constants.ts';
import { installSignalHandlers } from '#src/terminal/signal-guard.ts';
import { selectYubiKey } from '#src/features/common/key-selection.ts';
import type { InteractivePhase } from '#src/terminal/terminal.types.ts';
import { DEFAULT_READER_TIMING } from '#src/device/yubikey.constants.ts';
import { ADDRESS_MESSAGES } from '#src/features/address/address.messages.ts';
import { CHALLENGE_BYTES } from '#src/features/address/address.constants.ts';
import { discoverCompliantYubiKeys } from '#src/features/common/card-policy-gate.ts';
import { announceTouch, readSigningPin } from '#src/features/common/signing-prompts.ts';
import type { AddressDependencies, AddressSessionContext } from '#src/features/address/address.types.ts';

/**
 * Refuses any argument: the command takes none (the router answers `-h` and `--help` before it runs).
 *
 * @param {readonly string[]} args - Arguments after `address`.
 *
 * @throws {Error} If any argument was given (the message includes the usage line).
 */
function refuseArguments(args: readonly string[]): void {
  if (args.length > 0) {
    throw new Error(ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage));
  }
}

/**
 * Steps 4 to 6 of {@link runAddressCommand}, inside the exclusive card session.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {AddressSessionContext} context - The dependencies, terminal and selected key.
 *
 * @returns {Promise<Hex>} The address the card proved it holds the key of.
 * @throws {Error} If the card changed, the PIN is refused, a card command fails, or the signature does not recover to
 * the address.
 */
async function proveInSession(transmit: Transmit, context: AddressSessionContext): Promise<Hex> {
  const { deps, io, key } = context;

  const identity = await readKeyIdentity(transmit);
  if (!isSameKey(key, identity)) {
    throw new Error(ADDRESS_MESSAGES.keyChanged(key.readerName));
  }
  io.stderr.write(`${EMOJI.key} ${ADDRESS_MESSAGES.proofNotice}\n`);

  await signWithCard({
    transmit,
    hash: bufferToHex(deps.random(CHALLENGE_BYTES)),
    signer: identity.address,
    kdf: identity.info.kdf,
    readPin: () => readSigningPin(identity.info.pinTriesLeft, io),
    observer: { onAwaitingTouch: () => announceTouch(io.stderr) },
  });
  io.stderr.write(`${painterFor(io.stderr)(`${EMOJI.success} ${ADDRESS_MESSAGES.proven}`, 'success')}\n`);
  return identity.address;
}

/**
 * Steps 2 to 6 of {@link runAddressCommand}, with the terminal in raw mode.
 *
 * @param {AddressDependencies} deps - PC/SC, streams, signals, timing and the random source.
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 *
 * @returns {Promise<Hex>} The proven address.
 * @throws {Error} If no key is chosen, or the proof fails.
 */
async function proveInteractively(deps: AddressDependencies, phase: InteractivePhase): Promise<Hex> {
  const io = { terminal: phase.terminal, stderr: deps.stderr };
  const timing = deps.timing ?? DEFAULT_READER_TIMING;

  const keys = await discoverCompliantYubiKeys(deps.createPcscContext, timing, 'refuse');
  const key = await selectYubiKey(keys, undefined, io);

  const session = {
    createContext: deps.createPcscContext,
    readerName: key.readerName,
    timing,
    allowlist: SIGN_COMMANDS,
    guard: phase.signalHandlers.guardSession,
  };
  return await withYubiKeySession(session, (connection) => proveInSession(connection.transmit, { deps, io, key }));
}

/**
 * The `yksafe address` command: prints the signer address of a YubiKey after the card proves it holds the key.
 * Reading the address needs no PIN, so a card could report any address; signing a fresh random challenge that
 * recovers to it proves the key is really on the card. The flow:
 *
 * 1. Refuse any argument, put the terminal in raw mode (fails at once without a TTY) and install the signal handlers.
 * 2. Discover the connected YubiKeys, read-only, and apply the card policy to each, as `yksafe sign` does: a card
 *    that breaks it (a blocked PIN or old firmware included) is listed as unavailable and cannot be chosen.
 * 3. Pick one: the user's choice, or the only one once confirmed.
 * 4. Open one exclusive session to it and check it is still the same key.
 * 5. Show the PIN tries left, read the user PIN and verify it.
 * 6. Sign 32 random bytes (the card waits for a touch), check the signature recovers to the address, and close the
 *    session with a card reset.
 * 7. Print the address to stdout.
 *
 * The session may send only what `yksafe sign` may: it never writes to the card. Prompts, progress and errors go to
 * stderr; an error is one `Error: …` line. SIGINT, SIGTERM and SIGHUP restore the terminal (and reset the card inside
 * the session) and exit 130, 143 and 129.
 *
 * @param {AddressDependencies} deps - PC/SC, arguments, streams, signals, timing and the random source.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runAddressCommand(deps: AddressDependencies): Promise<number> {
  try {
    refuseArguments(deps.args);
    const terminal = RawTerminal.open(deps.terminal, { onInterrupt: () => deps.signals.raise('SIGINT') });
    const signalHandlers = installSignalHandlers(deps.signals, () => terminal.close());
    try {
      const address = await proveInteractively(deps, { terminal, signalHandlers });
      deps.stdout.write(`${address}\n`);
      return EXIT_CODE.SUCCESS;
    } finally {
      signalHandlers.remove();
      terminal.close();
    }
  } catch (error) {
    return reportFailure(error, deps.stderr);
  }
}
