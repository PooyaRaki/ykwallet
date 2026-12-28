// The flow of `ykwallet safe sign`, from the transaction to the signature, then the offer to push it. It knows nothing of
// arguments or stdout.
import type { Hex } from 'viem';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { printableError } from '#src/shared/text/printable-error.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import type { Wallet, SigningWallet } from '#src/core/wallet/wallet.types.ts';
import type { SigningRequest } from '#src/modules/safe/sign/safe/safe.types.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { findReusableSignature } from '#src/modules/safe/sign/reusable-signature.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { askTransactionSource } from '#src/modules/safe/sign/builder/transaction-builder.ts';
import { postUpstreamSignature, fetchUpstreamTransaction } from '#src/modules/safe/api/upstream.ts';
import { describeTransaction, renderTransactionReport } from '#src/modules/safe/sign/safe/transaction-display.ts';
import type {
  GivenTransaction,
  SignedTransaction,
  TransactionSource,
  SignModuleDependencies,
} from '#src/modules/safe/sign/sign.types.ts';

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
  const reason = printableError(error);
  return wasSkipped ? SIGN_MESSAGES.notPushed(retry) : SIGN_MESSAGES.pushFailed(reason, retry);
}

/**
 * Gets the transaction: its JSON as given, built by the user (asked how first), or fetched from the Queue Service and
 * checked to hash to the hash asked for (see `fetchUpstreamTransaction`).
 *
 * @param {TransactionSource} source - The JSON, the hash to fetch, or nothing yet.
 * @param {Wallet} wallet - The wallet, whose terminal asks how to give the transaction or for a missing
 * service.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<GivenTransaction>} The transaction JSON, still to be validated by `parseSigningRequest`, and the
 * signatures that came with a fetched one.
 * @throws {Error} If the settings are invalid, or the transaction cannot be fetched or is refused.
 */
async function givenTransaction(
  source: TransactionSource,
  wallet: Wallet,
  deps: SignModuleDependencies,
): Promise<GivenTransaction> {
  if (source.kind === 'ask') {
    return await givenTransaction(await askTransactionSource(wallet.io), wallet, deps);
  }
  if (source.kind === 'json') {
    return { json: source.json, held: undefined };
  }
  const upstream = { http: deps.http, wallet };
  const { json, confirmations } = await fetchUpstreamTransaction(upstream, source.request);
  return { json: JSON.stringify(json), held: { confirmations } };
}

/**
 * Shows the decoded transaction, the locally computed safeTxHash, the signer and the warnings.
 *
 * @param {SigningRequest} request - The validated transaction and its locally computed hash.
 * @param {Hex} signer - The address that signs, shown with the transaction.
 * @param {PromptIo} io - The stream to print to.
 */
function showSigningRequest(request: SigningRequest, signer: Hex, io: PromptIo): void {
  io.stderr.write(renderTransactionReport(describeTransaction(request, signer), painterFor(io.stderr)));
}

/**
 * Shows what is about to be signed (see {@link showSigningRequest}) and requires the user to type exactly `sign`.
 *
 * @param {SigningRequest} request - The validated transaction and its locally computed hash.
 * @param {Hex} signer - The address that signs, shown with the transaction.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} "Signing aborted by user" on any other prefix of `sign`, and "Invalid Confirmation" on anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmSigningRequest(request: SigningRequest, signer: Hex, io: PromptIo): Promise<void> {
  showSigningRequest(request, signer, io);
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
 * Signs a Safe transaction with the wallet. The flow:
 *
 * 1. Load the settings: refused ones stop here, before anything is shown to sign.
 * 2. Take the transaction JSON, have the user build it, or fetch it by its hash from the Queue Service. Validate it
 *    and compute its safeTxHash locally.
 * 3. Look among the signatures the Queue Service holds, asked for unless they came with the transaction, for one this
 *    wallet already gave. If there is one, show the transaction and
 *    stop here with that signature: it is public already, so there is nothing to confirm.
 * 4. Show the decoded transaction and require the user to type `sign`.
 * 5. Sign the locally computed hash.
 *
 * @param {TransactionSource} source - Where the transaction comes from.
 * @param {SigningWallet} wallet - The wallet the command works with.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<SignedTransaction>} The safeTxHash and the 65-byte Safe signature, new or reused.
 * @throws {Error} If the settings are refused, the transaction cannot be fetched or is invalid, or signing fails.
 */
export async function signTransaction(
  source: TransactionSource,
  wallet: SigningWallet,
  deps: SignModuleDependencies,
): Promise<SignedTransaction> {
  await wallet.settings.load();
  const { json, held } = await givenTransaction(source, wallet, deps);
  const request = parseSigningRequest(json);
  const reusable = await findReusableSignature({ hash: request.hash, held }, wallet, deps);
  if (reusable !== undefined) {
    showSigningRequest(request, wallet.address, wallet.io);
    writeLine(wallet.io.stderr, `${EMOJI.success} ${SIGN_MESSAGES.reused}`, 'success');
    return { safeTxHash: request.hash, signature: reusable, isReused: true };
  }
  const signature = await wallet.sign(request.hash, () => confirmSigningRequest(request, wallet.address, wallet.io));
  return { safeTxHash: request.hash, signature, isReused: false };
}

/**
 * Offers to add the signature to the Queue Service, once the signature is printed; the answer defaults to no, which ends
 * the command. After a yes, a Queue Service not set yet is asked for. A failed push is a warning naming the
 * `ykwallet safe push` command to retry with, not an error: the signature is already printed. So is an answer that is
 * neither yes nor no, and Ctrl+C or Ctrl+D at a question, which skip the push.
 *
 * @param {SignedTransaction} signed - The safeTxHash and the signature.
 * @param {Wallet} wallet - The wallet the command works with.
 * @param {SignModuleDependencies} deps - The network.
 */
export async function offerPush(
  signed: SignedTransaction,
  wallet: Wallet,
  deps: SignModuleDependencies,
): Promise<void> {
  const { io } = wallet;
  const retry = SIGN_MESSAGES.pushCommand(signed.safeTxHash, signed.signature);
  try {
    if (!(await isAnsweredYes(SIGN_MESSAGES.pushQuestion, false, io))) {
      return;
    }
    const upstream = { http: deps.http, wallet };
    const owners: readonly string[] = await postUpstreamSignature(upstream, signed);
    for (const owner of owners) {
      writeLine(io.stderr, `${EMOJI.success} ${SIGN_MESSAGES.pushed(owner)}`, 'success');
    }
  } catch (error) {
    writeLine(io.stderr, `${EMOJI.alert} ${pushWarning(error, retry)}`, 'warning');
  }
}
