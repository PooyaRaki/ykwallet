import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { sectionHeading } from '#src/terminal/layout.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { askYesNo } from '#src/features/setup/setup-confirm.ts';
import type { SettingCopy, SettingsPlan } from '#src/features/setup/setup.types.ts';
import {
  SETTING_COPY,
  KDF_ALREADY_ON,
  KDF_WILL_BE_ON,
  SETTINGS_TITLE,
  TOUCH_ALREADY_FIXED,
  TOUCH_WILL_BE_FIXED,
} from '#src/features/setup/setup.constants.ts';

/**
 * Prints one settings line in the success colour, after the success emoji.
 *
 * @param {string} line - What to say.
 * @param {PromptIo} io - Provides the stream to print to.
 */
function note(line: string, io: PromptIo): void {
  io.stderr.write(`${painterFor(io.stderr)(`${EMOJI.success} ${line}`, 'success')}\n`);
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
async function offer(isOn: boolean, copy: SettingCopy, io: PromptIo): Promise<boolean> {
  if (isOn) {
    note(copy.alreadyOn, io);
    return false;
  }
  return await askYesNo(copy.question, false, io);
}

/**
 * Collects which card settings to switch on. Settings already on are listed and not asked. The KDF and the touch
 * policy are never asked: the KDF is turned on and the touch policy set to `fixed` unless the card already has them.
 * Nothing is written yet.
 *
 * @param {CardInfo} info - What the card reports now.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<SettingsPlan>} A flag per setting to switch on in this run.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askSettings(info: CardInfo, io: PromptIo): Promise<SettingsPlan> {
  io.stderr.write(sectionHeading(`${EMOJI.settings} ${SETTINGS_TITLE}`, painterFor(io.stderr)));
  const enableKdf: boolean = info.kdf.kind === 'none';
  note(enableKdf ? KDF_WILL_BE_ON : KDF_ALREADY_ON, io);
  const setTouchFixed = info.signatureTouchPolicy !== 'fixed';
  note(setTouchFixed ? TOUCH_WILL_BE_FIXED : TOUCH_ALREADY_FIXED, io);
  const setPinOnce = await offer(!info.pinValidForMultipleSignatures, SETTING_COPY.pinOnce, io);
  return { enableKdf, setTouchFixed, setPinOnce };
}
