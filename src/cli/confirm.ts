import type { RawTerminal } from './raw-terminal.ts';
import { readVisibleLine } from './tty-input.ts';
import type { TextOutput } from '../types/cli.types.ts';
import type { SigningRequest } from '../types/safe.types.ts';
import { CONFIRM_ANSWER, CONFIRM_PROMPT } from './cli.constants.ts';
import type { AvailableYubiKey } from '../types/yubikey.types.ts';
import { describeTransaction, renderTransactionReport } from '../safe/transaction-display.ts';

/** Terminal streams used for the confirmation. */
interface ConfirmIo {
  readonly terminal: RawTerminal;
  readonly stderr: TextOutput;
}

/**
 * Shows what is about to be signed (flow step 7) — the decoded transaction, the locally computed safeTxHash, the
 * signer and the warnings — and requires the user to type exactly `sign`, before any PIN prompt.
 *
 * @param request - The transaction and its computed hash.
 * @param key - The chosen and re-checked key.
 * @param io - Raw terminal and output.
 * @throws "Signing aborted by user" on any other prefix of `sign`, and "Invalid Confirmation" on anything else;
 * {@link InputCancelledError} on Ctrl+C or Ctrl+D.
 */
export async function confirmSigningRequest(
  request: SigningRequest,
  key: AvailableYubiKey,
  io: ConfirmIo,
): Promise<void> {
  io.stderr.write(renderTransactionReport(describeTransaction(request, key.address)));
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: CONFIRM_PROMPT,
    label: 'Confirmation',
    validAnswers: [CONFIRM_ANSWER],
  });
  if (answer !== CONFIRM_ANSWER) {
    throw new Error('Signing aborted by user');
  }
}
