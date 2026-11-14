import type { CardInfo } from '#src/types/yubikey.types.ts';
import { formatFirmware, isFirmwareOlderThan } from '#src/yubikey/firmware.ts';
import { MIN_SAFE_FIRMWARE, REQUIRED_TOUCH_POLICIES } from '#src/yubikey/yubikey.constants.ts';

/**
 * Lists the ways a card falls short of the signing policy. KDF absence is not a violation.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {readonly string[]} One message per violation; empty when the card meets the policy.
 */
export function evaluateCardPolicy(info: CardInfo): readonly string[] {
  const violations: string[] = [];
  if (isFirmwareOlderThan(info.firmwareVersion, MIN_SAFE_FIRMWARE)) {
    violations.push(
      `Firmware ${formatFirmware(info.firmwareVersion)} is vulnerable to EUCLEAK (YSA-2024-03): the signing key ` +
        `can be extracted with physical access; use a YubiKey with firmware ${formatFirmware(MIN_SAFE_FIRMWARE)} or later`,
    );
  }
  if (!REQUIRED_TOUCH_POLICIES.includes(info.signatureTouchPolicy)) {
    violations.push(
      `Signature touch policy is ${info.signatureTouchPolicy}: every signature must require a touch ` +
        '(set it to on or fixed)',
    );
  }
  if (info.pinValidForMultipleSignatures) {
    violations.push('PIN stays valid for multiple signatures: make it valid for one signature only');
  }
  return violations;
}

/**
 * Lists recommended (but not required) card settings.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {readonly string[]} One message per recommendation; empty when nothing is recommended.
 */
export function describeCardRecommendations(info: CardInfo): readonly string[] {
  return info.kdf.kind === 'none'
    ? [
        'KDF is off: the PIN crosses USB in plaintext. Enable it with gpg --card-edit, then admin and ' +
          'kdf-setup (best done before setting the PINs, since it resets them).',
      ]
    : [];
}
