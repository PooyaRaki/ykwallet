// The flow of `ykwallet safe sign`, from the transaction to the signature, then the offer to push it. It knows nothing of
// arguments or stdout.
import { drawBox } from '#src/core/terminal/layout.ts';
import { toPrintable } from '#src/shared/text/printable.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import { MIN_SAFE_FIRMWARE } from '#src/core/card/card.constants.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import type { AvailableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type { SigningRequest } from '#src/modules/safe/sign/safe/safe.types.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { askTransactionSource } from '#src/modules/safe/sign/builder/transaction-builder.ts';
import { postUpstreamSignature, fetchUpstreamTransaction } from '#src/modules/safe/api/upstream.ts';
import { describeTransaction, renderTransactionReport } from '#src/modules/safe/sign/safe/transaction-display.ts';
import type {
  CliArguments,
  SignedTransaction,
  TransactionSource,
  SignModuleDependencies,
} from '#src/modules/safe/sign/sign.types.ts';
import type {
  PromptIo,
  TerminalIo,
  TextOutput,
  SessionGuard,
  PromptContext,
  InteractivePhase,
} from '#src/core/terminal/terminal.types.ts';

/**
 * Prints a loud warning box when the chosen key has firmware older than 5.7.0 (EUCLEAK). Such a key is only offered
 * when `--i-accept-old-firmware` was given: the card policy refuses it at discovery otherwise.
 *
 * @param {AvailableYubiKey} key - The chosen key.
 * @param {TextOutput} stderr - Where the warning is printed.
 */
function warnAboutOldFirmware(key: AvailableYubiKey, stderr: TextOutput): void {
  if (!isVersionOlderThan(key.firmwareVersion, MIN_SAFE_FIRMWARE)) {
    return;
  }
  stderr.write(
    drawBox(
      [SIGN_MESSAGES.oldFirmwareWarning],
      { title: `${EMOJI.alert} ${SIGN_MESSAGES.warningTitle}`, role: 'danger' },
      painterFor(stderr),
    ),
  );
}

/**
 * Words the warning for a push that did not happen: skipped at a question, or failed.
 *
 * @param {unknown} error - Why the push did not happen.
 * @param {string} retry - The `ykwallet safe push` command to retry with.
 *
 * @returns {string} The warning, on one line.
 */
function pushWarning(error: unknown, retry: string): string {
  const wasSkipped = error instanceof InvalidAnswerError || error instanceof InputCancelledError;
  const reason = toPrintable(errorMessage(error).replaceAll(/\s*\n\s*/gu, ' '));
  return wasSkipped ? SIGN_MESSAGES.notPushed(retry) : SIGN_MESSAGES.pushFailed(reason, retry);
}

/**
 * Gets the transaction JSON: as given, built by the user (asked how first), or fetched from the Transaction Service in
 * online mode, which checks it hashes to the hash asked for (see `fetchUpstreamTransaction`).
 *
 * @param {TransactionSource} source - The JSON, the hash and chain to fetch, or nothing yet.
 * @param {SignModuleDependencies} deps - The configuration and the network.
 * @param {TerminalIo} io - The terminal and stderr, to ask how to give the transaction or for a missing service.
 * @param {SessionGuard} guard - The phase's session guard, for the card that unlocks an encrypted configuration.
 *
 * @returns {Promise<string>} The transaction JSON, still to be validated by `parseSigningRequest`.
 * @throws {Error} In offline mode for a hash, if the configuration is invalid, or the transaction cannot be fetched or
 * is refused.
 */
async function transactionJson(
  source: TransactionSource,
  deps: SignModuleDependencies,
  io: TerminalIo,
  guard: SessionGuard,
): Promise<string> {
  if (source.kind === 'ask') {
    return await transactionJson(await askTransactionSource(io, deps.config, guard), deps, io, guard);
  }
  if (source.kind === 'json') {
    return source.json;
  }
  const upstream = { config: deps.config, http: deps.http, prompts: { io, guard } };
  return JSON.stringify(await fetchUpstreamTransaction(upstream, source.request));
}

/**
 * Unlocks an encrypted configuration before anything else, so its PIN is typed first and never mistaken for the
 * signing PIN asked after the review. A plain configuration is left alone: signing a given JSON needs none.
 *
 * @param {SignModuleDependencies} deps - The configuration.
 * @param {PromptContext} prompts - The open interactive phase, for the card PIN.
 *
 * @returns {Promise<string | undefined>} The serial of the card holding the configuration key; `undefined` when plain.
 * @throws {Error} If the card is missing, the PIN is wrong, or the file does not match the card.
 */
async function unlockConfig(deps: SignModuleDependencies, prompts: PromptContext): Promise<string | undefined> {
  const state = await deps.config.state();
  if (state.kind === 'plain') {
    return undefined;
  }
  await deps.config.load(prompts);
  return state.card;
}

/**
 * Checks the card chosen to sign: refuses one other than the card holding the configuration key (one card per
 * configuration for now), then warns loudly if its firmware is old.
 *
 * @param {AvailableYubiKey} key - The card chosen to sign.
 * @param {string | undefined} configCard - The serial of the configuration card; `undefined` when plain.
 * @param {TextOutput} stderr - Where the warning goes.
 *
 * @throws {Error} `SIGN_MESSAGES.signerNotConfigCard` if the serials differ.
 */
function checkSigner(key: AvailableYubiKey, configCard: string | undefined, stderr: TextOutput): void {
  if (configCard !== undefined && key.serial !== configCard) {
    throw new Error(SIGN_MESSAGES.signerNotConfigCard(configCard));
  }
  warnAboutOldFirmware(key, stderr);
}

/**
 * Shows what is about to be signed — the decoded transaction, the locally computed safeTxHash, the
 * signer and the warnings — and requires the user to type exactly `sign`, before any PIN prompt.
 *
 * @param {SigningRequest} request - The validated transaction and its locally computed hash.
 * @param {AvailableYubiKey} key - The selected signing key; its address is shown as the signer.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} "Signing aborted by user" on any other prefix of `sign`, and "Invalid Confirmation" on anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmSigningRequest(
  request: SigningRequest,
  key: AvailableYubiKey,
  io: PromptIo,
): Promise<void> {
  io.stderr.write(renderTransactionReport(describeTransaction(request, key.address), painterFor(io.stderr)));
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: SIGN_MESSAGES.confirmPrompt,
    label: SIGN_MESSAGES.confirmLabel,
    validAnswers: [SIGN_MESSAGES.confirmAnswer],
  });
  if (answer !== SIGN_MESSAGES.confirmAnswer) {
    throw new Error(SIGN_MESSAGES.signingAborted);
  }
}

/**
 * Signs a Safe transaction with a YubiKey, with the terminal already in raw mode. The flow:
 *
 * 0. Unlock an encrypted configuration: its card and PIN (the first of two PIN entries).
 * 1. Take the transaction JSON, have the user build it, or fetch it by its hash from the Transaction Service. Validate it
 *    and compute its safeTxHash locally. No card has been touched yet, but the configuration's.
 * 2. Discover the connected YubiKeys, read-only, and apply the card policy to each: a card that breaks it (a blocked
 *    PIN included) is listed as unavailable; old firmware passes only with `--i-accept-old-firmware`.
 * 3. Pick one: the `--signer` match, or the user's choice; refuse it if it is not the configuration's card; warn loudly
 *    if it has old firmware.
 * 4. Open one exclusive session to it and check it is still the same key.
 * 5. Show the decoded transaction and require the user to type `sign`.
 * 6. Show the PIN tries left, read the PIN and verify it.
 * 7. Sign the locally computed hash (the card waits for a touch), and close the session with a card reset.
 *
 * @param {CliArguments} args - The parsed command-line arguments.
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 * @param {SignModuleDependencies} deps - The streams, the YubiKey module, the configuration and the network.
 *
 * @returns {Promise<SignedTransaction>} The safeTxHash and the 65-byte Safe signature.
 * @throws {Error} If the transaction cannot be fetched or is invalid, no key is chosen, the card changed, or signing
 * fails.
 */
export async function signTransaction(
  args: CliArguments,
  phase: InteractivePhase,
  deps: SignModuleDependencies,
): Promise<SignedTransaction> {
  const io = { terminal: phase.terminal, stderr: deps.stderr };
  const prompts = { io, guard: phase.signalHandlers.guardSession };

  const configCard = await unlockConfig(deps, prompts);
  const request = parseSigningRequest(await transactionJson(args.source, deps, io, prompts.guard));
  const keys = await deps.yubiKey.discoverCompliant(args.acceptOldFirmware ? 'accept' : 'overridable');
  const key = await deps.yubiKey.select(keys, args.signer, io);
  checkSigner(key, configCard, deps.stderr);

  const access = { allowlist: SIGN_COMMANDS, guard: prompts.guard };
  const signature = await deps.yubiKey.withVerifiedSession(key, access, async (transmit, identity) => {
    await confirmSigningRequest(request, key, io);
    return await deps.yubiKey.signWithPin({ transmit, identity, hash: request.hash, io });
  });
  return { safeTxHash: request.hash, signature };
}

/**
 * Offers to add the signature to the Queue Service, once the card session is closed and the signature printed; the
 * answer defaults to no, which ends the command. In offline mode a yes is refused with the command that goes online, and
 * a Queue Service not set yet is asked for. A failed push is a warning naming the `ykwallet safe push` command to retry with,
 * not an error: the signature is already printed. So is an answer that is neither yes nor no, and Ctrl+C or Ctrl+D at
 * a question, which skip the push.
 *
 * @param {SignedTransaction} signed - The safeTxHash and the signature.
 * @param {PromptContext} prompts - The terminal, stderr and the phase's session guard (for an encrypted configuration).
 * @param {SignModuleDependencies} deps - The configuration and the network.
 *
 */
export async function offerPush(
  signed: SignedTransaction,
  prompts: PromptContext,
  deps: SignModuleDependencies,
): Promise<void> {
  const { io } = prompts;
  const retry = SIGN_MESSAGES.pushCommand(signed.safeTxHash, signed.signature);
  try {
    if (!(await isAnsweredYes(SIGN_MESSAGES.pushQuestion, false, io))) {
      return;
    }
    const upstream = { config: deps.config, http: deps.http, prompts };
    const owners: readonly string[] = await postUpstreamSignature(upstream, signed);
    for (const owner of owners) {
      writeLine(io.stderr, `${EMOJI.success} ${SIGN_MESSAGES.pushed(owner)}`, 'success');
    }
  } catch (error) {
    writeLine(io.stderr, `${EMOJI.alert} ${pushWarning(error, retry)}`, 'warning');
  }
}
