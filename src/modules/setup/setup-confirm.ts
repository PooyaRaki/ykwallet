import type { Hex, Address } from 'viem';
import { drawBox } from '#src/core/terminal/layout.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import type { WipeWarningKind } from '#src/modules/setup/setup.types.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';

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
    prompt: `${question} (${TERMINAL_MESSAGES.yesNoHint(defaultYes)}): `,
    label: SETUP_MESSAGES.answerLabel,
    validAnswers: TERMINAL_MESSAGES.yesNoAnswers,
  });
  return answer === '' ? defaultYes : answer.toLowerCase() === TERMINAL_MESSAGES.yes;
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
  const paint = painterFor(io.stderr);
  const lines = [`${SETUP_MESSAGES.overwriteHead}${paint(address, 'value')}`, ...SETUP_MESSAGES.overwriteBody];
  io.stderr.write(
    `\n${drawBox(lines, { title: `${EMOJI.alert} ${SETUP_MESSAGES.overwriteTitle}`, role: 'danger' }, paint)}`,
  );
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: SETUP_MESSAGES.overwritePrompt,
    label: SETUP_MESSAGES.confirmationLabel,
    validAnswers: [SETUP_MESSAGES.overwriteAnswer],
  });
  if (answer !== SETUP_MESSAGES.overwriteAnswer) {
    throw new Error(SETUP_MESSAGES.aborted);
  }
}

/**
 * Asks whether to wipe a card whose admin PIN is blocked. Only `y` or `Y` wipes; `n`, Enter and any other character
 * mean no.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<boolean>} `true` only for `y` or `Y`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmWipe(io: PromptIo): Promise<boolean> {
  try {
    return await askYesNo(SETUP_MESSAGES.wipeQuestion, false, io);
  } catch (error) {
    if (error instanceof InvalidAnswerError) {
      return false;
    }
    throw error;
  }
}

/**
 * Shows the red box that warns the card is about to be wiped: every OpenPGP key deleted and both PINs back to the
 * factory values.
 *
 * @param {WipeWarningKind} kind - `lastTry` before the final admin PIN try, `blocked` on a card already blocked.
 * @param {Hex | undefined} address - Address of the key in the signature slot, or `undefined` for an empty slot.
 * @param {PromptIo} io - Provides the stream to print to.
 */
export function showWipeWarning(kind: WipeWarningKind, address: Hex | undefined, io: PromptIo): void {
  const paint = painterFor(io.stderr);
  const lines = [SETUP_MESSAGES.wipeWarningHead[kind], ...SETUP_MESSAGES.wipeWarningBody];
  if (address !== undefined) {
    lines.push(`${SETUP_MESSAGES.wipeWarningKey}${paint(address, 'value')}`);
  }
  io.stderr.write(
    `\n${drawBox(lines, { title: `${EMOJI.alert} ${SETUP_MESSAGES.wipeWarningTitle[kind]}`, role: 'danger' }, paint)}`,
  );
}
