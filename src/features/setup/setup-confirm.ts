import type { Address } from 'viem';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { YES_NO_ANSWERS } from '#src/terminal/terminal.constants.ts';
import {
  OVERWRITE_ANSWER,
  OVERWRITE_PROMPT,
  SETUP_ABORTED_MESSAGE,
  OVERWRITE_WARNING_BODY,
  OVERWRITE_WARNING_HEAD,
} from '#src/features/setup/setup.constants.ts';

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
  io.stderr.write(`${OVERWRITE_WARNING_HEAD}${address}\n${OVERWRITE_WARNING_BODY}`);
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: OVERWRITE_PROMPT,
    label: 'Confirmation',
    validAnswers: [OVERWRITE_ANSWER],
  });
  if (answer !== OVERWRITE_ANSWER) {
    throw new Error(SETUP_ABORTED_MESSAGE);
  }
}
