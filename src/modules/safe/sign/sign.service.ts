// The flow of `ykwallet safe sign`, from the transaction to the signature, then the offer to push it. It knows nothing of
// arguments or stdout.
import { drawBox } from '#src/core/terminal/layout.ts';
import { toPrintable } from '#src/shared/text/printable.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import { MIN_SAFE_FIRMWARE } from '#src/core/card/card.constants.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import type { AvailableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type { CardAccess, SignerAccess } from '#src/core/guard/guard.types.ts';
import type { SigningRequest } from '#src/modules/safe/sign/safe/safe.types.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import type { PromptIo, TextOutput } from '#src/core/terminal/terminal.types.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { askTransactionSource } from '#src/modules/safe/sign/builder/transaction-builder.ts';
import { postUpstreamSignature, fetchUpstreamTransaction } from '#src/modules/safe/api/upstream.ts';
import { describeTransaction, renderTransactionReport } from '#src/modules/safe/sign/safe/transaction-display.ts';
import type {
  SignedTransaction,
  TransactionSource,
  SignModuleDependencies,
} from '#src/modules/safe/sign/sign.types.ts';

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
 * Gets the transaction JSON: as given, built by the user (asked how first), or fetched from the Transaction Service,
 * which checks it hashes to the hash asked for (see `fetchUpstreamTransaction`).
 *
 * @param {TransactionSource} source - The JSON, the hash and chain to fetch, or nothing yet.
 * @param {CardAccess} access - The unlocked YubiKey and the terminal, to ask how to give the transaction or for a
 * missing service.
 * @param {SignModuleDependencies} deps - The configuration and the network.
 *
 * @returns {Promise<string>} The transaction JSON, still to be validated by `parseSigningRequest`.
 * @throws {Error} If the configuration is invalid, or the transaction cannot be fetched or is refused.
 */
async function transactionJson(
  source: TransactionSource,
  access: CardAccess,
  deps: SignModuleDependencies,
): Promise<string> {
  if (source.kind === 'ask') {
    return await transactionJson(await askTransactionSource(access.io), access, deps);
  }
  if (source.kind === 'json') {
    return source.json;
  }
  const upstream = { config: deps.config, http: deps.http, access };
  return JSON.stringify(await fetchUpstreamTransaction(upstream, source.request));
}

/**
 * Shows what is about to be signed — the decoded transaction, the locally computed safeTxHash, the
 * signer and the warnings — and requires the user to type exactly `sign`, before the PIN that signs.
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
 * Signs a Safe transaction with the unlocked YubiKey. The flow:
 *
 * 1. Open the configuration: a file that is refused stops here, before anything is shown to sign.
 * 2. Take the transaction JSON, have the user build it, or fetch it by its hash from the Transaction Service. Validate it
 *    and compute its safeTxHash locally.
 * 3. Warn loudly if the key has old firmware.
 * 4. Lock the card, show the decoded transaction and require the user to type `sign`.
 * 5. Verify the user PIN again and sign the locally computed hash (the card waits for a touch).
 *
 * @param {TransactionSource} source - Where the transaction comes from.
 * @param {SignerAccess} access - The unlocked YubiKey and the terminal.
 * @param {SignModuleDependencies} deps - The configuration and the network.
 *
 * @returns {Promise<SignedTransaction>} The safeTxHash and the 65-byte Safe signature.
 * @throws {Error} If the configuration is refused, the transaction cannot be fetched or is invalid, the card changed, or
 * signing fails.
 */
export async function signTransaction(
  source: TransactionSource,
  access: SignerAccess,
  deps: SignModuleDependencies,
): Promise<SignedTransaction> {
  const { io, key } = access;
  await deps.config.load(access.configSlot);
  const request = parseSigningRequest(await transactionJson(source, access, deps));
  warnAboutOldFirmware(key, io.stderr);
  const signature = await access.reviewAndSign(request.hash, () => confirmSigningRequest(request, key, io));
  return { safeTxHash: request.hash, signature };
}

/**
 * Offers to add the signature to the Queue Service, once the signature is printed; the answer defaults to no, which ends
 * the command. After a yes, a Queue Service not set yet is asked for. A failed push is a warning naming the
 * `ykwallet safe push` command to retry with, not an error: the signature is already printed. So is an answer that is
 * neither yes nor no, and Ctrl+C or Ctrl+D at a question, which skip the push.
 *
 * @param {SignedTransaction} signed - The safeTxHash and the signature.
 * @param {CardAccess} access - The unlocked YubiKey and the terminal.
 * @param {SignModuleDependencies} deps - The configuration and the network.
 */
export async function offerPush(
  signed: SignedTransaction,
  access: CardAccess,
  deps: SignModuleDependencies,
): Promise<void> {
  const { io } = access;
  const retry = SIGN_MESSAGES.pushCommand(signed.safeTxHash, signed.signature);
  try {
    if (!(await isAnsweredYes(SIGN_MESSAGES.pushQuestion, false, io))) {
      return;
    }
    const upstream = { config: deps.config, http: deps.http, access };
    const owners: readonly string[] = await postUpstreamSignature(upstream, signed);
    for (const owner of owners) {
      writeLine(io.stderr, `${EMOJI.success} ${SIGN_MESSAGES.pushed(owner)}`, 'success');
    }
  } catch (error) {
    writeLine(io.stderr, `${EMOJI.alert} ${pushWarning(error, retry)}`, 'warning');
  }
}
