import type { CardInfo } from '../types/card.types.ts';
import { formatFirmware, isFirmwareOlderThan } from './firmware.ts';
import { MIN_SAFE_FIRMWARE, REQUIRED_TOUCH_POLICIES } from './card.constants.ts';

/**
 * Lists the ways a card falls short of the signing policy. KDF absence is not a violation.
 *
 * @param info - Card info.
 * @returns Human-readable violations; empty if the card complies.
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
 * @param info - Card info.
 * @returns Human-readable recommendations; empty if there are none.
 */
export function describeCardRecommendations(info: CardInfo): readonly string[] {
  return info.kdf.kind === 'none'
    ? [
        'KDF is off: the PIN crosses USB in plaintext. Enable it with gpg --card-edit, then admin and ' +
          'kdf-setup (best done before setting the PINs, since it resets them).',
      ]
    : [];
}
