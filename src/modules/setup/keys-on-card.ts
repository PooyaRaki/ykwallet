// What a card already holds, gathered for the overwrite warning of setup.
import type { KeysOnCard } from '#src/modules/setup/setup.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import type { SlotIdentity, AuthenticationKey } from '#src/core/card/card.types.ts';

/**
 * Names the keys a card holds in both slots, for the overwrite warning.
 *
 * @param {SlotIdentity} slot - The card and its signature slot.
 * @param {AuthenticationKey} authenticationKey - What its authentication slot holds.
 * @param {BitcoinNetwork} network - The network of the Bitcoin address shown.
 *
 * @returns {KeysOnCard | undefined} The keys, or `undefined` when both slots are empty and nothing is overwritten.
 */
export function keysOnCard(
  slot: SlotIdentity,
  authenticationKey: AuthenticationKey,
  network: BitcoinNetwork,
): KeysOnCard | undefined {
  if (slot.address === undefined && authenticationKey.kind === 'empty') {
    return undefined;
  }
  return {
    ethereum: slot.address,
    bitcoin: authenticationKey.kind === 'bitcoin' ? p2wpkhAddress(authenticationKey.publicKey, network) : undefined,
    hasOtherAuthenticationKey: authenticationKey.kind === 'other',
  };
}
