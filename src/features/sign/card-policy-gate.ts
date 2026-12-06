import { drawBox } from '#src/terminal/layout.ts';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import type { TextOutput } from '#src/terminal/terminal.types.ts';
import { firmwareViolation, settingViolations } from '#src/device/card-policy.ts';
import {
  PIN_BLOCKED_MESSAGE,
  ADMIN_PIN_BLOCKED_MESSAGE,
  BOTH_PINS_BLOCKED_MESSAGE,
} from '#src/features/common/common.constants.ts';
import {
  OLD_FIRMWARE_WARNING,
  POLICY_REFUSAL_MESSAGE,
  OLD_FIRMWARE_OVERRIDE_HINT,
} from '#src/features/sign/sign.constants.ts';

/**
 * Refuses a card with a blocked PIN, naming the way out: the admin PIN unblocks the user PIN, and a blocked admin PIN
 * leaves only a wipe by `yarn setup`. Nothing can override this.
 *
 * @param {CardInfo} info - What the card reported about its PIN tries.
 *
 * @throws {Error} If either PIN has no tries left.
 */
function refuseBlockedPins(info: CardInfo): void {
  if (info.pinTriesLeft === 0) {
    throw new Error(info.adminPinTriesLeft === 0 ? BOTH_PINS_BLOCKED_MESSAGE : PIN_BLOCKED_MESSAGE);
  }
  if (info.adminPinTriesLeft === 0) {
    throw new Error(ADMIN_PIN_BLOCKED_MESSAGE);
  }
}

/**
 * Applies the card policy. A blocked PIN is refused before anything is shown. Then every violation is printed: a
 * setting violation (touch, PIN validity, PIN hashing) is always refused; old firmware alone is refused unless
 * overridden, and then signs after a loud warning.
 *
 * @param {CardInfo} info - What the card reported about its PINs, firmware and security settings.
 * @param {boolean} acceptOldFirmware - `true` when `--i-accept-old-firmware` was given.
 * @param {TextOutput} stderr - Where violations and warnings are printed.
 *
 * @throws {Error} If a PIN is blocked, a setting violates the policy, or the firmware is old and not overridden.
 */
export function enforceCardPolicy(info: CardInfo, acceptOldFirmware: boolean, stderr: TextOutput): void {
  refuseBlockedPins(info);
  const paint = painterFor(stderr);
  const firmware = firmwareViolation(info);
  const settings = settingViolations(info);
  for (const violation of firmware === undefined ? settings : [firmware, ...settings]) {
    stderr.write(`${paint(`${EMOJI.error} Policy violation: ${violation}`, 'danger')}\n`);
  }
  if (settings.length > 0) {
    throw new Error(POLICY_REFUSAL_MESSAGE);
  }
  if (firmware === undefined) {
    return;
  }
  if (!acceptOldFirmware) {
    throw new Error(`${POLICY_REFUSAL_MESSAGE}${OLD_FIRMWARE_OVERRIDE_HINT}`);
  }
  stderr.write(drawBox([OLD_FIRMWARE_WARNING], { title: `${EMOJI.alert} WARNING`, role: 'danger' }, paint));
}
