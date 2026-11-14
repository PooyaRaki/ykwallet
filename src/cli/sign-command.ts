import { type Hex, isAddressEqual } from 'viem';
import { parseCliArguments } from './arguments.ts';
import { selectYubiKey } from './key-selection.ts';
import { enforceCardPolicy } from './card-policy-gate.ts';
import type { Transmit } from '../types/apdu.types.ts';
import { signSafeTxHash } from '../safe/safe-signer.ts';
import { EXIT_CODE, PIN_PROMPT } from './cli.constants.ts';
import type { SigningRequest } from '../types/safe.types.ts';
import type { CliArguments, CliDependencies, ProcessSignals } from '../types/cli.types.ts';
import { RawTerminal } from './raw-terminal.ts';
import { readMaskedInput } from './tty-input.ts';
import { toPrintable } from '../utils/printable.ts';
import { type SignalHandlers, createExitOnSignal, createSignalGuard, handOverSignals } from './signal-guard.ts';
import { InputCancelledError } from './input-cancelled-error.ts';
import { PW1_MAX_LENGTH } from '../openpgp/openpgp.constants.ts';
import { withYubiKeySession } from '../yubikey/yubikey.connection.ts';
import { DEFAULT_READER_TIMING } from '../yubikey/yubikey.constants.ts';
import { confirmSigningRequest } from './confirm.ts';
import { confirmPinTries } from './pin-tries.ts';
import { loadSigningRequest } from '../safe/safe-transaction.ts';
import { discoverYubiKeys, readKeyIdentity } from '../yubikey/yubikey.discovery.ts';
import type { AvailableYubiKey, KeyIdentity } from '../types/yubikey.types.ts';

/** What the signing session needs. */
interface SessionContext {
  readonly deps: CliDependencies;
  readonly terminal: RawTerminal;
  readonly key: AvailableYubiKey;
  readonly request: SigningRequest;
  readonly acceptInsecureCard: boolean;
}

/**
 * Checks that the card in the session is the one the user selected.
 *
 * @param key - Selected key.
 * @param identity - Identity read in the session.
 * @throws If the serial or the address differs.
 */
function assertSameKey(key: AvailableYubiKey, identity: KeyIdentity): void {
  if (identity.info.serial !== key.serial || !isAddressEqual(identity.address, key.address)) {
    throw new Error(
      `The YubiKey in reader "${key.readerName}" is not the one selected (serial or address changed); refusing to sign`,
    );
  }
}

/**
 * Flow steps 5–9 inside the exclusive session: re-check the key, apply the card policy, confirm, check the remaining
 * PIN tries, read the PIN, verify and sign.
 *
 * @param transmit - Card transport of the session.
 * @param context - Dependencies, chosen key, request and override flag.
 * @returns The signature.
 */
async function signInSession(transmit: Transmit, context: SessionContext): Promise<Hex> {
  const { deps, terminal, key, request } = context;
  const identity = await readKeyIdentity(transmit);
  assertSameKey(key, identity);
  enforceCardPolicy(identity.info, context.acceptInsecureCard, deps.stderr);
  await confirmSigningRequest(request, key, { terminal, stderr: deps.stderr });
  return await signSafeTxHash({
    transmit,
    hash: request.hash,
    signer: key.address,
    kdf: identity.info.kdf,
    readPin: async () => {
      await confirmPinTries(identity.info.pinTriesLeft, { terminal, stderr: deps.stderr });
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
 * Prints a failure as one printable line (messages may carry card, PC/SC or file text) and picks the exit code.
 *
 * @param error - What was thrown.
 * @param deps - Output streams.
 * @returns 130 for a cancelled prompt, 1 otherwise.
 */
function reportFailure(error: unknown, deps: CliDependencies): number {
  const message = toPrintable((error instanceof Error ? error.message : String(error)).replaceAll(/\s*\n\s*/gu, ' '));
  if (error instanceof InputCancelledError) {
    deps.stderr.write(`${message}\n`);
    return EXIT_CODE.CANCELLED;
  }
  deps.stderr.write(`Error: ${message}\n`);
  return EXIT_CODE.FAILURE;
}

/**
 * Wraps the process signal API so that exiting from a signal handler first restores the terminal.
 *
 * @param signals - The process signal API.
 * @param terminal - The raw terminal to restore.
 * @returns The wrapped API.
 */
function restoringTerminalOnExit(
  signals: ProcessSignals,
  terminal: RawTerminal,
): Pick<ProcessSignals, 'on' | 'removeListener' | 'exit'> {
  return {
    on: (signal, listener) => signals.on(signal, listener),
    removeListener: (signal, listener) => signals.removeListener(signal, listener),
    exit: (code) => {
      terminal.close();
      return signals.exit(code);
    },
  };
}

/** The raw terminal and the signal handlers of the interactive phase. */
interface InteractivePhase {
  readonly terminal: RawTerminal;
  /** Exit handlers active outside the card session (the session guard replaces them while it is open). */
  readonly interactiveSignals: SignalHandlers;
}

/**
 * Flow steps 2–10 with the terminal in raw mode: load the transaction file and compute its hash locally, discover and
 * select a key, then sign that hash in one exclusive session.
 *
 * @param deps - Dependencies.
 * @param args - Validated arguments.
 * @param phase - The raw terminal and the interactive signal handlers.
 * @returns The signature.
 */
async function signInteractively(deps: CliDependencies, args: CliArguments, phase: InteractivePhase): Promise<Hex> {
  const { terminal } = phase;
  const timing = deps.timing ?? DEFAULT_READER_TIMING;
  const request = await loadSigningRequest(args.transactionFile);
  const keys = await discoverYubiKeys(deps.createPcscContext, timing);
  const key = await selectYubiKey(keys, args.signer, { terminal, stderr: deps.stderr });
  const session = {
    createContext: deps.createPcscContext,
    readerName: key.readerName,
    timing,
    guard: handOverSignals(
      phase.interactiveSignals,
      createSignalGuard(restoringTerminalOnExit(deps.signals, terminal)),
    ),
  };
  return await withYubiKeySession(session, (connection) =>
    signInSession(connection.transmit, {
      deps,
      terminal,
      key,
      request,
      acceptInsecureCard: args.acceptInsecureCard,
    }),
  );
}

/**
 * The `bun sign` command: parse arguments, put the terminal in raw mode (failing fast without a TTY), load and
 * validate the Safe transaction file and compute its safeTxHash locally, discover and select a YubiKey, then in one
 * exclusive session re-check it, apply the card policy, show the decoded transaction and require `sign`, read the
 * PIN, verify, sign the computed hash and print the signature to stdout. The terminal stays in raw mode until the end, so
 * type-ahead is never echoed nor taken as an answer; Ctrl+C outside a prompt raises SIGINT. SIGINT/SIGTERM/SIGHUP
 * restore the terminal and exit 130/143/129 (inside the card session they reset the card first); stdin ending or
 * failing during a prompt fails the command with exit 1. Prompts, progress and
 * errors go to stderr; errors are a single `Error: <message>` line.
 *
 * @param deps - Arguments, terminal, output streams, signals and the PC/SC factory.
 * @returns The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runSignCommand(deps: CliDependencies): Promise<number> {
  try {
    const args = parseCliArguments(deps.args);
    const terminal = RawTerminal.open(deps.terminal, { onInterrupt: () => deps.signals.raise('SIGINT') });
    const interactiveSignals = createExitOnSignal(restoringTerminalOnExit(deps.signals, terminal));
    interactiveSignals.install();
    try {
      const signature = await signInteractively(deps, args, { terminal, interactiveSignals });
      deps.stdout.write(`${signature}\n`);
      return EXIT_CODE.SUCCESS;
    } finally {
      interactiveSignals.remove();
      terminal.close();
    }
  } catch (error) {
    return reportFailure(error, deps);
  }
}
