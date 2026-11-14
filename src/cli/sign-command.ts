// The `bun sign` command. Read `runSignCommand` (at the bottom) first: it lists the whole flow, step by step.
import { type Hex, isAddressEqual } from 'viem';
import { parseCliArguments } from '#src/cli/arguments.ts';
import { selectYubiKey } from '#src/cli/key-selection.ts';
import { enforceCardPolicy } from '#src/cli/card-policy-gate.ts';
import type { Transmit } from '#src/types/apdu.types.ts';
import { signSafeTxHash } from '#src/safe/safe-signer.ts';
import { EXIT_CODE, PIN_PROMPT } from '#src/cli/cli.constants.ts';
import type { CliArguments, CliDependencies, SessionContext, InteractivePhase } from '#src/types/cli.types.ts';
import { RawTerminal } from '#src/cli/raw-terminal.ts';
import { readMaskedInput } from '#src/cli/tty-input.ts';
import { toPrintable } from '#src/utils/text/printable.ts';
import { errorMessage } from '#src/utils/text/error-message.ts';
import { installSignalHandlers } from '#src/cli/signal-guard.ts';
import { InputCancelledError } from '#src/cli/input-cancelled-error.ts';
import { SIGN_COMMANDS } from '#src/apdu/apdu.constants.ts';
import { PW1_MAX_LENGTH } from '#src/openpgp/openpgp.constants.ts';
import { withYubiKeySession } from '#src/yubikey/yubikey.session.ts';
import { DEFAULT_READER_TIMING } from '#src/yubikey/yubikey.constants.ts';
import { confirmSigningRequest } from '#src/cli/confirm.ts';
import { confirmPinTries } from '#src/cli/pin-tries.ts';
import { parseSigningRequest } from '#src/safe/safe-transaction.ts';
import { discoverYubiKeys, readKeyIdentity } from '#src/yubikey/yubikey.discovery.ts';
import type { AvailableYubiKey, KeyIdentity } from '#src/types/yubikey.types.ts';

/**
 * Checks that the card in the session is the one the user selected during discovery (it could have been swapped in
 * between).
 *
 * @param {AvailableYubiKey} key - The key selected during discovery.
 * @param {KeyIdentity} identity - What the card in the session reports.
 *
 * @throws {Error} If the serial or the address differs.
 */
function assertSameKey(key: AvailableYubiKey, identity: KeyIdentity): void {
  if (identity.info.serial !== key.serial || !isAddressEqual(identity.address, key.address)) {
    throw new Error(
      `The YubiKey in reader "${key.readerName}" is not the one selected (serial or address changed); refusing to sign`,
    );
  }
}

/**
 * Steps 5 to 8 of {@link runSignCommand}, inside the exclusive card session.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SessionContext} context - The dependencies, terminal, selected key, request and override flag.
 *
 * @returns {Promise<Hex>} The 65-byte Safe signature.
 * @throws {Error} If the card changed, violates the policy, or any prompt or card command fails.
 */
async function signInSession(transmit: Transmit, context: SessionContext): Promise<Hex> {
  const { deps, terminal, key, request } = context;
  const io = { terminal, stderr: deps.stderr };

  const identity = await readKeyIdentity(transmit);
  assertSameKey(key, identity);
  enforceCardPolicy(identity.info, context.acceptInsecureCard, deps.stderr);
  await confirmSigningRequest(request, key, io);

  return await signSafeTxHash({
    transmit,
    hash: request.hash,
    signer: key.address,
    kdf: identity.info.kdf,
    readPin: async () => {
      await confirmPinTries(identity.info.pinTriesLeft, io);
      return await readMaskedInput(terminal, deps.stderr, {
        prompt: PIN_PROMPT,
        label: 'PIN',
        maxBytes: PW1_MAX_LENGTH,
      });
    },
    observer: { onAwaitingTouch: () => deps.stderr.write('Touch your YubiKey…\n') },
  });
}

/**
 * Steps 2 to 8 of {@link runSignCommand}, with the terminal in raw mode.
 *
 * @param {CliDependencies} deps - PC/SC, streams, signals and timing.
 * @param {CliArguments} args - The parsed command-line arguments.
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 *
 * @returns {Promise<Hex>} The 65-byte Safe signature.
 * @throws {Error} If the transaction is invalid, no key is chosen, or signing fails.
 */
async function signInteractively(deps: CliDependencies, args: CliArguments, phase: InteractivePhase): Promise<Hex> {
  const { terminal } = phase;
  const timing = deps.timing ?? DEFAULT_READER_TIMING;

  const request = parseSigningRequest(args.transactionJson);
  const keys = await discoverYubiKeys(deps.createPcscContext, timing);
  const key = await selectYubiKey(keys, args.signer, { terminal, stderr: deps.stderr });

  const session = {
    createContext: deps.createPcscContext,
    readerName: key.readerName,
    timing,
    allowlist: SIGN_COMMANDS,
    guard: phase.signalHandlers.guardSession,
  };
  return await withYubiKeySession(session, (connection) =>
    signInSession(connection.transmit, { deps, terminal, key, request, acceptInsecureCard: args.acceptInsecureCard }),
  );
}

/**
 * Prints a failure as one printable line (messages may carry card, PC/SC or transaction text) and picks the exit code.
 *
 * @param {unknown} error - Whatever was thrown.
 * @param {CliDependencies} deps - Provides the stderr stream.
 *
 * @returns {number} 130 for a cancelled prompt, 1 otherwise.
 */
function reportFailure(error: unknown, deps: CliDependencies): number {
  const message = toPrintable(errorMessage(error).replaceAll(/\s*\n\s*/gu, ' '));
  if (error instanceof InputCancelledError) {
    deps.stderr.write(`${message}\n`);
    return EXIT_CODE.CANCELLED;
  }
  deps.stderr.write(`Error: ${message}\n`);
  return EXIT_CODE.FAILURE;
}

/**
 * The `bun sign` command. The flow:
 *
 * 1. Parse the arguments, put the terminal in raw mode (fails at once without a TTY) and install the signal handlers.
 * 2. Validate the Safe transaction JSON and compute its safeTxHash locally. No card has been touched yet.
 * 3. Discover the connected YubiKeys, read-only.
 * 4. Pick one: the `--signer` match, or the user's choice.
 * 5. Open one exclusive session to it, check it is still the same key and apply the card policy.
 * 6. Show the decoded transaction and require the user to type `sign`.
 * 7. Show the PIN tries left, read the PIN and verify it.
 * 8. Sign the locally computed hash (the card waits for a touch), and close the session with a card reset.
 * 9. Print the signature to stdout.
 *
 * The terminal stays in raw mode until the end, so type-ahead is never echoed nor taken as an answer; Ctrl+C outside a
 * prompt raises SIGINT. SIGINT, SIGTERM and SIGHUP restore the terminal and exit 130, 143 and 129 (inside the card
 * session they reset the card first). Prompts, progress and errors go to stderr; an error is one `Error: …` line.
 *
 * @param {CliDependencies} deps - PC/SC, arguments, streams, signals and timing.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runSignCommand(deps: CliDependencies): Promise<number> {
  try {
    const args = parseCliArguments(deps.args);
    const terminal = RawTerminal.open(deps.terminal, { onInterrupt: () => deps.signals.raise('SIGINT') });
    const signalHandlers = installSignalHandlers(deps.signals, () => terminal.close());
    try {
      const signature = await signInteractively(deps, args, { terminal, signalHandlers });
      deps.stdout.write(`${signature}\n`);
      return EXIT_CODE.SUCCESS;
    } finally {
      signalHandlers.remove();
      terminal.close();
    }
  } catch (error) {
    return reportFailure(error, deps);
  }
}
