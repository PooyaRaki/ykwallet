// What a card already holds, gathered for the overwrite warning of setup.
import type { KeysOnCard } from '#src/modules/setup/setup.types.ts';
import type { SlotIdentity, AuthenticationKey } from '#src/core/card/card.types.ts';

/**
 * Names the keys a card holds in both slots, for the overwrite warning.
 *
 * @param {SlotIdentity} slot - The card and its signature slot.
 * @param {AuthenticationKey} authenticationKey - What its authentication slot holds.
 *
 * @returns {KeysOnCard | undefined} The keys, or `undefined` when both slots are empty and nothing is overwritten.
 */
export function keysOnCard(slot: SlotIdentity, authenticationKey: AuthenticationKey): KeysOnCard | undefined {
  if (slot.address === undefined && authenticationKey.kind === 'empty') {
    return undefined;
  }
  return {
    hasEthereumKey: slot.address !== undefined,
    hasBitcoinKey: authenticationKey.kind === 'bitcoin',
    hasOtherAuthenticationKey: authenticationKey.kind === 'other',
  };
}
