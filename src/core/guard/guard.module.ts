import type { Hex } from 'viem';
import { createPinGuard } from '#src/core/guard/pin-guard.ts';
import type { RouteGuard } from '#src/core/router/router.types.ts';
import type { KeyIdentity, AddressIdentity, BitcoinKeyIdentity } from '#src/core/card/card.types.ts';
import { walletOf, addressWalletOf, bitcoinWalletOf, signingWalletOf } from '#src/core/guard/card-wallets.ts';
import type {
  GuardModule,
  UnlockedCard,
  UnlockedSession,
  GuardModuleDependencies,
} from '#src/core/guard/guard.types.ts';
import type {
  Wallet,
  SignerChoice,
  AddressWallet,
  BitcoinWallet,
  SigningWallet,
} from '#src/core/wallet/wallet.types.ts';
import type {
  AddressYubiKey,
  BitcoinYubiKey,
  AvailableYubiKey,
  DiscoveredYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Builds the guards that stand in front of every command that uses a YubiKey: the user chooses the key and enters its
 * PIN before the command starts. A route takes one with `guardRoute`; the command only sees the wallet it is given.
 *
 * @param {GuardModuleDependencies} deps - The process streams and signals, the YubiKey module and the settings.
 *
 * @returns {GuardModule} One guard per kind of wallet.
 */
export function createGuardModule(deps: GuardModuleDependencies): GuardModule {
  const { yubiKey } = deps;
  return {
    card: createPinGuard(deps, {
      discover: yubiKey.discoverSetupCandidates,
      canKeyRepeat: true,
      open: yubiKey.openCard,
      use: 'other',
      contextOf: (unlocked: UnlockedSession): Wallet => walletOf(deps, unlocked),
    }),
    proof: createPinGuard(deps, {
      discover: (): Promise<DiscoveredYubiKey<AddressYubiKey>[]> => yubiKey.discoverAddressKeys('refuse'),
      open: yubiKey.openAddressKeys,
      // Both: a signature with each key, and the settings, which name the Bitcoin network.
      use: 'both',
      contextOf: (unlocked: UnlockedCard<AddressYubiKey, AddressIdentity>): AddressWallet =>
        addressWalletOf(deps, unlocked),
    }),
    signer: (choose: (args: readonly string[]) => SignerChoice): RouteGuard<SigningWallet> =>
      createPinGuard(deps, {
        discover: (args: readonly string[]): Promise<DiscoveredYubiKey[]> =>
          yubiKey.discoverCompliant(choose(args).acceptOldFirmware ? 'accept' : 'overridable'),
        signerOf: (args: readonly string[]): Hex | undefined => choose(args).signer,
        open: yubiKey.openKey,
        use: 'other',
        contextOf: (unlocked: UnlockedCard<AvailableYubiKey, KeyIdentity>): SigningWallet =>
          signingWalletOf(deps, unlocked),
      }),
    bitcoin: createPinGuard(deps, {
      discover: (): Promise<DiscoveredYubiKey<BitcoinYubiKey>[]> => yubiKey.discoverBitcoin('refuse'),
      open: yubiKey.openBitcoinKey,
      use: 'other',
      contextOf: (unlocked: UnlockedCard<BitcoinYubiKey, BitcoinKeyIdentity>): BitcoinWallet =>
        bitcoinWalletOf(deps, unlocked),
    }),
  };
}
