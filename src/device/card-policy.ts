import type { CardInfo } from '#src/device/yubikey.types.ts';
import { formatFirmware, isFirmwareOlderThan } from '#src/device/firmware.ts';
import { MIN_SAFE_FIRMWARE, REQUIRED_TOUCH_POLICIES } from '#src/device/yubikey.constants.ts';

/**
 * Lists the ways a card falls short of the signing policy.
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
  if (info.kdf.kind === 'none') {
    violations.push(
      'PIN hashing (KDF) is off: the PIN crosses USB in plaintext; turn it on with gpg --card-edit, then admin and ' +
        'kdf-setup, and set new PINs right after (it resets them)',
    );
  }
  return violations;
}
