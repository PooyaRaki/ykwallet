// The root routes, as Nest's RouterModule.register: the entry of each feature module's route, in the order the overview
// lists them. An entry holds only its words, so choosing a command loads no other; `src/startup.test.ts` checks that.
import type { AppModules } from '#src/app.types.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { GuardModule } from '#src/core/guard/guard.types.ts';
import type { Route, RouteEntry, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Lists every feature module as a top-level route, and puts the PIN guard in front of each command that uses a
 * YubiKey. `setup` has none, since a new card has only its factory PIN, and neither have the commands without a card.
 *
 * @param {AppModules} modules - The loaders of the feature modules.
 * @param {Loader<GuardModule>} loadGuards - Loads the PIN guards.
 *
 * @returns {readonly RouteEntry[]} The commands setup, config, update, completion, address, safe and btc, then the help
 * and version flags.
 */
export function createAppRoutes(modules: AppModules, loadGuards: Loader<GuardModule>): readonly RouteEntry[] {
  /**
   * Loads the guard of the commands that only use the settings.
   *
   * @returns {Promise<GuardModule['card']>} The guard.
   */
  async function loadCard(): Promise<GuardModule['card']> {
    return (await loadGuards()).card;
  }

  /**
   * Loads the guard of the command that unblocks the user PIN.
   *
   * @returns {Promise<GuardModule['blockedPin']>} The guard.
   */
  async function loadBlockedPin(): Promise<GuardModule['blockedPin']> {
    return (await loadGuards()).blockedPin;
  }

  /**
   * Loads the guard of the proof of the addresses.
   *
   * @returns {Promise<GuardModule['proof']>} The guard.
   */
  async function loadProof(): Promise<GuardModule['proof']> {
    return (await loadGuards()).proof;
  }

  /**
   * Loads what builds the guard of `safe sign`.
   *
   * @returns {Promise<GuardModule['signer']>} The builder of the guard.
   */
  async function loadSigner(): Promise<GuardModule['signer']> {
    return (await loadGuards()).signer;
  }

  /**
   * Loads the guard of the Bitcoin commands.
   *
   * @returns {Promise<GuardModule['bitcoin']>} The guard.
   */
  async function loadBitcoin(): Promise<GuardModule['bitcoin']> {
    return (await loadGuards()).bitcoin;
  }

  return [
    {
      names: ['setup'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/setup/setup.route.ts')).createSetupRoute(modules.setup),
    },
    {
      names: ['config'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/config/config.route.ts')).createConfigRoute(
          modules.config,
          loadCard,
          loadBlockedPin,
        ),
    },
    {
      names: ['update'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/update/update.route.ts')).createUpdateRoute(modules.update),
    },
    {
      names: ['completion'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/completion/completion.route.ts')).createCompletionRoute(modules.completion),
    },
    {
      names: ['address'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/address/address.route.ts')).createAddressRoute(modules.address, loadProof),
    },
    {
      names: ['safe'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/safe/safe.route.ts')).createSafeRoute(modules.safe, loadCard, loadSigner),
    },
    {
      names: ['btc'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/btc/btc.route.ts')).createBtcRoute(modules.btc, loadBitcoin),
    },
    {
      names: ['-h', '--help'],
      aliases: ['--h'],
      isHelp: true,
      load: async (): Promise<CommandRoute> =>
        (await import('#src/modules/help/help.route.ts')).createHelpRoute(modules.help),
    },
    {
      names: ['-v', '--version'],
      load: async (): Promise<Route> =>
        (await import('#src/modules/version/version.route.ts')).createVersionRoute(modules.version),
    },
  ];
}
