import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { drawBox, emojiTitle, bulletLines } from '#src/core/terminal/layout.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import type { KeysOnCard, WipeWarningKind } from '#src/modules/setup/setup.types.ts';

/**
 * Lists the overwrite warning's lines: a bullet per key on the card with what is lost with it, then that it cannot be
 * undone. Keys are named by kind only, never by address or public key, so the screen does not reveal them.
 *
 * @param {KeysOnCard} keys - The keys the card holds (at least one).
 *
 * @returns {string[]} The lines, without newlines.
 */
function overwriteLines(keys: KeysOnCard): string[] {
  const items: (readonly string[])[] = [];
  if (keys.hasEthereumKey) {
    items.push(SETUP_MESSAGES.overwriteItem.ethereum);
  }
  if (keys.hasBitcoinKey) {
    items.push(SETUP_MESSAGES.overwriteItem.bitcoin);
  }
  if (keys.hasOtherAuthenticationKey) {
    items.push(SETUP_MESSAGES.overwriteItem.otherAuthentication);
  }
  return [SETUP_MESSAGES.overwriteListHead, ...items.flatMap(bulletLines), SETUP_MESSAGES.cannotBeUndone];
}

/**
 * Warns that the keys on the card will be destroyed for good, naming the slot of each, and requires the user to type `overwrite`.
 *
 * @param {KeysOnCard} keys - The keys the card holds (at least one).
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} "Setup aborted by user" on any prefix of `overwrite`; "Invalid Confirmation" on anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmOverwrite(keys: KeysOnCard, io: PromptIo): Promise<void> {
  const paint = painterFor(io.stderr);
  const lines = overwriteLines(keys);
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
 * Lists the wipe warning's lines: a bullet per thing the wipe does, then that it cannot be undone.
 *
 * @param {boolean} hasSignatureKey - Whether the signature slot holds a key, named in its own bullet.
 *
 * @returns {string[]} The lines, without newlines.
 */
function wipeLines(hasSignatureKey: boolean): string[] {
  const item = SETUP_MESSAGES.wipeWarningItem;
  const keys = hasSignatureKey ? [item.ethereumKey, item.otherKeys] : [item.allKeys];
  return [
    SETUP_MESSAGES.wipeWarningListHead,
    ...[...keys, item.pins].flatMap(bulletLines),
    SETUP_MESSAGES.cannotBeUndone,
  ];
}

/**
 * Shows the red box that warns the card is about to be wiped: every OpenPGP key deleted and both PINs back to the
 * factory values. It names the key in the signature slot without its address, so the screen does not reveal it.
 *
 * @param {WipeWarningKind} kind - `lastTry` before the final admin PIN try, `blocked` on a card already blocked.
 * @param {boolean} hasSignatureKey - Whether the signature slot holds a key.
 * @param {PromptIo} io - Provides the stream to print to.
 */
export function showWipeWarning(kind: WipeWarningKind, hasSignatureKey: boolean, io: PromptIo): void {
  const paint = painterFor(io.stderr);
  const lines = wipeLines(hasSignatureKey);
  io.stderr.write(
    `\n${drawBox(lines, { title: emojiTitle(EMOJI.alert, SETUP_MESSAGES.wipeWarningTitle[kind]), role: 'danger' }, paint)}`,
  );
}
