import type { CardInfo } from '#src/core/card/card.types.ts';
import type { PcscFactory } from '#src/core/pcsc/pcsc-context.types.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { discoverYubiKeys } from '#src/core/yubikey/yubikey-discovery.ts';
import { firmwareViolation, settingViolations } from '#src/core/card/card-policy.ts';
import type { ReaderTiming, OldFirmwareRule, DiscoveredYubiKey } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Names a blocked PIN and the way out: the admin PIN unblocks the user PIN, and a blocked admin PIN leaves only a
 * wipe by `yksafe setup`.
 *
 * @param {CardInfo} info - What the card reported about its PIN tries.
 *
 * @returns {string | undefined} The refusal, or `undefined` when both PINs have tries left.
 */
function blockedPinRefusal(info: CardInfo): string | undefined {
  if (info.pinTriesLeft === 0) {
    return info.adminPinTriesLeft === 0 ? YUBIKEY_MESSAGES.bothPinsBlocked : YUBIKEY_MESSAGES.pinBlocked;
  }
  return info.adminPinTriesLeft === 0 ? YUBIKEY_MESSAGES.adminPinBlocked : undefined;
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
  const blocked = blockedPinRefusal(info);
  if (blocked !== undefined) {
    return blocked;
  }
  const firmware = oldFirmware === 'accept' ? undefined : firmwareViolation(info);
  const settings = settingViolations(info);
  const violations = firmware === undefined ? settings : [firmware, ...settings];
  if (violations.length === 0) {
    return undefined;
  }
  const onlyFirmware = firmware !== undefined && settings.length === 0;
  const hint = onlyFirmware && oldFirmware === 'overridable' ? YUBIKEY_MESSAGES.oldFirmwareOverrideHint : '';
  return `${YUBIKEY_MESSAGES.policyRefused(violations.join('; '))}${hint}`;
}

/**
 * Discovers the connected YubiKeys and applies the card policy to each, once, before any key can be chosen: a card
 * that breaks it is listed as unavailable with the reason, so no command reaches its PIN prompt with it.
 *
 * @param {PcscFactory} createContext - Creates a PC/SC context.
 * @param {ReaderTiming} timing - How long to wait for readers, and how long to collect more after the first.
 * @param {OldFirmwareRule} oldFirmware - How to treat firmware older than 5.7.0.
 *
 * @returns {Promise<DiscoveredYubiKey[]>} The YubiKeys, sorted by reader name; refused cards are marked `refused`.
 * @throws {Error} If no YubiKey with a card shows up in time.
 */
export async function discoverCompliantYubiKeys(
  createContext: PcscFactory,
  timing: ReaderTiming,
  oldFirmware: OldFirmwareRule,
): Promise<DiscoveredYubiKey[]> {
  return await discoverYubiKeys(createContext, timing, (info: CardInfo): string | undefined =>
    policyRefusal(info, oldFirmware),
  );
}
