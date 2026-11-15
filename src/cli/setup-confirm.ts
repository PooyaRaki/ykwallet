import type { Address } from 'viem';
import { readVisibleLine } from '#src/cli/tty-input.ts';
import { YES_NO_ANSWERS } from '#src/cli/cli.constants.ts';
import { OVERWRITE_ANSWER, OVERWRITE_PROMPT, SETUP_ABORTED_MESSAGE } from '#src/cli/setup.constants.ts';
import type { PromptIo } from '#src/types/cli.types.ts';

/**
 * Asks a yes/no question on one line.
 *
 * @param {string} question - The question, without the answer hint.
 * @param {boolean} defaultYes - What an empty answer means; shown as the capital letter in the hint.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<boolean>} `true` for `y` or `Y`, `false` for `n` or `N`, and `defaultYes` for an empty answer.
 * @throws {Error} If the answer is anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askYesNo(question: string, defaultYes: boolean, io: PromptIo): Promise<boolean> {
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: `${question} (${defaultYes ? 'Y/n' : 'y/N'}): `,
    label: 'Answer',
    validAnswers: YES_NO_ANSWERS,
  });
  return answer === '' ? defaultYes : answer.toLowerCase() === 'y';
}

/**
 * Warns that the key in the slot will be destroyed for good, and requires the user to type `overwrite`.
 *
 * @param {Address} address - Address of the key now in the slot.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} "Setup aborted by user" on any prefix of `overwrite`; "Invalid Confirmation" on anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmOverwrite(address: Address, io: PromptIo): Promise<void> {
  io.stderr.write(
    `The signature slot already holds a key: ${address}\n` +
      'Setup destroys it for good. A Safe that has this address as an owner loses this YubiKey as a signer.\n',
  );
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: OVERWRITE_PROMPT,
    label: 'Confirmation',
    validAnswers: [OVERWRITE_ANSWER],
  });
  if (answer !== OVERWRITE_ANSWER) {
    throw new Error(SETUP_ABORTED_MESSAGE);
  }
}
