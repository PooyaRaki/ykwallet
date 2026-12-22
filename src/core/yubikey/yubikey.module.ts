import { selectYubiKey } from '#src/core/yubikey/key-selection.ts';
import type { ConfigKeyStore } from '#src/core/config/config.types.ts';
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { createConfigKeyStore } from '#src/core/yubikey/config-key-store.ts';
import type { CardInfo, OldFirmwareRule } from '#src/core/card/card.types.ts';
import { signWithPin, signDigestsWithPin } from '#src/core/yubikey/pin-signing.ts';
import { policyRefusal, bitcoinPolicyRefusal } from '#src/core/card/card-policy.ts';
import { discoverYubiKeys, discoverBitcoinKeys, discoverSetupCandidates } from '#src/core/yubikey/yubikey-discovery.ts';
import {
  withKeySession,
  withVerifiedKeySession,
  withVerifiedCardSession,
  withVerifiedBitcoinKeySession,
} from '#src/core/yubikey/yubikey-session.ts';
import type {
  SessionWork,
  SessionAccess,
  YubiKeyModule,
  BitcoinYubiKey,
  AvailableYubiKey,
  ChoosableYubiKey,
  VerifiedCardWork,
  DiscoveredYubiKey,
  SelectableYubiKey,
  VerifiedSessionWork,
  YubiKeyModuleDependencies,
  ConfigKeyStoreDependencies,
  VerifiedBitcoinSessionWork,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Builds the YubiKey module: discovery with the card policy, the key choice, card sessions and PIN signing, bound
 * once to the PC/SC factory and reader timing. The commands receive it from the app module and never reach PC/SC
 * themselves.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 *
 * @returns {YubiKeyModule} What the commands may do with YubiKeys.
 */
export function createYubiKeyModule(deps: YubiKeyModuleDependencies): YubiKeyModule {
  const { createPcscContext, timing } = deps;
  const module: YubiKeyModule = {
    discoverCompliant: (oldFirmware: OldFirmwareRule): Promise<DiscoveredYubiKey[]> =>
      discoverYubiKeys(createPcscContext, timing, (info: CardInfo) => policyRefusal(info, oldFirmware)),
    discoverSetupCandidates: (): Promise<DiscoveredYubiKey<SelectableYubiKey>[]> =>
      discoverSetupCandidates(createPcscContext, timing),
    discoverBitcoin: (
      oldFirmware: OldFirmwareRule,
      network: BitcoinNetwork,
    ): Promise<DiscoveredYubiKey<BitcoinYubiKey>[]> =>
      discoverBitcoinKeys(
        createPcscContext,
        timing,
        (info: CardInfo) => bitcoinPolicyRefusal(info, oldFirmware),
        network,
      ),
    select: selectYubiKey,
    withSession: <T>(key: ChoosableYubiKey, access: SessionAccess, work: SessionWork<T>): Promise<T> =>
      withKeySession(deps, key, access, work),
    withVerifiedCard: <T>(key: SelectableYubiKey, access: SessionAccess, work: VerifiedCardWork<T>): Promise<T> =>
      withVerifiedCardSession(deps, key, access, work),
    withVerifiedSession: <T>(key: AvailableYubiKey, access: SessionAccess, work: VerifiedSessionWork<T>): Promise<T> =>
      withVerifiedKeySession(deps, key, access, work),
    withVerifiedBitcoinSession: <T>(
      key: BitcoinYubiKey,
      access: SessionAccess,
      work: VerifiedBitcoinSessionWork<T>,
    ): Promise<T> => withVerifiedBitcoinKeySession(deps, key, access, work),
    signWithPin,
    signDigestsWithPin,
    configKeyStore: (io: ConfigKeyStoreDependencies['io']): ConfigKeyStore<PromptContext> =>
      createConfigKeyStore({ yubiKey: module, io }),
  };
  return module;
}
