import { drawBox } from '#src/core/terminal/layout.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { GUARD_MESSAGES } from '#src/core/guard/guard.messages.ts';
import type { Version } from '#src/shared/version/version.types.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import { MIN_SAFE_FIRMWARE } from '#src/core/card/card.constants.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/**
 * Prints a loud warning box when a key about to sign has firmware older than 5.7.0 (EUCLEAK). Such a key is only offered
 * when `--i-accept-old-firmware` was given: the card policy refuses it at discovery otherwise.
 *
 * @param {Version} firmwareVersion - The firmware of the chosen key.
 * @param {TextOutput} stderr - Where the warning is printed.
 */
export function warnAboutOldFirmware(firmwareVersion: Version, stderr: TextOutput): void {
  if (!isVersionOlderThan(firmwareVersion, MIN_SAFE_FIRMWARE)) {
    return;
  }
  stderr.write(
    drawBox(
      [GUARD_MESSAGES.oldFirmwareWarning],
      { title: `${EMOJI.alert} ${GUARD_MESSAGES.warningTitle}`, role: 'danger' },
      painterFor(stderr),
    ),
  );
}
