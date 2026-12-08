import { isAddressEqual } from 'viem';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { KeyIdentity } from '#src/core/card/card.types.ts';
import { readKeyIdentity } from '#src/core/card/card-identity.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { AvailableYubiKey } from '#src/core/yubikey/yubikey.types.ts';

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

/**
 * Reads the identity of the card in an open session and checks it is the key the user selected during discovery.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {AvailableYubiKey} key - The key selected during discovery.
 *
 * @returns {Promise<KeyIdentity>} What the card reports: its info and signer address.
 * @throws {Error} If the card cannot be read, its slot is empty, or its serial or address differs.
 */
export async function readVerifiedIdentity(transmit: Transmit, key: AvailableYubiKey): Promise<KeyIdentity> {
  const identity = await readKeyIdentity(transmit);
  if (!isSameKey(key, identity)) {
    throw new Error(YUBIKEY_MESSAGES.keyChanged(key.readerName));
  }
  return identity;
}
