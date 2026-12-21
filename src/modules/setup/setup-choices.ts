import type { CardInfo } from '#src/core/card/card.types.ts';
import { sectionHeading } from '#src/core/terminal/layout.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import type { SettingsPlan } from '#src/modules/setup/setup.types.ts';

/**
 * Prints one settings line in the success colour, after the success emoji.
 *
 * @param {string} line - What to say.
 * @param {TextOutput} stderr - The stream to print to.
 */
function note(line: string, stderr: TextOutput): void {
  writeLine(stderr, `${EMOJI.success} ${line}`, 'success');
}

/**
 * Lists which card settings this run switches on. Nothing is asked: the KDF is turned on, both keys' touch policy
 * set to `fixed` and the PIN made valid for one signature, each unless the card already has it.
 * Nothing is written yet.
 *
 * @param {CardInfo} info - What the card reports now.
 * @param {TextOutput} stderr - The stream to print the settings to.
 *
 * @returns {SettingsPlan} A flag per setting to switch on in this run.
 */
export function planSettings(info: CardInfo, stderr: TextOutput): SettingsPlan {
  stderr.write(sectionHeading(`${EMOJI.settings} ${SETUP_MESSAGES.settingsTitle}`, painterFor(stderr)));
  const shouldEnableKdf: boolean = info.kdf.kind === 'none';
  note(shouldEnableKdf ? SETUP_MESSAGES.kdfWillBeOn : SETUP_MESSAGES.kdfAlreadyOn, stderr);
  const shouldSetTouchFixed = !(info.signatureTouchPolicy === 'fixed' && info.authenticationTouchPolicy === 'fixed');
  note(shouldSetTouchFixed ? SETUP_MESSAGES.touchWillBeFixed : SETUP_MESSAGES.touchAlreadyFixed, stderr);
  const shouldSetPinOnce: boolean = info.pinValidForMultipleSignatures;
  note(shouldSetPinOnce ? SETUP_MESSAGES.pinOnceWillBeOn : SETUP_MESSAGES.pinOnceAlreadyOn, stderr);
  return { enableKdf: shouldEnableKdf, setTouchFixed: shouldSetTouchFixed, setPinOnce: shouldSetPinOnce };
}
