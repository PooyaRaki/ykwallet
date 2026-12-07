import type { CardInfo } from '#src/device/yubikey.types.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import { formatVersion, isVersionOlderThan } from '#src/shared/version/version.ts';
import { MIN_SAFE_FIRMWARE, REQUIRED_TOUCH_POLICIES } from '#src/device/yubikey.constants.ts';

/**
 * Says whether the firmware is old enough to leak the key (EUCLEAK, YSA-2024-03). It is the one policy gap `yksafe sign`
 * lets through on request, so cards that cannot be upgraded can still sign.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {string | undefined} The violation, or `undefined` when the firmware is 5.7.0 or later.
 */
export function firmwareViolation(info: CardInfo): string | undefined {
  if (!isVersionOlderThan(info.firmwareVersion, MIN_SAFE_FIRMWARE)) {
    return undefined;
  }
  return YUBIKEY_MESSAGES.oldFirmware(formatVersion(info.firmwareVersion), formatVersion(MIN_SAFE_FIRMWARE));
}

/**
 * Lists the card settings that fall short of the signing policy: touch, PIN validity and PIN hashing. Each can be
 * fixed on the card, so `yksafe sign` never lets one through.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {readonly string[]} One message per violation; empty when every setting meets the policy.
 */
export function settingViolations(info: CardInfo): readonly string[] {
  const violations: string[] = [];
  if (!REQUIRED_TOUCH_POLICIES.includes(info.signatureTouchPolicy)) {
    violations.push(YUBIKEY_MESSAGES.touchPolicy(info.signatureTouchPolicy));
  }
  if (info.pinValidForMultipleSignatures) {
    violations.push(YUBIKEY_MESSAGES.pinValidForMany);
  }
  if (info.kdf.kind === 'none') {
    violations.push(YUBIKEY_MESSAGES.kdfOff);
  }
  return violations;
}

/**
 * Lists the ways a card falls short of the signing policy: old firmware first, then the settings.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {readonly string[]} One message per violation; empty when the card meets the policy.
 */
export function evaluateCardPolicy(info: CardInfo): readonly string[] {
  const firmware = firmwareViolation(info);
  return firmware === undefined ? settingViolations(info) : [firmware, ...settingViolations(info)];
}
