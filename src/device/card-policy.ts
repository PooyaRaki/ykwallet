import type { CardInfo } from '#src/device/yubikey.types.ts';
import { formatFirmware, isFirmwareOlderThan } from '#src/device/firmware.ts';
import { MIN_SAFE_FIRMWARE, REQUIRED_TOUCH_POLICIES } from '#src/device/yubikey.constants.ts';

/**
 * Says whether the firmware is old enough to leak the key (EUCLEAK, YSA-2024-03). It is the one policy gap `yarn sign`
 * lets through on request, so cards that cannot be upgraded can still sign.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {string | undefined} The violation, or `undefined` when the firmware is 5.7.0 or later.
 */
export function firmwareViolation(info: CardInfo): string | undefined {
  if (!isFirmwareOlderThan(info.firmwareVersion, MIN_SAFE_FIRMWARE)) {
    return undefined;
  }
  return (
    `Firmware ${formatFirmware(info.firmwareVersion)} is vulnerable to EUCLEAK (YSA-2024-03): the signing key ` +
    `can be extracted with physical access; use a YubiKey with firmware ${formatFirmware(MIN_SAFE_FIRMWARE)} or later`
  );
}

/**
 * Lists the card settings that fall short of the signing policy: touch, PIN validity and PIN hashing. Each can be
 * fixed on the card, so `yarn sign` never lets one through.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {readonly string[]} One message per violation; empty when every setting meets the policy.
 */
export function settingViolations(info: CardInfo): readonly string[] {
  const violations: string[] = [];
  if (!REQUIRED_TOUCH_POLICIES.includes(info.signatureTouchPolicy)) {
    violations.push(
      `Signature touch policy is ${info.signatureTouchPolicy}: every signature must require a touch ` +
        '(set it to on or fixed)',
    );
  }
  if (info.pinValidForMultipleSignatures) {
    violations.push('PIN stays valid for multiple signatures: make it valid for one signature only');
  }
  if (info.kdf.kind === 'none') {
    violations.push(
      'PIN hashing (KDF) is off: the PIN crosses USB in plaintext; turn it on with gpg --card-edit, then admin and ' +
        'kdf-setup, and set new PINs right after (it resets them)',
    );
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
