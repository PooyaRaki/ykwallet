import { isAddressEqual } from 'viem';
import type { KeyIdentity, AvailableYubiKey } from '#src/device/yubikey.types.ts';

/**
 * Tells whether the card in an open session is the one the user selected during discovery: a card can be swapped
 * in between.
 *
 * @param {AvailableYubiKey} key - The key selected during discovery.
 * @param {KeyIdentity} identity - What the card in the session reports.
 *
 * @returns {boolean} `true` when the serial and the address both match.
 */
export function isSameKey(key: AvailableYubiKey, identity: KeyIdentity): boolean {
  return identity.info.serial === key.serial && isAddressEqual(identity.address, key.address);
}
