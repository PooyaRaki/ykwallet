import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';

/**
 * Asks a yes/no question on one line.
 *
 * @param {string} question - The question, without the answer hint.
 * @param {boolean} isDefaultYes - What an empty answer means; shown as the capital letter in the hint.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<boolean>} `true` for `y` or `Y`, `false` for `n` or `N`, and `isDefaultYes` for an empty answer.
 * @throws {Error} If the answer is anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function isAnsweredYes(question: string, isDefaultYes: boolean, io: PromptIo): Promise<boolean> {
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: `${question} (${TERMINAL_MESSAGES.yesNoHint(isDefaultYes)}): `,
    label: TERMINAL_MESSAGES.answerLabel,
    validAnswers: TERMINAL_MESSAGES.yesNoAnswers,
  });
  return answer === '' ? isDefaultYes : answer.toLowerCase() === TERMINAL_MESSAGES.yes;
}
