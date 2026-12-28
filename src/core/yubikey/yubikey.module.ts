import { configSlotOf } from '#src/core/yubikey/config-slot.ts';
import { unlockWithPin } from '#src/core/yubikey/pin-unlock.ts';
import { selectYubiKey } from '#src/core/yubikey/key-selection.ts';
import { openCardSession } from '#src/core/yubikey/card-session.ts';
import { withKeySession } from '#src/core/yubikey/yubikey-session.ts';
import { signHash, signDigests } from '#src/core/yubikey/card-signing.ts';
import { policyRefusal, bitcoinPolicyRefusal } from '#src/core/card/card-policy.ts';
import { replaceUserPin, unblockRefusal, unlockBlockedPin } from '#src/core/yubikey/pin-reset.ts';
import { sameKey, sameCard, sameAnyKey, sameBitcoinKey, sameAddressKeys } from '#src/core/yubikey/same-card.ts';
import type {
  CardInfo,
  KeyIdentity,
  SlotIdentity,
  AnyKeyIdentity,
  AddressIdentity,
  OldFirmwareRule,
  BitcoinKeyIdentity,
} from '#src/core/card/card.types.ts';
import {
  discoverYubiKeys,
  discoverAddressKeys,
  discoverAnyYubiKeys,
  discoverBitcoinKeys,
  discoverSetupCandidates,
} from '#src/core/yubikey/yubikey-discovery.ts';
import type {
  OpenCard,
  SessionWork,
  SessionAccess,
  YubiKeyModule,
  AddressYubiKey,
  BitcoinYubiKey,
  AvailableYubiKey,
  ChoosableYubiKey,
  DiscoveredYubiKey,
  SelectableYubiKey,
  YubiKeyModuleDependencies,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Builds the YubiKey module: discovery with the card policy, the key choice, card sessions, the PIN and signing, bound
 * once to the PC/SC factory and reader timing. The guard and setup receive it from the app module; nothing above it
 * reaches PC/SC itself.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 *
 * @returns {YubiKeyModule} What may be done with YubiKeys.
 */
export function createYubiKeyModule(deps: YubiKeyModuleDependencies): YubiKeyModule {
  const { createPcscContext, timing } = deps;
  return {
    discoverCompliant: (oldFirmware: OldFirmwareRule): Promise<DiscoveredYubiKey[]> =>
      discoverYubiKeys(createPcscContext, timing, (info: CardInfo) => policyRefusal(info, oldFirmware)),
    discoverSetupCandidates: (): Promise<DiscoveredYubiKey<SelectableYubiKey>[]> =>
      discoverSetupCandidates(createPcscContext, timing),
    discoverBlockedPins: (): Promise<DiscoveredYubiKey<ChoosableYubiKey>[]> =>
      discoverAnyYubiKeys(createPcscContext, timing, unblockRefusal),
    discoverBitcoin: (oldFirmware: OldFirmwareRule): Promise<DiscoveredYubiKey<BitcoinYubiKey>[]> =>
      discoverBitcoinKeys(createPcscContext, timing, (info: CardInfo) => bitcoinPolicyRefusal(info, oldFirmware)),
    discoverAddressKeys: (oldFirmware: OldFirmwareRule): Promise<DiscoveredYubiKey<AddressYubiKey>[]> =>
      discoverAddressKeys(createPcscContext, timing, (info: CardInfo) => policyRefusal(info, oldFirmware)),
    select: selectYubiKey,
    withSession: <T>(key: ChoosableYubiKey, access: SessionAccess, work: SessionWork<T>): Promise<T> =>
      withKeySession(deps, key, access, work),
    openCard: (key: SelectableYubiKey): Promise<OpenCard<SlotIdentity>> =>
      openCardSession(deps, key.readerName, sameCard(key)),
    openAnyCard: (key: ChoosableYubiKey): Promise<OpenCard<AnyKeyIdentity>> =>
      openCardSession(deps, key.readerName, sameAnyKey(key)),
    openKey: (key: AvailableYubiKey): Promise<OpenCard<KeyIdentity>> =>
      openCardSession(deps, key.readerName, sameKey(key)),
    openAddressKeys: (key: AddressYubiKey): Promise<OpenCard<AddressIdentity>> =>
      openCardSession(deps, key.readerName, sameAddressKeys(key)),
    openBitcoinKey: (key: BitcoinYubiKey): Promise<OpenCard<BitcoinKeyIdentity>> =>
      openCardSession(deps, key.readerName, sameBitcoinKey(key)),
    unlock: unlockWithPin,
    unlockBlockedPin,
    replaceUserPin,
    signHash,
    signDigests,
    configSlot: configSlotOf,
  };
}
