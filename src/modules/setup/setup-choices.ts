import type { CardInfo } from '#src/core/card/card.types.ts';
import { sectionHeading } from '#src/core/terminal/layout.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/**
 * Lists the security settings the card will have. Nothing is asked and nothing can be declined: setup always leaves the
 * KDF on, both PINs newly set, a Resetting Code on the card replaced, both keys' touch policy `fixed` and the PIN valid
 * for one signature. Nothing is written yet.
 *
 * @param {CardInfo} info - What the card reports now, to say which settings are already on.
 * @param {TextOutput} stderr - The stream to print the settings to.
 */
export function showSettings(info: CardInfo, stderr: TextOutput): void {
  stderr.write(sectionHeading(`${EMOJI.settings} ${SETUP_MESSAGES.settingsTitle}`, painterFor(stderr)));
  const lines: readonly string[] = [
    info.kdf.kind === 'none' ? SETUP_MESSAGES.kdfWillBeOn : SETUP_MESSAGES.kdfAlreadyOn,
    SETUP_MESSAGES.pinsWillBeSet,
    ...(info.resettingCodeTriesLeft > 0 ? [SETUP_MESSAGES.resettingCodeWillBeReplaced] : []),
    SETUP_MESSAGES.touchWillBeFixed,
    info.pinValidForMultipleSignatures ? SETUP_MESSAGES.pinOnceWillBeOn : SETUP_MESSAGES.pinOnceAlreadyOn,
  ];
  for (const line of lines) {
    writeLine(stderr, `${EMOJI.success} ${line}`, 'success');
  }
}
