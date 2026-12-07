import { drawBox } from '#src/terminal/layout.ts';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import type { TextOutput } from '#src/terminal/terminal.types.ts';
import { SIGN_MESSAGES } from '#src/features/sign/sign.messages.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import type { AvailableYubiKey } from '#src/device/yubikey.types.ts';
import { MIN_SAFE_FIRMWARE } from '#src/device/yubikey.constants.ts';

/**
 * Prints a loud warning box when the chosen key has firmware older than 5.7.0 (EUCLEAK). Such a key is only offered
 * when `--i-accept-old-firmware` was given: the card policy refuses it at discovery otherwise.
 *
 * @param {AvailableYubiKey} key - The chosen key.
 * @param {TextOutput} stderr - Where the warning is printed.
 */
export function warnAboutOldFirmware(key: AvailableYubiKey, stderr: TextOutput): void {
  if (!isVersionOlderThan(key.firmwareVersion, MIN_SAFE_FIRMWARE)) {
    return;
  }
  stderr.write(
    drawBox(
      [SIGN_MESSAGES.oldFirmwareWarning],
      { title: `${EMOJI.alert} ${SIGN_MESSAGES.warningTitle}`, role: 'danger' },
      painterFor(stderr),
    ),
  );
}
