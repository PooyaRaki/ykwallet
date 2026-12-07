// The `yksafe sign` command. Read `runSignCommand` (at the bottom) first: it lists the whole flow, step by step.
import type { Hex } from 'viem';
import { RawTerminal } from '#src/terminal/raw-terminal.ts';
import { isSameKey } from '#src/features/common/same-key.ts';
import { EXIT_CODE } from '#src/terminal/terminal.constants.ts';
import { reportFailure } from '#src/terminal/report-failure.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { readKeyIdentity } from '#src/device/yubikey-discovery.ts';
import { signWithCard } from '#src/features/common/card-signer.ts';
import { SIGN_MESSAGES } from '#src/features/sign/sign.messages.ts';
import { parseCliArguments } from '#src/features/sign/arguments.ts';
import { withYubiKeySession } from '#src/device/yubikey-session.ts';
import { SIGN_COMMANDS } from '#src/protocol/apdu/apdu.constants.ts';
import { confirmSigningRequest } from '#src/features/sign/confirm.ts';
import { installSignalHandlers } from '#src/terminal/signal-guard.ts';
import { selectYubiKey } from '#src/features/common/key-selection.ts';
import type { InteractivePhase } from '#src/terminal/terminal.types.ts';
import { DEFAULT_READER_TIMING } from '#src/device/yubikey.constants.ts';
import type { CliDependencies } from '#src/features/common/common.types.ts';
import type { KeyIdentity, AvailableYubiKey } from '#src/device/yubikey.types.ts';
import { parseSigningRequest } from '#src/features/sign/safe/safe-transaction.ts';
import { warnAboutOldFirmware } from '#src/features/sign/old-firmware-warning.ts';
import type { CliArguments, SessionContext } from '#src/features/sign/sign.types.ts';
import { discoverCompliantYubiKeys } from '#src/features/common/card-policy-gate.ts';
import { announceTouch, readSigningPin } from '#src/features/common/signing-prompts.ts';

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
  if (!isSameKey(key, identity)) {
    throw new Error(SIGN_MESSAGES.keyChanged(key.readerName));
  }
}

/**
 * Steps 5 to 8 of {@link runSignCommand}, inside the exclusive card session.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SessionContext} context - The dependencies, terminal, selected key, request and override flag.
 *
 * @returns {Promise<Hex>} The 65-byte Safe signature.
 * @throws {Error} If the card changed, or any prompt or card command fails.
 */
async function signInSession(transmit: Transmit, context: SessionContext): Promise<Hex> {
  const { deps, terminal, key, request } = context;
  const io = { terminal, stderr: deps.stderr };

  const identity = await readKeyIdentity(transmit);
  assertSameKey(key, identity);
  await confirmSigningRequest(request, key, io);

  return await signWithCard({
    transmit,
    hash: request.hash,
    signer: key.address,
    kdf: identity.info.kdf,
    readPin: () => readSigningPin(identity.info.pinTriesLeft, io),
    observer: { onAwaitingTouch: () => announceTouch(deps.stderr) },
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
  const oldFirmware = args.acceptOldFirmware ? 'accept' : 'overridable';
  const keys = await discoverCompliantYubiKeys(deps.createPcscContext, timing, oldFirmware);
  const key = await selectYubiKey(keys, args.signer, { terminal, stderr: deps.stderr });
  warnAboutOldFirmware(key, deps.stderr);

  const session = {
    createContext: deps.createPcscContext,
    readerName: key.readerName,
    timing,
    allowlist: SIGN_COMMANDS,
    guard: phase.signalHandlers.guardSession,
  };
  return await withYubiKeySession(session, (connection) =>
    signInSession(connection.transmit, { deps, terminal, key, request }),
  );
}

/**
 * The `yksafe sign` command. The flow:
 *
 * 1. Parse the arguments, put the terminal in raw mode (fails at once without a TTY) and install the signal handlers.
 * 2. Validate the Safe transaction JSON and compute its safeTxHash locally. No card has been touched yet.
 * 3. Discover the connected YubiKeys, read-only, and apply the card policy to each: a card that breaks it (a blocked
 *    PIN included) is listed as unavailable; old firmware passes only with `--i-accept-old-firmware`.
 * 4. Pick one: the `--signer` match, or the user's choice; warn loudly if it has old firmware.
 * 5. Open one exclusive session to it and check it is still the same key.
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
    return reportFailure(error, deps.stderr);
  }
}
