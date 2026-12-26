import type { Hex } from 'viem';
import { createPinGuard } from '#src/core/guard/pin-guard.ts';
import type { RouteGuard } from '#src/core/router/router.types.ts';
import type { KeyIdentity, BitcoinKeyIdentity } from '#src/core/card/card.types.ts';
import type { PinUse, BitcoinYubiKey, AvailableYubiKey, DiscoveredYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type {
  CardAccess,
  GuardModule,
  ProofAccess,
  SignerAccess,
  SignerChoice,
  UnlockedCard,
  BitcoinAccess,
  UnlockedSession,
  GuardModuleDependencies,
} from '#src/core/guard/guard.types.ts';

/**
 * Builds the guards that stand in front of every command that uses a YubiKey: the user chooses the key and enters its
 * PIN before the command starts. A route takes one with `guardRoute`; the command needs no check of its own.
 *
 * @param {GuardModuleDependencies} deps - The process streams and signals, and the YubiKey module.
 *
 * @returns {GuardModule} One guard per kind of access.
 */
export function createGuardModule(deps: GuardModuleDependencies): GuardModule {
  const { yubiKey } = deps;

  /**
   * What every unlocked YubiKey gives.
   *
   * @param {UnlockedSession} unlocked - The terminal and the session.
   *
   * @returns {CardAccess} The terminal and the configuration key.
   */
  function cardAccess({ io, card }: UnlockedSession): CardAccess {
    return { io, configSlot: yubiKey.configSlot(card, io) };
  }

  /**
   * Has the user review something with the card locked, then unlocks it again with a second PIN.
   *
   * @param {UnlockedSession} unlocked - The terminal and the session.
   * @param {PinUse} use - What the second PIN unlocks.
   * @param {() => Promise<void>} review - Throws to stop before the PIN.
   *
   * @throws {Error} If the review stops, the card changed, or the PIN is refused.
   */
  async function reviewAndUnlock(
    { io, card }: UnlockedSession,
    use: PinUse,
    review: () => Promise<void>,
  ): Promise<void> {
    await card.reset();
    await review();
    // The card could be taken out during the review: no PIN is asked for one that is gone or another one.
    await card.recheck();
    await yubiKey.unlock(card, use, io);
  }

  return {
    card: createPinGuard(deps, {
      discover: yubiKey.discoverSetupCandidates,
      open: yubiKey.openCard,
      use: 'other',
      accessOf: cardAccess,
    }),
    proof: createPinGuard(deps, {
      discover: (): Promise<DiscoveredYubiKey[]> => yubiKey.discoverCompliant('refuse'),
      open: yubiKey.openKey,
      use: 'signature',
      accessOf: ({ io, key, card }: UnlockedCard<AvailableYubiKey, KeyIdentity>): ProofAccess => ({
        io,
        key,
        sign: (hash: Hex): Promise<Hex> => yubiKey.signHash(card, hash, io),
      }),
    }),
    signer: (choose: (args: readonly string[]) => SignerChoice): RouteGuard<SignerAccess> =>
      createPinGuard(deps, {
        discover: (args: readonly string[]): Promise<DiscoveredYubiKey[]> =>
          yubiKey.discoverCompliant(choose(args).oldFirmware),
        signerOf: (args: readonly string[]): Hex | undefined => choose(args).signer,
        open: yubiKey.openKey,
        use: 'other',
        accessOf: (unlocked: UnlockedCard<AvailableYubiKey, KeyIdentity>): SignerAccess => ({
          ...cardAccess(unlocked),
          key: unlocked.key,
          reviewAndSign: async (hash: Hex, review: () => Promise<void>): Promise<Hex> => {
            // Both: the signature, and the configuration, which a push after it may still change.
            await reviewAndUnlock(unlocked, 'both', review);
            return await yubiKey.signHash(unlocked.card, hash, unlocked.io);
          },
        }),
      }),
    bitcoin: createPinGuard(deps, {
      discover: (): Promise<DiscoveredYubiKey<BitcoinYubiKey>[]> => yubiKey.discoverBitcoin('refuse'),
      open: yubiKey.openBitcoinKey,
      use: 'other',
      accessOf: (unlocked: UnlockedCard<BitcoinYubiKey, BitcoinKeyIdentity>): BitcoinAccess => ({
        ...cardAccess(unlocked),
        key: unlocked.key,
        sign: (digests: readonly Buffer[]): Promise<Buffer[]> =>
          yubiKey.signDigests(unlocked.card, digests, unlocked.io),
        reviewAndSign: async (digests: readonly Buffer[], review: () => Promise<void>): Promise<Buffer[]> => {
          await reviewAndUnlock(unlocked, 'other', review);
          return await yubiKey.signDigests(unlocked.card, digests, unlocked.io);
        },
      }),
    }),
  };
}
