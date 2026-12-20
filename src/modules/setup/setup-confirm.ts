import type { Hex } from 'viem';
import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { drawBox, emojiTitle } from '#src/core/terminal/layout.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import type { Paint, PromptIo } from '#src/core/terminal/terminal.types.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import type { KeysOnCard, WipeWarningKind } from '#src/modules/setup/setup.types.ts';

/**
 * Lists the overwrite warning's lines: each key on the card and what is lost with it, then that all are destroyed.
 *
 * @param {KeysOnCard} keys - The keys the card holds (at least one).
 * @param {Paint} paint - Colours the addresses.
 *
 * @returns {string[]} The lines, without newlines.
 */
function overwriteLines(keys: KeysOnCard, paint: Paint): string[] {
  const lines: string[] = [];
  if (keys.ethereum !== undefined) {
    lines.push(`${SETUP_MESSAGES.overwriteHead}${paint(keys.ethereum, 'value')}`, SETUP_MESSAGES.overwriteSafeLoss);
  }
  if (keys.bitcoin !== undefined) {
    lines.push(
      `${SETUP_MESSAGES.overwriteBitcoinHead}${paint(keys.bitcoin, 'value')}`,
      SETUP_MESSAGES.overwriteBitcoinLoss,
    );
  }
  if (keys.hasOtherAuthenticationKey) {
    lines.push(SETUP_MESSAGES.overwriteOtherAuthKey);
  }
  return [...lines, SETUP_MESSAGES.overwriteDestroyed];
}

/**
 * Warns that the keys on the card will be destroyed for good, naming each, and requires the user to type `overwrite`.
 *
 * @param {KeysOnCard} keys - The keys the card holds (at least one).
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} "Setup aborted by user" on any prefix of `overwrite`; "Invalid Confirmation" on anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmOverwrite(keys: KeysOnCard, io: PromptIo): Promise<void> {
  const paint = painterFor(io.stderr);
  const lines = overwriteLines(keys, paint);
  io.stderr.write(
    `\n${drawBox(lines, { title: emojiTitle(EMOJI.alert, SETUP_MESSAGES.overwriteTitle), role: 'danger' }, paint)}`,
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
export async function isWipeConfirmed(io: PromptIo): Promise<boolean> {
  try {
    return await isAnsweredYes(SETUP_MESSAGES.wipeQuestion, false, io);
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
    `\n${drawBox(lines, { title: emojiTitle(EMOJI.alert, SETUP_MESSAGES.wipeWarningTitle[kind]), role: 'danger' }, paint)}`,
  );
}
