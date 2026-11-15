import { painterFor } from '#src/terminal/painter.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import type { AvailableYubiKey } from '#src/device/yubikey.types.ts';
import type { SigningRequest } from '#src/features/sign/safe/safe.types.ts';
import { CONFIRM_ANSWER, CONFIRM_PROMPT } from '#src/features/sign/sign.constants.ts';
import { describeTransaction, renderTransactionReport } from '#src/features/sign/safe/transaction-display.ts';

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
    prompt: CONFIRM_PROMPT,
    label: 'Confirmation',
    validAnswers: [CONFIRM_ANSWER],
  });
  if (answer !== CONFIRM_ANSWER) {
    throw new Error('Signing aborted by user');
  }
}
