import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { CardInfo, OldFirmwareRule } from '#src/core/card/card.types.ts';
import { formatVersion, isVersionOlderThan } from '#src/shared/version/version.ts';
import { MIN_SAFE_FIRMWARE, REQUIRED_TOUCH_POLICIES } from '#src/core/card/card.constants.ts';

/**
 * Names a blocked user PIN and the way out that works for the card: `ykwallet config unblock-pin`, another tool when PIN
 * hashing is off (`ykwallet` sends no PIN to such a card to unblock it), or a wipe when the admin PIN is blocked too.
 *
 * @param {CardInfo} info - What the card reported about its admin PIN tries and its KDF.
 *
 * @returns {string} The error, one line.
 */
export function blockedUserPinMessage(info: CardInfo): string {
  if (info.adminPinTriesLeft === 0) {
    return CARD_MESSAGES.bothPinsBlocked;
  }
  return info.kdf.kind === 'none' ? CARD_MESSAGES.pinBlockedKdfOff : CARD_MESSAGES.pinBlocked;
}

/**
 * Names a blocked PIN and the way out: the admin PIN unblocks the user PIN, and a blocked admin PIN leaves only a
 * wipe by `ykwallet setup`.
 *
 * @param {CardInfo} info - What the card reported about its PIN tries.
 *
 * @returns {string | undefined} The refusal, or `undefined` when both PINs have tries left.
 */
export function blockedPinRefusal(info: CardInfo): string | undefined {
  if (info.pinTriesLeft === 0) {
    return blockedUserPinMessage(info);
  }
  return info.adminPinTriesLeft === 0 ? CARD_MESSAGES.adminPinBlocked : undefined;
}

/**
 * Joins a card's firmware and setting violations into one refusal. The override hint is added only when old firmware
 * is the sole violation and the rule allows overriding it.
 *
 * @param {string | undefined} firmware - The firmware violation, or `undefined` when the firmware is accepted.
 * @param {readonly string[]} settings - The setting violations, possibly none.
 * @param {OldFirmwareRule} oldFirmware - Whether old firmware is refused, refused with the override hint, or accepted.
 *
 * @returns {string | undefined} The one-line refusal, or `undefined` when there is no violation.
 */
function violationRefusal(
  firmware: string | undefined,
  settings: readonly string[],
  oldFirmware: OldFirmwareRule,
): string | undefined {
  const violations = firmware === undefined ? settings : [firmware, ...settings];
  if (violations.length === 0) {
    return undefined;
  }
  const isFirmwareOnly = firmware !== undefined && settings.length === 0;
  const hint = isFirmwareOnly && oldFirmware === 'overridable' ? CARD_MESSAGES.oldFirmwareOverrideHint : '';
  return `${CARD_MESSAGES.policyRefused(violations.join('; '))}${hint}`;
}

/**
 * Builds the refusal of a card from its setting violations: a blocked PIN first, then the firmware and the settings in
 * one line.
 *
 * @param {CardInfo} info - What the card reported.
 * @param {readonly string[]} settings - The setting violations the caller's policy found.
 * @param {OldFirmwareRule} oldFirmware - Whether old firmware is refused, refused with the override hint, or accepted.
 *
 * @returns {string | undefined} The one-line refusal, or `undefined` when the card may be used.
 */
function refusalWith(info: CardInfo, settings: readonly string[], oldFirmware: OldFirmwareRule): string | undefined {
  const blocked = blockedPinRefusal(info);
  if (blocked !== undefined) {
    return blocked;
  }
  const firmware = oldFirmware === 'accept' ? undefined : firmwareViolation(info);
  return violationRefusal(firmware, settings, oldFirmware);
}

/**
 * Says whether the firmware is old enough to leak the key (EUCLEAK, YSA-2024-03). It is the one policy gap `ykwallet safe sign`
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
  return CARD_MESSAGES.oldFirmware(formatVersion(info.firmwareVersion), formatVersion(MIN_SAFE_FIRMWARE));
}

/**
 * Lists the card settings that fall short of the signing policy: touch, PIN validity and PIN hashing. Each can be
 * fixed on the card, so `ykwallet safe sign` never lets one through.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {readonly string[]} One message per violation; empty when every setting meets the policy.
 */
export function settingViolations(info: CardInfo): readonly string[] {
  const violations: string[] = [];
  if (!REQUIRED_TOUCH_POLICIES.includes(info.signatureTouchPolicy)) {
    violations.push(CARD_MESSAGES.touchPolicy(info.signatureTouchPolicy));
  }
  if (info.pinValidForMultipleSignatures) {
    violations.push(CARD_MESSAGES.pinValidForMany);
  }
  if (info.kdf.kind === 'none') {
    violations.push(CARD_MESSAGES.kdfOff);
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

/**
 * Applies the card policy to one card. A blocked PIN is refused, and so is any setting violation (touch, PIN validity,
 * PIN hashing). Firmware older than 5.7.0 (EUCLEAK) is refused unless the rule accepts it.
 *
 * @param {CardInfo} info - What the card reported about its PINs, firmware and security settings.
 * @param {OldFirmwareRule} oldFirmware - Whether old firmware is refused, refused with the override hint, or accepted.
 *
 * @returns {string | undefined} The one-line refusal, or `undefined` when the card may be used.
 */
export function policyRefusal(info: CardInfo, oldFirmware: OldFirmwareRule): string | undefined {
  return refusalWith(info, settingViolations(info), oldFirmware);
}

/**
 * Lists the settings that fall short of the policy for Bitcoin signing: the signing policy's settings, then the touch
 * policy of the authentication key.
 *
 * @param {CardInfo} info - What the card reported.
 *
 * @returns {readonly string[]} One message per violation; empty when every setting meets the policy.
 */
export function bitcoinSettingViolations(info: CardInfo): readonly string[] {
  const violations = settingViolations(info);
  return REQUIRED_TOUCH_POLICIES.includes(info.authenticationTouchPolicy)
    ? violations
    : [...violations, CARD_MESSAGES.authenticationTouchPolicy(info.authenticationTouchPolicy)];
}

/**
 * Applies the card policy for Bitcoin signing to one card: everything `policyRefusal` checks, and the touch policy of
 * the authentication key, all in one refusal line.
 *
 * @param {CardInfo} info - What the card reported about its PINs, firmware and security settings.
 * @param {OldFirmwareRule} oldFirmware - Whether old firmware is refused, refused with the override hint, or accepted.
 *
 * @returns {string | undefined} The one-line refusal, or `undefined` when the card may sign Bitcoin transactions.
 */
export function bitcoinPolicyRefusal(info: CardInfo, oldFirmware: OldFirmwareRule): string | undefined {
  return refusalWith(info, bitcoinSettingViolations(info), oldFirmware);
}
