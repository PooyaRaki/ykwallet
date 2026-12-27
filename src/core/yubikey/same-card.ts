// Checks that the card in an open connection is the one the user chose: it can be swapped after discovery, or while the
// connection is reset.
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type {
  KeyIdentity,
  SlotIdentity,
  AnyKeyIdentity,
  AddressIdentity,
  BitcoinKeyIdentity,
} from '#src/core/card/card.types.ts';
import {
  usableKeys,
  readKeyIdentity,
  readSlotIdentity,
  readAnyKeyIdentity,
  readAddressIdentity,
  readBitcoinIdentity,
} from '#src/core/card/card-identity.ts';
import type {
  SameCardCheck,
  AddressYubiKey,
  BitcoinYubiKey,
  IdentifiedCard,
  AvailableYubiKey,
  ChoosableYubiKey,
  SelectableYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Builds a check from the two things that differ per kind of key: how the card is read, and what must match.
 *
 * @param {ChoosableYubiKey} key - The key chosen during discovery; its serial must match too.
 * @param {(transmit: Transmit) => Promise<I>} read - Reads who the card is.
 * @param {(identity: I) => boolean} isSameKey - Whether the card holds the chosen key.
 *
 * @returns {SameCardCheck<I>} The check: what the card reports, or `YUBIKEY_MESSAGES.keyChanged` for another card.
 */
function checkOf<I extends IdentifiedCard>(
  key: ChoosableYubiKey,
  read: (transmit: Transmit) => Promise<I>,
  isSameKey: (identity: I) => boolean,
): SameCardCheck<I> {
  return async (transmit: Transmit): Promise<I> => {
    const identity = await read(transmit);
    if (identity.info.serial !== key.serial || !isSameKey(identity)) {
      throw new Error(YUBIKEY_MESSAGES.keyChanged(key.readerName));
    }
    return identity;
  };
}

/**
 * The check for any card, whose signature slot may be empty.
 *
 * @param {SelectableYubiKey} key - The chosen card.
 *
 * @returns {SameCardCheck<SlotIdentity>} Accepts the same serial with the same signature slot.
 */
export function sameCard(key: SelectableYubiKey): SameCardCheck<SlotIdentity> {
  return checkOf(key, readSlotIdentity, (identity) => identity.address === key.address);
}

/**
 * The check for any card, whatever kind of key it holds.
 *
 * @param {ChoosableYubiKey} key - The chosen card.
 *
 * @returns {SameCardCheck<AnyKeyIdentity>} Accepts the same serial with the same signature key.
 */
export function sameAnyKey(key: ChoosableYubiKey): SameCardCheck<AnyKeyIdentity> {
  return checkOf(key, readAnyKeyIdentity, (identity) => identity.keyId === key.keyId);
}

/**
 * The check for an Ethereum key.
 *
 * @param {AvailableYubiKey} key - The chosen key.
 *
 * @returns {SameCardCheck<KeyIdentity>} Accepts the same serial with the same signature key.
 */
export function sameKey(key: AvailableYubiKey): SameCardCheck<KeyIdentity> {
  return checkOf(key, readKeyIdentity, (identity) => identity.address === key.address);
}

/**
 * The check for the Ethereum and Bitcoin keys of a card, either of which may be missing.
 *
 * @param {AddressYubiKey} key - The chosen card.
 *
 * @returns {SameCardCheck<AddressIdentity>} Accepts the same serial with the same keys, and none where none was.
 */
export function sameAddressKeys(key: AddressYubiKey): SameCardCheck<AddressIdentity> {
  return checkOf(key, readAddressIdentity, (identity) => {
    const { address, publicKey } = usableKeys(identity);
    return address === key.address && publicKey?.toString('hex') === key.publicKey?.toString('hex');
  });
}

/**
 * The check for a Bitcoin key.
 *
 * @param {BitcoinYubiKey} key - The chosen key.
 *
 * @returns {SameCardCheck<BitcoinKeyIdentity>} Accepts the same serial with the same authentication key.
 */
export function sameBitcoinKey(key: BitcoinYubiKey): SameCardCheck<BitcoinKeyIdentity> {
  return checkOf(key, readBitcoinIdentity, (identity) => identity.publicKey.equals(key.publicKey));
}
