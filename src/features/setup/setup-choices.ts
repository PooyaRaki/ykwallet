import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { sectionHeading } from '#src/terminal/layout.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { askYesNo } from '#src/features/setup/setup-confirm.ts';
import { REQUIRED_TOUCH_POLICIES } from '#src/device/yubikey.constants.ts';
import type { SettingCopy, SettingsPlan } from '#src/features/setup/setup.types.ts';
import { SETTING_COPY, SETTINGS_TITLE } from '#src/features/setup/setup.constants.ts';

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
    io.stderr.write(`${painterFor(io.stderr)(`${EMOJI.success} ${copy.alreadyOn}`, 'success')}\n`);
    return false;
  }
  return await askYesNo(copy.question, false, io);
}

/**
 * Collects which card settings to switch on. Settings already on are listed and not asked. Nothing is written yet.
 *
 * @param {CardInfo} info - What the card reports now.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<SettingsPlan>} A flag per setting that the user wants switched on in this run.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askSettings(info: CardInfo, io: PromptIo): Promise<SettingsPlan> {
  io.stderr.write(sectionHeading(`${EMOJI.settings} ${SETTINGS_TITLE}`, painterFor(io.stderr)));
  const enableKdf = await offer(info.kdf.kind !== 'none', SETTING_COPY.kdf, io);
  const setTouchFixed = await offer(
    REQUIRED_TOUCH_POLICIES.includes(info.signatureTouchPolicy),
    SETTING_COPY.touch,
    io,
  );
  const setPinOnce = await offer(!info.pinValidForMultipleSignatures, SETTING_COPY.pinOnce, io);
  return { enableKdf, setTouchFixed, setPinOnce };
}
