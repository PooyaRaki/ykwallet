import { painterFor } from '#src/core/terminal/painter.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { SIGN_MESSAGES } from '#src/modules/sign/sign.messages.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import type { AvailableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type { SigningRequest } from '#src/modules/sign/safe/safe.types.ts';
import { describeTransaction, renderTransactionReport } from '#src/modules/sign/safe/transaction-display.ts';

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
