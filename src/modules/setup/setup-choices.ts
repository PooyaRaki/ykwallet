import type { CardInfo } from '#src/core/card/card.types.ts';
import { sectionHeading } from '#src/core/terminal/layout.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import type { SettingCopy, SettingsPlan } from '#src/modules/setup/setup.types.ts';

/**
 * Prints one settings line in the success colour, after the success emoji.
 *
 * @param {string} line - What to say.
 * @param {PromptIo} io - Provides the stream to print to.
 */
function note(line: string, io: PromptIo): void {
  writeLine(io.stderr, `${EMOJI.success} ${line}`, 'success');
}

/**
 * Offers one setting: says it is already on, or asks whether to switch it on (default no).
 *
 * @param {boolean} isOn - Whether the card already has the setting.
 * @param {SettingCopy} copy - The question and the "already on" line.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<boolean>} `true` only if the setting is off and the user wants it on.
 */
async function isOfferAccepted(isOn: boolean, copy: SettingCopy, io: PromptIo): Promise<boolean> {
  if (isOn) {
    note(copy.alreadyOn, io);
    return false;
  }
  return await isAnsweredYes(copy.question, false, io);
}

/**
 * Collects which card settings to switch on. Settings already on are listed and not asked. The KDF and the touch
 * policy are never asked: the KDF is turned on and both keys' touch policy set to `fixed` unless the card already has
 * them.
 * Nothing is written yet.
 *
 * @param {CardInfo} info - What the card reports now.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<SettingsPlan>} A flag per setting to switch on in this run.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askSettings(info: CardInfo, io: PromptIo): Promise<SettingsPlan> {
  io.stderr.write(sectionHeading(`${EMOJI.settings} ${SETUP_MESSAGES.settingsTitle}`, painterFor(io.stderr)));
  const shouldEnableKdf: boolean = info.kdf.kind === 'none';
  note(shouldEnableKdf ? SETUP_MESSAGES.kdfWillBeOn : SETUP_MESSAGES.kdfAlreadyOn, io);
  const shouldSetTouchFixed = !(info.signatureTouchPolicy === 'fixed' && info.authenticationTouchPolicy === 'fixed');
  note(shouldSetTouchFixed ? SETUP_MESSAGES.touchWillBeFixed : SETUP_MESSAGES.touchAlreadyFixed, io);
  const setPinOnce = await isOfferAccepted(!info.pinValidForMultipleSignatures, SETUP_MESSAGES.pinOnceSetting, io);
  return { enableKdf: shouldEnableKdf, setTouchFixed: shouldSetTouchFixed, setPinOnce };
}
